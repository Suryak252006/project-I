import test from 'node:test';
import assert from 'node:assert/strict';
import {act,suggestions} from '../lib/domain.js';
import {overview,purchasingHistory,supplierService} from '../public/intelligence.js';

const actor=role=>({role,id:role,name:role});
const item={code:'A',name:'Sample',vendor:'V',unit:'box',chemical:false,book:2,receipts:0,issues:0,held:0,reorder:8,usual:4,rate:10,lots:[]};
const order={id:'o',code:'A',qty:6,remaining:6,rate:10,vendor:'V',date:'2026-11-28',first_promised_date:'2026-11-28',status:'Ordered'};
const base={asOf:'2026-12-01',items:[item],orders:[order],vendors:{V:{days:3,min:0}},requests:[],log:[]};
const receive=(s,qty,hold,reference)=>act(s,actor('stores'),{type:'receive',id:'o',qty,hold,verified:true,lot:reference,reference});
const d=s=>overview(s,suggestions(s));

test('Partial held receipt reduces PO exposure, preserves usable stock and triggers replenishment',()=>{
 const next=receive(base,3,true,'GRN-test-1');
 assert.equal(next.items[0].book,5);
 assert.equal(d(next).positions.A.usable,2);
 assert.equal(d(next).overdue.length,1);
 assert.equal(d(next).overdueValue,30);
 assert.equal(suggestions(next)[0].gap,3);
 assert.equal(suggestions(next)[0].qty,4);
 assert.throws(()=>receive(next,3,true,'GRN-test-1'));
 const done=receive(next,3,false,'GRN-test-2');
 assert.equal(d(done).positions.A.usable,5);
 assert.equal(d(done).overdue.length,0);
 assert.equal(supplierService(done)[0].completed,1);
 assert.equal(supplierService(done)[0].onTime,0);
});
test('Issue updates reservations, stock and project coverage together',()=>{
 const seed={...base,requests:[{id:'r',created_by:'scientist',code:'A',project:'RD-101',qty:2,approved_qty:2,status:'Approved',date:'2026-12-02'}]};
 const next=act(seed,actor('stores'),{type:'issue',id:'r',qty:1,lot:'QA',verified:true});
 assert.equal(d(next).positions.A.book,1);
 assert.equal(d(next).positions.A.reserved,1);
 assert.equal(d(next).rows[0].allocation.need,1);
});
test('Supplier follow-up changes current overdue signal but preserves first promise',()=>{
 const next=act(base,actor('purchasing'),{type:'follow_up',id:'o',date:'2026-12-03',note:'Supplier confirmed new arrival'});
 assert.equal(d(next).overdue.length,0);
 assert.equal(next.orders[0].first_promised_date,order.first_promised_date);
});
test('Monthly values combine original PO facts with newly placed lines and exclude drafts',()=>{
 const s={...base,po_history:[{date:'2026-11-10',qty:2,rate:9}],orders:[order,{...order,placed_on:'2026-12-01'},{...order,status:'Draft'}]};
 assert.deepEqual(purchasingHistory(s),[{month:'2026-11',value:18,lines:1},{month:'2026-12',value:60,lines:1}]);
});
