import json, tempfile, datetime as dt, importlib.util
from pathlib import Path
from openpyxl import Workbook
root=Path(__file__).parent
spec=importlib.util.spec_from_file_location('import_workbook', root.parent/'tools/import_workbook.py'); m=importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
cut=dt.date(2026,12,1)
base={'Vendor Master':[['Vendor Code','Name','City','Supplies','Contact','Email','Lead Time','Terms','Minimum'],['V1','Synthetic Vendor','','','','',3,'',0]],'Item Master':[['Code','Name','Category','Unit','Density','Reorder','Usual','Vendor','Storage','Shelf','Rate'],['A','Synthetic solvent','Solvent','L',.8,5,10,'V1','','',100]],'Stock Ledger':[['ID','Date','Type','Code','Name','Qty','Unit','Lot','Expiry','Project','Ref','By','Remarks'],['T1','2026-06-01','OPENING','A','Synthetic solvent',10,'L','L1','2027-06-01',None,'OPEN','QA','']], 'PO Register':[['PO','Date','Vendor','Code','Name','Qty','Unit','Rate','ETA','Received','Status','GRN']], 'Lab Requests':[['ID','Time','From','Message']], 'Vendor Quotes':[['ID','Source','Text']]}
def txn(tid='T2',date='2026-11-01',kind='GRN',code='A',name='Synthetic solvent',qty=4,unit='kg',lot='L2',expiry='2027-07-01',project=None,ref='GRN-1 / PO-1'):
 return [tid,date,kind,code,name,qty,unit,lot,expiry,project,ref,'QA','']
def run(ledger=[],po=[],aliases=None):
 w=Workbook(); w.remove(w.active)
 for t,rows in base.items():
  sh=w.create_sheet(t)
  for row in rows+(ledger if t=='Stock Ledger' else po if t=='PO Register' else []): sh.append(row)
 with tempfile.TemporaryDirectory() as d:
  p=Path(d)/'fixture.xlsx';w.save(p);return m.build(p,cut,['RD-101'],aliases or {})
def check(cond,msg):
 if not cond: raise AssertionError(msg)
results=[]
def test(id,scenario,expected,rca,fix,fn,priority='P0'):
 try: actual=fn();status='PASS'
 except Exception as e: actual=str(e);status='FAIL'
 results.append(dict(id=id,level=1,persona='Data / Stores',priority=priority,scenario=scenario,expected=expected,status=status,actual=actual,rca=rca,fix=fix,method='Synthetic workbook importer'))
def density():
 s,a,f=run([txn()]);check(s['items'][0]['book']==15,'4 kg ÷ 0.8 must equal 5 L');return '10 + 5 = 15 L'
def dup():
 s,a,f=run([txn(),txn(tid='T3')]);check(s['items'][0]['book']==15,'Duplicate receipt inflated balance');check(any('Duplicate receipt' in x['reason'] for x in f),'No flag');return 'Second GRN excluded; reason logged'
def alias():
 s,a,f=run([txn(kind='ISSUE',code=None,name='Short alias',qty=500,unit='mL',ref=None)],aliases={'Short alias':'A'});check(s['items'][0]['book']==9.5,'Alias conversion failed');return 'Missing code recovered; 500 mL = 0.5 L'
def cutoff():
 s,a,f=run([txn(date='2026-12-02')]);check(s['items'][0]['book']==10,'Future receipt included');check(any('After cutoff' in x['reason'] for x in f),'No cutoff flag');return 'Future receipt excluded'
def unknown():
 s,a,f=run([txn(code=None,name='Unknown material')]);check(s['items'][0]['book']==10,'Unknown item changed stock');check(any('Unknown/ambiguous item' in x['reason'] for x in f),'No unknown flag');return 'Unknown material excluded and flagged'
def mismatch():
 s,a,f=run([txn(qty=40,unit='L')],po=[['PO-1','2026-10-28','Synthetic Vendor','A','Synthetic solvent',5,'L',100,'2026-11-01',5,'Closed','GRN-1']]);check(s['items'][0]['book']==50 and s['items'][0]['discrepancy'],'Mismatch not retained and flagged');return 'Book 50 L retained; discrepancy raised'
def repeat():
 a=run([txn()]);b=run([txn()]);check(a==b,'Reimport changed output');return 'Identical workspace, row audit and flags'
def conflicting():
 s,a,f=run([txn(tid='T2',qty=4),txn(tid='T2',qty=8)]);check(s['items'][0]['discrepancy'],'Conflicting same transaction ID excluded without marking item discrepancy');return 'Conflicting duplicate marked for verification'
for args in [('DATA-001','Density conversion from kg to stock litre','4 kg at 0.8 = 5 L','Mixed source units','Keep master density and row audit',density),('DATA-002','Duplicate GRN with different transaction ID','Count physical receipt once and flag duplicate','Duplicate ledger receipt','Retain duplicate exclusion',dup),('DATA-003','Missing code with confirmed alias','Resolve alias and convert 500 mL to 0.5 L','Free-text item name','Maintain approved aliases',alias),('DATA-004','Transaction after cutoff','Do not include future movement','Assessment cutoff','Preserve as-of filter',cutoff),('DATA-005','Unknown material','Exclude from master totals and flag','Unregistered item','Review and add master record',unknown),('DATA-006','PO and ledger mismatch','Retain ledger value and mark discrepancy','Conflicting records','Reconcile with physical count',mismatch),('DATA-007','Repeat import on same workbook','Identical output and flags','Deterministic importer','Keep versioned import logic',repeat),('DATA-008','Same transaction ID, conflicting quantities','Flag item discrepancy instead of blindly treating as exact duplicate','Importer deduplicates by ID before comparing payload','Compare duplicate payloads; quarantine conflicts',conflicting)]:test(*args)
(root/'import_results.json').write_text(json.dumps(results,indent=2,ensure_ascii=False));print([(r['id'],r['status'],r['actual']) for r in results])


s,_,flags=run([txn(date='2026-05-31'),txn(tid='T3',date='2026-12-01')])
check(s['items'][0]['book']==10 and sum(x['reason']=='Outside assessment ledger window' for x in flags)==2,'Assessment boundary dates leaked into stock')
s,_,flags=run([txn(qty=4,unit='L')],po=[['PO-1','2026-10-28','Synthetic Vendor','A','Synthetic solvent',10,'L',100,'2026-12-04',2,'Open','GRN-1']])
check(s['orders'][0]['remaining']==6 and s['items'][0]['discrepancy'],'Linked GRN must reduce incoming and flag register difference')
check(all(r['status']=='PASS' for r in results),'Importer regression failed')
print('Assessment date window and partial GRN checks passed.')
