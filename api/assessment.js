// Public assessment snapshot only: approved actual assessment records, no shared writes.
// The fixed snapshot ID is server-owned; a visitor cannot select a private workspace or cache.
import {gunzipSync} from 'node:zlib';
import {load,cacheFor} from '../lib/backend.js';
import {act,roles} from '../lib/domain.js';
import {view} from './workspace.js';
import {masterFor,keyFor} from '../lib/extraction.js';
import {legacyPrompts} from '../lib/legacy-prompts.js';
const workspace='public-assessment-workbook-v2';
const actorFor=role=>({id:'public-'+role,name:'Assessment '+({scientist:'Scientist',stores:'Stores',purchasing:'Purchasing',manager:'Approver',reviewer:'Reviewer'}[role]),role,workspace_id:workspace,allowed_roles:roles,access:'isolated-assessment'});
const allowed=new Set(['request','review','resolve_cancellation','cancel','approve_request','reject_request','purchase_needed','issue','return','count','approve_count','reject_count','resolve_reservations','create_item','approve_item','amend_draft','draft','approve_order','place_order','cancel_order','receive','follow_up','import_requests','save_quotes']);
const payload=(state,role)=>({...view(state,actorFor(role)),publicState:state});
async function reviewed(kind){if(!['requests','quotes'].includes(kind))throw Error('Choose a reviewed assessment batch');const row=await load(workspace),input=row.data.sources[kind],master=masterFor(row.data);const key=keyFor(kind,input,master,'lab-extraction-v3');const hit=await cacheFor(workspace).get(key);if(!hit||!hit.provenance.startsWith('Reviewed ChatGPT-assisted assessment extraction'))throw Error('Reviewed assessment batch is unavailable');return {key,...hit,cache_hit:true,legacy:true,prompt:legacyPrompts[kind]}}
function validState(state){const d=state?.data;return Number.isSafeInteger(state?.revision)&&state.revision>=0&&state.revision<=1000&&d?.asOf==='2026-12-01'&&Array.isArray(d.items)&&d.items.length<=200&&Array.isArray(d.requests)&&d.requests.length<=250&&Array.isArray(d.orders)&&d.orders.length<=250&&Array.isArray(d.log)&&d.log.length<=500&&d.vendors&&typeof d.vendors==='object'&&!Array.isArray(d.vendors)}
export default async function handler(req,res){res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');try{
 const role=req.headers?.['x-workspace-role']||'manager';if(!roles.includes(role))return res.status(403).json({error:'Unknown assessment role'});
 if(req.method==='GET' && req.query?.download==='ledger'){
   const {data}=await load('public-workbook-audit-v2');
   const csv=gunzipSync(Buffer.from(data.gzip_base64,'base64'));
   res.setHeader('Content-Type','text/csv; charset=utf-8');
   res.setHeader('Content-Disposition','attachment; filename="nusynth-ledger-audit.csv"');
   return res.status(200).end(csv);
 }
 if(req.method==='GET' && req.query?.inbox){
   const kind=req.query.inbox;
   if(!['requests','quotes'].includes(kind)||role==='scientist'||role==='stores'&&kind!=='requests'||role==='purchasing'&&kind!=='quotes')return res.status(403).json({error:'Role cannot view this inbox'});
   return res.status(200).json({runs:[await reviewed(kind)],pending:[]});
 }
 if(req.method==='GET' && req.query?.material!==undefined){
   const code=String(req.query.material);
   if(!/^(?:[A-Z]{2,6}-[0-9]{3}|unmatched)$/.test(code))return res.status(400).json({error:'Invalid material code'});
   const evidence=await load('ledger-evidence-'+code.toLowerCase());
   return res.status(200).json({rows:evidence.data.rows});
 }
 if(req.method==='GET'){const row=await load(workspace);return res.status(200).json(payload({revision:0,data:row.data},role))}
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 if(req.headers?.['sec-fetch-site']==='cross-site'||req.headers?.origin&&new URL(req.headers.origin).host!==req.headers.host)return res.status(403).json({error:'Cross-site request blocked'});
 const b=typeof req.body==='string'?JSON.parse(req.body):req.body;if(!b||JSON.stringify(b).length>350000)return res.status(413).json({error:'Session limit reached. Reset session to continue.'});
 const {state,command:c}=b;if(!validState(state)||!c||typeof c.type!=='string')throw Error('Invalid or full assessment session; reset session');
 if(c.type==='view'){
   if(c.include_sources===true && !state.data.source_audit){
     const baseline=await load(workspace);
     if(baseline.data.source_audit){state.data.source_audit=baseline.data.source_audit;state.data.po_history=baseline.data.po_history;}
   }
   return res.status(200).json(payload(state,role));
 }
 if(c.type==='extract'){if(c.assessment!==true)return res.status(403).json({error:'Live AI is available only in the staff workspace; replay the original assessment batches here.'});if(role==='scientist'||role==='stores'&&c.kind!=='requests'||role==='purchasing'&&c.kind!=='quotes')return res.status(403).json({error:'Choose the appropriate role'});return res.status(200).json(await reviewed(c.kind))}
 if(!allowed.has(c.type))throw Error('Action unavailable in this assessment session');
 if(c.revision!==state.revision)return res.status(409).json({error:'Refresh the session before retrying'});
 if(['import_requests','save_quotes'].includes(c.type)){const run=await reviewed(c.type==='import_requests'?'requests':'quotes');if(c.key!==run.key||c.type==='save_quotes'&&c.reviewed!==true)throw Error('Replay and review the matching batch first');c.lines=run.output.lines}
 const next=act(state.data,actorFor(role),c);return res.status(200).json(payload({revision:state.revision+1,data:next},role))
 }catch(e){return res.status(/role cannot/.test(e.message)?403:400).json({error:String(e.message||'Assessment action failed').slice(0,300)})}}
