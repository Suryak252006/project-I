// Pure decision support, shared by the API and browser. No vendor orders or writes.
export const activeRequest=r=>!['Issued','Cancelled','Rejected','Duplicate'].includes(r.status);
export const remaining=r=>Math.max(0,(Number(r.qty)||0)-(Number(r.issued_qty)||0));
const n=x=>Number.isFinite(Number(x))?Number(x):0;
const sum=(a,fn)=>a.reduce((v,x)=>v+fn(x),0);
const valid=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!Number.isNaN(Date.parse(d));
export function requiresIndependentCheck(item){
 return item?.independent_check===true || /hydrazine|\bbromine\b|palladium on carbon|\bpd\s*\/\s*c\b/i.test(item?.name||'');
}
export function consumptionCover(s,i,position){
 const start=s.usage_period_start||(s.asOf==='2026-12-01'&&s.clock_mode!=='live'?'2026-06-01':null);
 if(!valid(start)||!valid(s.asOf)||position.blocked||!(i.issues>0))return null;
 const elapsed=(Date.parse(s.asOf)-Date.parse(start))/86400000;
 if(elapsed<=0)return null;
 return position.free*elapsed/i.issues;
}
export function stockPosition(s,i){
 const lots=i.lots||[], expired=sum(lots.filter(l=>valid(l.expiry)&&l.expiry<=s.asOf),l=>n(l.qty)), additionalExpired=sum(lots.filter(l=>!l.held&&valid(l.expiry)&&l.expiry<=s.asOf),l=>n(l.qty));
 const usable=i.usable_stock??Math.max(0,n(i.book)-n(i.held)-additionalExpired), held=n(i.held)+additionalExpired;
 const blocked=!!(i.discrepancy||i.count_pending||i.book<0), chemical=i.chemical!==false&&!['box','pack','nos'].includes(i.unit), verified=!blocked&&(!chemical||i.lots_verified===true);
 const reserved=i.reserved_stock??sum((s.requests||[]).filter(r=>r.code===i.code&&r.status==='Approved'),r=>Math.max(0,n(r.approved_qty??r.qty)-n(r.issued_qty)));
 const free=i.free_stock??(blocked?0:Math.max(0,usable-reserved));
 const orders=(s.orders||[]).filter(o=>o.code===i.code), confirmed=sum(orders.filter(o=>o.status==='Ordered'),o=>n(o.remaining)), overdue=sum(orders.filter(o=>o.status==='Ordered'&&o.date<s.asOf),o=>n(o.remaining));
 const proposed=i.discrepancy?i.provisional_book??(String(i.note||'').match(/Alternative balance\s+([\d.]+)\s/i)?.[1]??null):null;
 return {code:i.code,book:n(i.book),usable,held,reserved,free:blocked?0:free,verifiedFree:verified?free:0,verified,blocked,confirmed,overdue,draft:sum(orders.filter(o=>['Draft','Approved'].includes(o.status)),o=>n(o.remaining)),provisional:proposed===null?null:Number(proposed),expired:lots.length&&i.lots_verified?expired:null,estimatedExpired:lots.length&&i.lots_verified?expired:(i.expiry_estimate_qty??(/all remaining recorded stock from expired|remaining stock from expired/i.test(i.note||'')?held:null)),rate:i.rate==null?null:n(i.rate)};
}
// Allocate unreserved supply only once across demand, in deadline order. Approved
// quantities have priority; no stale/overdue PO is represented as timely supply.
export function readiness(s){const positions=Object.fromEntries(s.items.map(i=>[i.code,stockPosition(s,i)])), rows=[];const open=(s.requests||[]).filter(activeRequest);const allocation=new Map();
 for(const i of s.items){const p=positions[i.code];let free=p.free;const inbound=(s.orders||[]).filter(o=>o.code===i.code&&o.status==='Ordered'&&valid(o.confirmed_date)&&o.confirmed_date>=s.asOf).map(o=>({date:o.confirmed_date,qty:n(o.remaining)})).sort((a,b)=>a.date.localeCompare(b.date));
 const rs=open.filter(r=>r.code===i.code&&['Approved','Pending','Purchase needed'].includes(r.status)&&valid(r.date)&&r.project&&remaining(r)>0).sort((a,b)=>(a.status==='Approved'?0:1)-(b.status==='Approved'?0:1)||a.date.localeCompare(b.date)||String(a.id).localeCompare(String(b.id)));
 let reservedPool=p.blocked?0:Math.min(p.reserved,p.usable);for(const r of rs){const need=remaining(r), own=r.status==='Approved'?Math.min(need,Math.max(0,n(r.approved_qty??r.qty)-n(r.issued_qty)),reservedPool):0;reservedPool-=own;const fromFree=Math.min(free,need-own);free-=fromFree;let uncovered=need-own-fromFree, timely=0, eta=null;for(const o of inbound){if(o.date>r.date||uncovered<=0)continue;let q=Math.min(o.qty,uncovered);o.qty-=q;uncovered-=q;timely+=q;if(q>0)eta=o.date;}allocation.set(r.id,{need,now:own+fromFree,timely,shortfall:uncovered,eta});}}
 for(const r of open){const p=positions[r.code], a=allocation.get(r.id);let state='Clarification';if(a){state=p.blocked?'Verify stock':a.shortfall>1e-8?'Material shortage':!p.verified&&a.now>0?'Verify batches':a.timely>0?'Incoming by deadline':'Coverable';if(r.date<s.asOf)state='Confirm overdue demand';}const potentialUnreviewed=!a&&r.status==='Review'&&p&&remaining(r)>0&&r.project&&valid(r.date)&&(p.blocked||remaining(r)>p.free);if(potentialUnreviewed)state='Potential shortage — confirm demand';rows.push({request:r,position:p,allocation:a??null,state,deadlineRisk:!!(a&&a.shortfall>1e-8&&r.date>=s.asOf&&!p.blocked),potentialRisk:!!(potentialUnreviewed||a&&a.shortfall>1e-8),next:state==='Clarification'||potentialUnreviewed?'Confirm request details':state==='Verify stock'||state==='Verify batches'?'Verify physical stock':state==='Confirm overdue demand'?'Confirm demand still exists':state==='Material shortage'?'Review purchase / expedite':state==='Incoming by deadline'?'Confirm supplier commitment':'Review / fulfil'});}
 const projects=[...new Set(rows.map(x=>x.request.project).filter(Boolean))].map(project=>{const r=rows.filter(x=>x.request.project===project);return {project,rows:r,active:r.length,coverable:r.filter(x=>x.state==='Coverable').length,shortages:r.filter(x=>x.deadlineRisk).length,clarification:r.filter(x=>['Clarification','Confirm overdue demand','Verify stock','Verify batches','Potential shortage — confirm demand'].includes(x.state)).length,nearest:r.map(x=>x.request.date).filter(valid).sort()[0]??null};});return {positions,rows,projects};}
