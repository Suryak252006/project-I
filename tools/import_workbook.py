"""Prepare a new workspace from the assessment-shaped workbook, without writing to any DB.
Usage: python tools/import_workbook.py workbook.xlsx --workspace lab-a --as-of 2026-12-01 --projects RD-101,RD-102 --out private/lab-a
Output is private: snapshot, transaction audit, review questions, and insert-only SQL.
"""
import argparse, csv, datetime as dt, json, math, re
from collections import defaultdict, Counter
from pathlib import Path
from openpyxl import load_workbook

KINDS={'OPENING','GRN','ISSUE','RETURN','ADJUST'}
UNITS={'L','mL','kg','g','box','pack','nos'}
def norm(x): return str(x or '').strip().lower()
def number(x):
    v=float(x)
    if not math.isfinite(v): raise ValueError('Non-finite quantity')
    return v
def date(x):
    if isinstance(x,dt.datetime): return x.date()
    if isinstance(x,dt.date): return x
    for f in ('%Y-%m-%d','%d-%b-%Y','%d/%m/%Y'):
        try: return dt.datetime.strptime(str(x),f).date()
        except ValueError: pass
    raise ValueError(f'Unrecognized date {x!r}')
def convert(q,source,i):
    dest=i['unit']; q=number(q)
    if source==dest: return q
    if (source,dest) in [('g','kg'),('mL','L')]: return q/1000
    if (source,dest) in [('kg','g'),('L','mL')]: return q*1000
    mass={'kg':1,'g':.001};volume={'L':1,'mL':.001}
    if source in mass and dest in volume and i['density']: return q*mass[source]/i['density']/volume[dest]
    if source in volume and dest in mass and i['density']: return q*volume[source]*i['density']/mass[dest]
    raise ValueError(f'Unsupported conversion {source} -> {dest}')
