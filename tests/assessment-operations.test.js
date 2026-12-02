import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/assessment.js';
import {validate} from '../lib/extraction.js';
import {suggestions} from '../lib/domain.js';

const item={code:'A',name:'Dichloromethane',unit:'L',density:.8,book:12,held:0,issues:0,returns:0,reorder:5,usual:5,rate:100,vendor:'V',chemical:true,lots_verified:true,lots:[{id:'expired',qty:8,expiry:'2026-11-15'},{id:'early',qty:4,expiry:'2026-12-20'}]};
function state(){return {revision:0,data:{asOf:'2026-12-01',items:[structuredClone(item)],vendors:{V:{days:10,min:0}},orders:[],requests:[],log:[]}};}
async function post(state,role,command){
 const req={method:'POST',headers:{'x-workspace-role':role},body:{state,command:{revision:state.revision,...command}}};
 const res={setHeader(){},status(n){this.code=n;return this;},json(body){this.body=body;}};
 await handler(req,res);
 assert.equal(res.code,200,res.body.error);
 return res.body.publicState;
}
test('Assessment API traverses request, approval, issue and a lot-linked partial return',async()=>{
 let s=await post(state(),'scientist',{type:'request',project:'RD-102',code:'A',qty:3,date:'2026-12-04'});
 const id=s.data.requests[0].id;
 s=await post(s,'manager',{type:'approve_request',id});
 s=await post(s,'stores',{type:'issue',id,qty:3,lot:'early',verified:true});
 const issued=s.data.requests[0].issues[0];
 s=await post(s,'stores',{type:'return',id,issue_id:issued.id,qty:1.5,verified:true,reason:'Unused quantity returned for inspection'});
 const returned=s.data.items[0].lots.at(-1);
 assert.equal(returned.source_lot,'early');assert.equal(returned.held,true);
 assert.equal(s.data.items[0].book,10.5);assert.equal(suggestions(s.data)[0].available,1);
 assert.equal(s.revision,4);assert.equal(s.data.log.at(-1).role,'stores');
});
test('Late partial PO offsets overall reorder only, with a separate expedite signal',()=>{
 const s=state().data;
 s.requests=[{code:'A',qty:7,status:'Pending',date:'2026-12-04'}];
 s.orders=[{code:'A',qty:10,remaining:4,status:'Ordered',confirmed_date:'2026-12-10'}];
 s.quote_lines=[{item_code:'A',vendor_code:'V',pack_quantity:3}];
 const [r]=suggestions(s);assert.equal(r.available,4);assert.equal(r.effective,1);assert.equal(r.qty,6);assert.equal(r.deadline_risk,true);
 s.orders[0].confirmed_date='2026-12-03';assert.equal(suggestions(s)[0].deadline_risk,false);
});
test('A single DCM request uses master identity, density and assessment Friday',()=>{
 const msg={id:'1',timestamp:'2026-12-11',text:'4 kg DCM for RD-102 by Friday'};
 const raw={source_id:'1',line:1,raw_quantity:4,raw_unit:'kg',quantity_evidence:'4 kg',project:'RD-102',action:'request'};
 const [r]=validate('requests',{lines:[raw]},[msg],{items:[item],as_of:'2026-12-01'}).lines;
 assert.equal(r.item_code,'A');assert.equal(r.quantity,5);assert.equal(r.needed_by,'2026-12-04');assert.deepEqual(r.review,[]);
});