export function overview(s,recommendations=[]){const d=readiness(s),pos=Object.values(d.positions),orders=s.orders||[],recs=recommendations.filter(x=>x.qty>0),groups={};for(const r of recs)(groups[r.vendor]??=[]).push(r);const overdue=orders.filter(o=>o.status==='Ordered'&&n(o.remaining)>0&&valid(o.date)&&o.date<s.asOf);const value=xs=>sum(xs,x=>n(x.remaining)*n(x.rate));const verifiedValue=sum(pos.filter(p=>p.verified&&p.rate!==null),p=>p.usable*p.rate), provisionalValue=sum(pos.filter(p=>!p.verified&&!p.blocked&&p.rate!==null),p=>p.usable*p.rate),heldValue=sum(pos.filter(p=>p.rate!==null),p=>p.held*p.rate);return {...d,recs,groups,proposed:sum(recs,r=>n(r.qty)*n(r.rate)),overdue,overdueValue:value(overdue),outstandingValue:value(orders.filter(o=>o.status==='Ordered')),draftValue:value(orders.filter(o=>o.status==='Draft')),approvedValue:value(orders.filter(o=>o.status==='Approved')),verifiedValue,provisionalValue,heldValue,expiredKnownValue:sum(pos.filter(p=>p.expired!==null&&p.rate!==null),p=>p.expired*p.rate),estimatedExpiredValue:sum(pos.filter(p=>p.estimatedExpired!==null&&p.rate!==null),p=>n(p.estimatedExpired)*p.rate),disputedValue:sum(pos.filter(p=>p.blocked&&p.rate!==null),p=>Math.max(0,p.provisional===null?p.book:p.book-p.provisional)*p.rate)};}
const numeric=x=>Number(String(x).replace(/,/g,''));
export function quoteScenario(s,code,quantity,grade='',needed='',location=''){const q=Number(quantity);if(!Number.isFinite(q)||q<=0)return [];return (s.quote_lines||[]).filter(l=>l.item_code===code).map(l=>{const vendor=s.vendors[l.vendor_code],pack=n(l.pack_quantity),buy=pack>0?Math.ceil(q/pack-1e-9)*pack:null,ex=buy!==null&&l.ex_gst!=null?buy*n(l.ex_gst):null,inc=buy!==null&&l.inc_gst!=null?buy*n(l.inc_gst):null;const warnings=[];if(buy===null)warnings.push('Pack not confirmed');if(ex===null||inc===null)warnings.push('Price / tax unconfirmed');if(!grade||!l.grade||l.grade.toLowerCase()!==grade.toLowerCase())warnings.push(!grade?'Specify required grade':'Grade match not confirmed');if(ex!==null&&vendor&&ex<vendor.min)warnings.push('Add ₹'+(vendor.min-ex).toLocaleString('en-IN')+' ex-GST to reach vendor minimum, or obtain a waiver');let freight=null;const ft=String(l.freight||''),loc=String(location).trim().toLowerCase();const threshold=ft.match(/Free above ₹([\d,]+); otherwise ₹([\d,]+)/i);if(threshold&&ex!==null)freight=ex>numeric(threshold[1])?0:numeric(threshold[2]);else if(/₹2,500\/trip to Bengaluru/i.test(ft)&&loc==='bengaluru')freight=2500;else if(/Free next-day delivery above ₹2,000 in Bengaluru/i.test(ft)&&loc==='bengaluru'&&inc!==null&&inc>2000)freight=0;if(freight===null)warnings.push('Freight unconfirmed');else if(freight>0)warnings.push('Freight tax treatment unconfirmed');let delivery=null;if(/next-day if eligible/i.test(l.lead_time||'')&&freight===0&&loc==='bengaluru'){let date=new Date(s.asOf+'T00:00:00Z');date.setUTCDate(date.getUTCDate()+1);delivery=date.toISOString().slice(0,10);}if(!delivery)warnings.push('Arrival not confirmed; dispatch/working days are not firm arrival');if(needed&&delivery&&delivery>needed)warnings.push('Estimated arrival misses deadline');if(!l.validity)warnings.push('Quote validity unconfirmed');else{const t=Date.parse(l.validity);if(!Number.isFinite(t)||t<Date.parse(s.asOf))warnings.push('Quote expired or validity unconfirmed');}const packing=l.packing_included===true?0:l.packing_gross??null;if(packing===null)warnings.push('Packing charge or inclusion unconfirmed');const grossFreight=freight===0?0:l.freight_gross??null;const landed=buy>0&&inc!==null&&packing!==null&&grossFreight!==null?(inc+packing+grossFreight)/buy:null;return {line:l,vendor,buy,ex,inc,freight,landed,total:inc!==null&&freight!==null?inc+freight:null,excess:buy===null?null:buy-q,delivery,warnings,feasible:warnings.length===0};});}


