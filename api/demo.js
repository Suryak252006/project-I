// Public demo. No Supabase, environment secrets, external calls or shared storage.
// All mutations use the real domain engine against caller-owned synthetic state only.
import {act,suggestions,sourceFingerprint,roles,freeStock,available} from '../lib/domain.js';
import {validate,masterFor,keyFor,prompts} from '../lib/extraction.js';
const actorFor=role=>({id:'demo-'+role,name:'Demo '+role,role,workspace_id:'synthetic-demo'});
const item=(code,name,unit,book,reorder,usual,rate,extra={})=>({code,name,unit,book,reorder,usual,rate,opening:book,receipts:0,issues:0,returns:0,adjustment:0,held:0,discrepancy:false,chemical:!['box','pack','nos'].includes(unit),vendor:'DEMO-V1',density:null,note:'',...extra});
function fixture(){return {
 asOf:'2026-12-01',clock_mode:'assessment',timezone:'Asia/Kolkata',projects:['DEMO-P1','DEMO-P2'],
 items:[
 item('DEMO-A','Demo solvent A','L',12,5,10,120,{category:'Solvent',density:.8,lots_verified:true,lots:[{id:'DEMO-LOT-A',qty:12,expiry:'2027-03-01',held:false}]}),
 item('DEMO-B','Demo reagent B','kg',1,3,5,420,{category:'Reagent',lots_verified:true,lots:[{id:'DEMO-LOT-B',qty:1,expiry:'2027-06-01',held:false}]}),
 item('DEMO-C','Demo gloves','box',2,4,6,230,{category:'Consumable',chemical:false}),
 item('DEMO-D','Demo expired reagent','kg',3,2,5,700,{category:'Reagent',held:3,lots_verified:true,lots:[{id:'DEMO-LOT-D',qty:3,expiry:'2026-11-15',held:true}],note:'Synthetic expired lot — held'}),
 item('DEMO-E','Demo disputed solvent','L',18,5,10,150,{category:'Solvent',discrepancy:true,provisional_book:8,note:'Synthetic receipt mismatch; verify physical count'})
 ],
 vendors:{'DEMO-V1':{name:'Demo supplier North',min:500,days:3},'DEMO-V2':{name:'Demo supplier South',min:1000,days:5}},
 requests:[
 {id:'DEMO-R1',code:'DEMO-A',qty:2,project:'DEMO-P1',date:'2026-12-03',who:'Demo scientist',created_by:'demo-scientist',status:'Pending',msg:'Synthetic request ready for approval'},
 {id:'DEMO-R2',code:'DEMO-B',qty:4,project:'DEMO-P2',date:'2026-12-02',who:'Demo scientist',created_by:'demo-scientist',status:'Pending',msg:'Synthetic material shortage'},
 {id:'DEMO-R3',code:'DEMO-E',qty:null,project:'DEMO-P1',date:null,who:'Demo scientist',created_by:'demo-scientist',status:'Review',note:'Confirm quantity and deadline',msg:'Need a bottle, soon'}
 ],
 orders:[{id:'DEMO-PO1',group:'DEMO-PO1',external_ref:'DEMO-PO1',code:'DEMO-C',vendor:'DEMO-V1',qty:6,remaining:6,rate:230,date:'2026-11-30',status:'Ordered',created_by:'demo-purchasing'}],
 sources:{requests:[{id:'DEMO-M1',sender:'Demo scientist',timestamp:'2026-12-01T09:00:00+05:30',text:'Need 500 g Demo reagent B for DEMO-P1 by 2026-12-04.'},{id:'DEMO-M2',sender:'Demo scientist',timestamp:'2026-12-01T10:00:00+05:30',text:'Need one bottle of Demo solvent A urgently.'}],quotes:[{id:'DEMO-Q1',source:'Demo supplier North',text:'Demo reagent B: Rs 420/kg excluding GST, 1 kg pack, lab grade, valid 2026-12-15. Dispatch 3 days.'},{id:'DEMO-Q2',source:'Demo supplier South',text:'Demo reagent B: Rs 2300 per 5 kg pack including GST, lab grade, valid 2026-12-15. Dispatch 5 days.'}]},
 quotes:[],quote_lines:[],log:[],checks:'SYNTHETIC PRACTICE DATA ONLY. Demo receipt mismatch, missing request quantity/date, expired lot and overdue purchase line illustrate the actual controls. No assessment records are included.',
 data_exceptions:[{source:'DEMO-E',reason:'Synthetic receipt discrepancy. Verify count, do not silently correct.'},{source:'DEMO-M2',reason:'Unknown bottle volume and date. Human confirmation required.'}]
}}
const samples={requests:{lines:[{source_id:'DEMO-M1',line:1,item_code:'DEMO-B',raw_quantity:.5,raw_unit:'kg',quantity_evidence:'500 g',material_name:'Demo reagent B',project:'DEMO-P1',needed_by:'2026-12-04',action:'request',review:[]},{source_id:'DEMO-M2',line:1,item_code:'DEMO-A',raw_quantity:null,raw_unit:null,material_name:'Demo solvent A',quantity_evidence:null,project:null,needed_by:null,action:'request',review:['Confirm bottle capacity']}]},quotes:{lines:[{source_id:'DEMO-Q1',line:1,vendor_code:'DEMO-V1',item_code:'DEMO-B',quoted_price:420,price_basis:'stock_unit',pack_quantity:1,gst:'excluded',grade:'lab grade',validity:'2026-12-15',lead_time:'Dispatch 3 days',review:[]},{source_id:'DEMO-Q2',line:1,vendor_code:'DEMO-V2',item_code:'DEMO-B',quoted_price:2300,price_basis:'pack',pack_quantity:5,gst:'included',grade:'lab grade',validity:'2026-12-15',lead_time:'Dispatch 5 days',review:[]}]}};
samples.requests.lines[0].raw_quantity=500;samples.requests.lines[0].raw_unit='g';
function replay(kind){if(!Object.hasOwn(samples,kind))throw Error('Choose sample requests or quotes.');const d=fixture(),input=d.sources[kind],master=masterFor(d),output=validate(kind,samples[kind],input,master);return {key:keyFor(kind,input,master),output,provenance:'Fixed synthetic sample — validated by application code, not live AI',cache_hit:true,prompt:prompts[kind]}}
function initial(){const d=fixture(),q=replay('quotes').output.lines;d.quote_lines=q.map(x=>({...x,fingerprint:sourceFingerprint(x)}));d.quotes=q.map(x=>[x.source_id,x.vendor_code,x.item_code,x.ex_gst,x.inc_gst,x.pack_quantity+' '+x.stock_unit,x.lead_time,'Synthetic quote; freight and arrival require confirmation']);return {revision:0,data:d}}
function view(state,role){const actor=actorFor(role),data=structuredClone(state.data);if(role==='scientist'){data.requests=data.requests.filter(x=>x.created_by===actor.id);data.items=data.items.map(i=>({...i,free_stock:freeStock(state.data,i),usable_stock:available(i,data.asOf)}));for(const k of ['orders','vendors','quotes','quote_lines','sources','log','checks','data_exceptions','item_proposals','policy'])delete data[k]}return {revision:state.revision,actor,data,recommendations:role==='scientist'?[]:suggestions(state.data),demoState:state}}
const allowed=new Set(['request','review','resolve_cancellation','cancel','approve_request','reject_request','purchase_needed','issue','return','count','approve_count','reject_count','resolve_reservations','create_item','approve_item','amend_draft','draft','approve_order','place_order','cancel_order','receive','follow_up','import_requests','save_quotes']);
export default async function handler(req,res){res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');try{
 if(req.method==='GET')return res.status(200).json(view(initial(),'manager'));
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 if(req.headers?.['sec-fetch-site']==='cross-site'||req.headers?.origin&&new URL(req.headers.origin).host!==req.headers.host)return res.status(403).json({error:'Cross-site request blocked'});
 const b=typeof req.body==='string'?JSON.parse(req.body):req.body;if(!b||JSON.stringify(b).length>180000)return res.status(413).json({error:'Demo input too large; reset the demo.'});
 const {state,role,command:c}=b;if(!roles.includes(role)||!state||!Number.isSafeInteger(state.revision)||state.revision<0||!state.data||!c||typeof c.type!=='string')throw Error('Invalid demo session; reset the demo.');
 const d=state.data;if(d.asOf!=='2026-12-01'||!Array.isArray(d.items)||d.items.length>100||!Array.isArray(d.requests)||d.requests.length>200||!Array.isArray(d.orders)||d.orders.length>200||!Array.isArray(d.log)||d.log.length>300||!d.vendors)throw Error('Demo limit reached; reset the demo.');
 if(c.type==='view')return res.status(200).json(view(state,role));
 if(c.type==='extract'){if(c.assessment!==true)throw Error('Public demo uses fixed synthetic samples only; live extraction requires the private workspace.');if(role==='scientist'||role==='stores'&&c.kind!=='requests'||role==='purchasing'&&c.kind!=='quotes')throw Error('Switch to the appropriate demo role.');return res.status(200).json(replay(c.kind))}
 if(!allowed.has(c.type))throw Error('Action not available in public demo.');
 if(c.revision!==state.revision)return res.status(409).json({error:'Refresh the demo before retrying.'});
 if(c.type==='import_requests'||c.type==='save_quotes'){const run=replay(c.type==='import_requests'?'requests':'quotes');if(c.key!==run.key||c.type==='save_quotes'&&c.reviewed!==true)throw Error('Replay and review the matching sample first.');c.lines=run.output.lines}
 const next=act(d,actorFor(role),c);return res.status(200).json(view({revision:state.revision+1,data:next},role))
 }catch(e){return res.status(400).json({error:String(e.message||'Demo action failed').slice(0,300)})}}