def build(path,cut,projects,aliases):
    wb=load_workbook(path,read_only=True,data_only=True)
    def rows(tab): return [list(r) for r in list(wb[tab].values)[1:] if r and r[0] is not None]
    items={}; vendors={}; flags=[]; audit=[]; seen=set(); txnids=set(); observed=defaultdict(set); receipts=defaultdict(float); expiry=defaultdict(list)
    for r in rows('Vendor Master'):
        c=str(r[0]); assert c not in vendors,f'Duplicate vendor {c}'
        vendors[c]={'name':str(r[1]),'days':int(r[6]),'min':number(r[8] or 0),'city':r[2] or None,'payment_terms':r[7] or None}
        assert vendors[c]['days']>=0 and vendors[c]['min']>=0
    for r in rows('Item Master'):
        c=str(r[0]); assert c not in items,f'Duplicate item {c}'
        assert r[3] in UNITS and r[7] in vendors,f'Invalid unit or vendor for {c}'
        items[c]={'code':c,'name':str(r[1]),'category':r[2] or None,'storage_class':r[8] or None,'shelf_life_months':number(r[9]) if r[9] else None,'unit':r[3],'density':number(r[4]) if r[4] else None,'reorder':number(r[5]),'usual':number(r[6]),'vendor':r[7],'rate':number(r[10]),'opening':0,'receipts':0,'issues':0,'returns':0,'adjustment':0,'book':0,'held':0,'discrepancy':False,'chemical':norm(r[2]) in ('solvent','reagent','catalyst','starting material'),'note':''}
        assert all(items[c][k]>=0 for k in ('reorder','usual','rate')) and (items[c]['density'] is None or items[c]['density']>0)
        observed[norm(r[1])].add(c)
    ledger=rows('Stock Ledger')
    canonical={name:set(codes) for name,codes in observed.items()}
    for r in ledger:
        # Recover historical shorthand only when coded rows agree and the name
        # does not contradict a known master name or an approved mapping.
        if r[3] in items and norm(r[4]) and norm(r[4]) not in canonical:
            observed[norm(r[4])].add(r[3])
    for alias,code in aliases.items():
        assert code in items,f'Invalid alias target {code}'; observed[norm(alias)].add(code)
    def mark(i,msg):
        if i: i['discrepancy']=True;i['note']='; '.join(dict.fromkeys(filter(None,[i['note'],msg])))
    def event(r,reason): flags.append({'source':str(r[0]),'reason':reason})
    payloads=defaultdict(set)
    for r in ledger:
        try:
            if date(r[1])<=cut: payloads[r[0]].add(tuple(str(x) for x in r[:11]))
        except ValueError: pass
    conflicts={k for k,v in payloads.items() if len(v)>1}
    for r in ledger:
        tid,d,t,c,name,q,u,lot,exp,project,ref,*_=r
        c0=c; i=None; v=None; issues=[]; included=False
        try:
            if date(d)>cut: raise ValueError('After cutoff')
            if cut==dt.date(2026,12,1) and not dt.date(2026,6,1)<=date(d)<cut: raise ValueError('Outside assessment ledger window')
            if tid in conflicts:
                i=items.get(c) or (items.get(next(iter(observed[norm(name)]))) if len(observed[norm(name)])==1 else None)
                mark(i,'Conflicting transaction ID; quarantine all versions')
                raise ValueError('Conflicting transaction ID; excluded pending reconciliation')
            if tid in txnids: raise ValueError('Duplicate transaction ID; excluded')
            txnids.add(tid)
            if not c:
                matches=observed[norm(name)]
                if len(matches)!=1: raise ValueError('Unknown/ambiguous item; confirm master')
                c=next(iter(matches)); issues.append('Recovered item code')
            i=items.get(c)
            if not i: raise ValueError('Item code absent from master')
            named=canonical.get(norm(name))
            if named and c not in named: raise ValueError('Item name conflicts with master code')
            if norm(name)!=norm(i['name']): issues.append('Noncanonical item name; verify against master')
            if t not in KINDS: raise ValueError('Unknown transaction type')
            v=convert(q,u,i)
            if t!='ADJUST' and v<=0: raise ValueError('Non-positive movement')
            if i['unit'] in ('box','pack','nos') and not v.is_integer(): raise ValueError('Fractional count')
            if u!=i['unit']: issues.append('Unit conversion')
            k=(date(d),t,c,number(q),u,str(lot),str(ref))
            if t=='GRN' and ref and 'GRN' in str(ref) and k in seen: raise ValueError('Duplicate receipt excluded')
            seen.add(k)
            key={'OPENING':'opening','GRN':'receipts','ISSUE':'issues','RETURN':'returns','ADJUST':'adjustment'}[t]
            i[key]+=v; i['book']+=v*(-1 if t=='ISSUE' else 1); included=True
            if t=='GRN':
                po=re.search(r'PO-[\w-]+',str(ref))
                if po: receipts[(po.group(),c)]+=v
            if t in ('OPENING','GRN') and i['chemical']:
                try: expiry[c].append((v,date(exp),str(lot)))
                except ValueError: issues.append('Missing/invalid chemical expiry'); mark(i,'Verify expiry')
            if t=='ISSUE' and not lot: issues.append('Issue has no lot')
            if t=='ISSUE' and project not in projects: issues.append('Project missing or not confirmed')
            if i['book']<-.0001: issues.append('Negative running balance')
        except (ValueError,TypeError,KeyError) as ex:
            issues.append(str(ex))
            if i and str(ex) not in ('After cutoff','Duplicate receipt excluded','Duplicate transaction ID; excluded'): mark(i,str(ex))
        for x in issues: event(r,x)
        audit.append([tid,str(d),t,c0,name,q,u,c,v,i['unit'] if i else None,lot,str(exp or ''),project,ref,included,'; '.join(issues)])
    orders=[]; po_history=[]; seen_po=set()
    by_vendor={norm(v['name']):c for c,v in vendors.items()}
    for r in rows('PO Register'):
        po,d,vendor,c,name,q,u,rate,eta,received,status,ref,*_=r
        try:
            if date(d)>cut: continue
            i=items[c]; k=(str(po),c)
            if k in seen_po: raise ValueError('Repeated PO/item; confirm line IDs')
            seen_po.add(k); qty=convert(q,u,i); received_qty=convert(received or 0,u,i)
            if not 0<=received_qty<=qty: raise ValueError('Invalid received quantity')
            if abs(receipts.get(k,0)-received_qty)>max(.1,qty*.005):
                event(r,'PO/ledger receipt discrepancy');mark(i,'Verify PO/receipt quantity')
            po_history.append({'id':str(po),'code':c,'vendor':by_vendor.get(norm(vendor)), 'date':date(d).isoformat(),'expected':date(eta).isoformat(),'qty':qty,'received':received_qty,'rate':number(rate)*number(q)/qty,'status':str(status),'reference':str(ref or '')})
            if norm(status) in ('closed','cancelled','canceled'): continue
            if norm(status) not in ('open','partially received','ordered'): raise ValueError('Unknown PO status')
            pending=max(0,qty-max(received_qty,receipts.get(k,0)))
            if pending>0: orders.append({'id':f'{po}:{c}','external_ref':str(po),'code':c,'qty':qty,'remaining':pending,'rate':number(rate)*number(q)/qty,'vendor':by_vendor[norm(vendor)],'date':date(eta).isoformat(),'original_date':date(eta).isoformat(),'status':'Ordered'})
        except (ValueError,TypeError,KeyError,ZeroDivisionError) as ex: event(r,str(ex)); mark(items.get(c),'Verify purchase register')
    for c,i in items.items():
        if i['book']<-.0001: mark(i,'Negative recorded stock')
        lots=expiry[c]
        if any(exp<=cut for _,exp,_ in lots):
            # Without reliable historical issue-to-lot allocation the remaining
            # expired quantity is not identifiable. Conservative hold, not guess.
            i['held']=max(0,i['book']); mark(i,'Expired lot exists; verify usable quantity by physical count')
            flags.append({'source':c,'reason':'Expired lot; conservatively hold book stock pending count'})
    def raw_requests():
        out=[]
        for r in rows('Lab Requests'):
            rid,t,sender,msg=r[:4]; out.append({'id':str(rid),'timestamp':str(t),'sender':str(sender),'text':str(msg)})
        return out
    def raw_quotes(): return [{'id':str(r[0]),'source':str(r[1]),'text':str(r[2])} for r in rows('Vendor Quotes')]
    summary=Counter(x['reason'] for x in flags)
    headers=['txn_id','date','type','original_code','name','qty','unit','resolved_code','normalized_qty','stock_unit','lot','expiry','project','ref','included','flags']
    state={'ledger_history':[dict(zip(headers,r)) for r in audit],'data_exceptions':flags,'po_history':po_history,'asOf':cut.isoformat(),'clock_mode':'assessment','timezone':'Asia/Kolkata','projects':projects,'items':list(items.values()),'vendors':vendors,'requests':[],'orders':orders,'quotes':[],'sources':{'requests':raw_requests(),'quotes':raw_quotes()},'log':[],'checks':'Import review (see private transaction audit):\n'+'\n'.join(f'{v}: {k}' for k,v in summary.items())}
    wb.close();return state,audit,flags