export function purchasingHistory(s) {
 const months=new Map();
 function add(date, qty, rate) {
   if (!valid(date) || date>s.asOf || !(qty>0) || rate==null || !Number.isFinite(Number(rate))) return;
   const month=date.slice(0,7), point=months.get(month)||{month,value:0,lines:0};
   point.value+=qty*rate;point.lines++;months.set(month,point);
 }
 for(const line of s.po_history||[]) add(line.date,line.qty,line.rate);
 for(const order of s.orders||[]) if(order.placed_on) add(order.placed_on,order.qty,order.rate);
 return [...months.values()].sort((a,b)=>a.month.localeCompare(b.month));
}
export function supplierService(s) {
 const vendors=new Map();
 for (const order of s.orders||[]) {
   const late=order.status==='Ordered'&&order.remaining>0&&valid(order.date)&&order.date<s.asOf;
   const measured=order.status==='Received'&&valid(order.completed_on)&&valid(order.first_promised_date);
   if(!late&&!measured)continue;
   const row=vendors.get(order.vendor)||{vendor:order.vendor,late:0,daysLate:0,completed:0,onTime:0};
   if(late){row.late++;row.daysLate+=(Date.parse(s.asOf)-Date.parse(order.date))/86400000;}
   if(measured){row.completed++;if(order.completed_on<=order.first_promised_date)row.onTime++;}
   vendors.set(order.vendor,row);
 }
 return [...vendors.values()].sort((a,b)=>b.daysLate-a.daysLate||b.completed-a.completed);
}

