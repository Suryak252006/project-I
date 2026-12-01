// Public assessment snapshot only: approved actual assessment records, no shared writes.
// The fixed snapshot ID is server-owned; a visitor cannot select a private workspace or cache.
import {load,cacheFor} from '../lib/backend.js';
import {act,roles} from '../lib/domain.js';
import {view} from './workspace.js';
import {masterFor,keyFor} from '../lib/extraction.js';
import {model} from '../lib/backend.js';
import {runDemo} from '../lib/ai-demo.js';
import {legacyPrompts} from '../lib/legacy-prompts.js';
const workspace='public-assessment-v1';
const actorFor=role=>({id:'public-'+role,name:'Assessment '+({scientist:'Scientist',stores:'Stores',purchasing:'Purchasing',manager:'Approver',reviewer:'Reviewer'}[role]),role,workspace_id:workspace,allowed_roles:roles,access:'isolated-assessment'});
const allowed=new Set(['request','review','resolve_cancellation','cancel','approve_request','reject_request','purchase_needed','issue','return','count','approve_count','reject_count','resolve_reservations','create_item','approve_item','amend_draft','draft','approve_order','place_order','cancel_order','receive','follow_up','import_requests','save_quotes']);
const payload=(state,role)=>({...view(state,actorFor(role)),publicState:state});
async function reviewed(kind){if(!['requests','quotes'].includes(kind))throw Error('Choose a reviewed assessment batch');const row=await load(workspace),input=row.data.sources[kind],master=masterFor(row.data);const key=keyFor(kind,input,master,'lab-extraction-v3');const hit=await cacheFor(workspace).get(key);if(!hit||!hit.provenance.startsWith('Reviewed ChatGPT-assisted assessment extraction'))throw Error('Reviewed assessment batch is unavailable');return {key,...hit,cache_hit:true,legacy:true,prompt:legacyPrompts[kind]}}
function validState(state){const d=state?.data;return Number.isSafeInteger(state?.revision)&&state.revision>=0&&state.revision<=1000&&d?.asOf==='2026-12-01'&&Array.isArray(d.items)&&d.items.length<=200&&Array.isArray(d.requests)&&d.requests.length<=250&&Array.isArray(d.orders)&&d.orders.length<=250&&Array.isArray(d.log)&&d.log.length<=500&&d.vendors&&typeof d.vendors==='object'&&!Array.isArray(d.vendors)}
export default async function handler(req,res){res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');try{
 const role=req.headers?.['x-workspace-role']||'manager';if(!roles.includes(role))return res.status(403).json({error:'Unknown assessment role'});
 if(req.method==='GET'){const row=await load(workspace);return res.status(200).json(payload({revision:0,data:row.data},role))}
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 if(req.headers?.['sec-fetch-site']==='cross-site'||req.headers?.origin&&new URL(req.headers.origin).host!==req.headers.host)return res.status(403).json({error:'Cross-site request blocked'});
 const b=typeof req.body==='string'?JSON.parse(req.body):req.body;if(!b||JSON.stringify(b).length>350000)return res.status(413).json({error:'Session limit reached. Reset session to continue.'});
 const {state,command:c}=b;if(!validState(state)||!c||typeof c.type!=='string')throw Error('Invalid or full assessment session; reset session');
 if(c.type==='view')return res.status(200).json(payload(state,role));
 if(c.type==='extract'&&c.demo===true){if(role==='scientist'||role==='stores'&&c.kind!=='requests'||role==='purchasing'&&c.kind!=='quotes')return res.status(403).json({error:'Choose the appropriate role'});if(c.input!==undefined||c.assessment===true)return res.status(400).json({error:'Only fixed fictional demo inputs are allowed'});const enabled=process.env.AI_SYNTHETIC_DEMO_ENABLED==='true'||(process.env.AI_SYNTHETIC_DEMO_ENABLED!=='false'&&process.env.AI_LIVE_ENABLED==='true');return res.status(200).json(await runDemo(c.kind,cacheFor(workspace),model(),enabled))}
 if(c.type==='extract'){if(c.assessment!==true)return res.status(403).json({error:'Live AI is available only in the staff workspace; replay the original assessment batches here.'});if(role==='scientist'||role==='stores'&&c.kind!=='requests'||role==='purchasing'&&c.kind!=='quotes')return res.status(403).json({error:'Choose the appropriate role'});return res.status(200).json(await reviewed(c.kind))}
 if(!allowed.has(c.type))throw Error('Action unavailable in this assessment session');
 if(c.revision!==state.revision)return res.status(409).json({error:'Refresh the session before retrying'});
 if(['import_requests','save_quotes'].includes(c.type)){const run=await reviewed(c.type==='import_requests'?'requests':'quotes');if(c.key!==run.key||c.type==='save_quotes'&&c.reviewed!==true)throw Error('Replay and review the matching batch first');c.lines=run.output.lines}
 const next=act(state.data,actorFor(role),c);return res.status(200).json(payload({revision:state.revision+1,data:next},role))
 }catch(e){return res.status(/role cannot/.test(e.message)?403:400).json({error:String(e.message||'Assessment action failed').slice(0,300)})}}