def main():
    p=argparse.ArgumentParser();p.add_argument('workbook');p.add_argument('--workspace',required=True);p.add_argument('--as-of',required=True);p.add_argument('--projects',required=True);p.add_argument('--aliases',help='Optional JSON alias-to-item-code map');p.add_argument('--out',required=True);a=p.parse_args()
    if not re.fullmatch(r'[a-z0-9][a-z0-9_-]{0,62}',a.workspace):p.error('Invalid workspace ID')
    projects=list(dict.fromkeys(x.strip() for x in a.projects.split(',') if x.strip()));assert projects,'At least one project required'
    aliases=json.loads(Path(a.aliases).read_text()) if a.aliases else {};state,audit,flags=build(a.workbook,date(a.as_of),projects,aliases)
    out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
    (out/'workspace.json').write_text(json.dumps(state,ensure_ascii=False,indent=2,allow_nan=False))
    (out/'review.json').write_text(json.dumps(flags,ensure_ascii=False,indent=2))
    with (out/'transaction_audit.csv').open('w',newline='',encoding='utf-8-sig') as f:
        w=csv.writer(f);w.writerow(['txn_id','date','type','original_code','name','qty','unit','resolved_code','normalized_qty','stock_unit','lot','expiry','project','ref','included','flags']);w.writerows(audit)
    value=json.dumps(state,ensure_ascii=False,allow_nan=False).replace("'","''")
    (out/'seed.sql').write_text(f"-- PRIVATE: review before running. No existing workspace overwritten.\ninsert into public.lab_workspace(id,data) values ('{a.workspace}','{value}'::jsonb);\n")
    print(f'{len(state["items"])} items, {len(audit)} transactions, {len(flags)} review flags. Private outputs: {out}')
if __name__=='__main__':main()

