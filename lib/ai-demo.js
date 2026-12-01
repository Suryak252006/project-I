// Public, read-only live AI demonstration. No company data or visitor text reaches the model.
import {extract,prompts} from './extraction.js';
export const demoMaster={as_of:'2026-12-01',projects:['DEMO-101'],items:[{code:'DEMO-S',name:'Example Solvent',unit:'L',density:.8},{code:'DEMO-R',name:'Example Reagent',unit:'kg',density:null}],vendors:[{code:'DEMO-A',name:'Example Supplier A'},{code:'DEMO-B',name:'Example Supplier B'}]};
const scenarios={
 requests:{
  input:[{id:'demo-r1',sender:'Example researcher',timestamp:'2026-12-01T09:00:00+05:30',text:'Need 800 g Example Solvent and 500 g Example Reagent for DEMO-101 by 2026-12-03.'},{id:'demo-r2',sender:'Example researcher',timestamp:'2026-12-01T10:00:00+05:30',text:'One bottle Example Solvent, urgent.'}],
  expected:[{source_id:'demo-r1',item_code:'DEMO-S',quantity:1,project:'DEMO-101',needed_by:'2026-12-03',action:'request'},{source_id:'demo-r1',item_code:'DEMO-R',quantity:.5,project:'DEMO-101',needed_by:'2026-12-03',action:'request'},{source_id:'demo-r2',item_code:'DEMO-S',quantity:null,project:null,needed_by:null,action:'request'}]
 },
 quotes:{
  input:[{id:'demo-q1',source:'Example Supplier A',text:'Example Supplier A: Example Solvent INR 100/kg excluding GST. Grade AR. Dispatch in 3 days.'},{id:'demo-q2',source:'Example Supplier B',text:'Example Supplier B: Example Solvent INR 118/L including GST. Grade AR. Freight extra.'}],
  expected:[{source_id:'demo-q1',item_code:'DEMO-S',vendor_code:'DEMO-A',ex_gst:80,inc_gst:94.4},{source_id:'demo-q2',item_code:'DEMO-S',vendor_code:'DEMO-B',ex_gst:100,inc_gst:118}]
 }
};
const equal=(a,b)=>typeof b==='number'?typeof a==='number'&&Math.abs(a-b)<1e-8:a===b;
export function demoChecks(kind,lines){const expected=scenarios[kind].expected;const checks=expected.flatMap(row=>Object.entries(row).filter(([k])=>!['source_id','item_code'].includes(k)).map(([field,want])=>{const found=lines.filter(l=>l.source_id===row.source_id&&l.item_code===row.item_code);const actual=found.length===1?found[0][field]:null;return {source:row.source_id,item:row.item_code,field,expected:want,actual:actual??null,pass:found.length===1&&equal(actual,want)};}));checks.push({field:'line count',expected:expected.length,actual:lines.length,pass:expected.length===lines.length});return checks;}
export async function runDemo(kind,cache,provider,enabled){if(!Object.hasOwn(scenarios,kind))throw Error('Choose lab messages or vendor quotes');if(!enabled)throw Error('Synthetic live AI is not enabled. The reviewed assessment replay remains available.');const {input}=scenarios[kind];const run=await extract(kind,input,demoMaster,cache,provider);const checks=demoChecks(kind,run.output.lines);return {...run,demo:true,prompt:prompts[kind],input,master:demoMaster,checks,provenance:run.cache_hit?'Cached synthetic AI result; no new model call':'Live model output on fictional data; human review required'};}
