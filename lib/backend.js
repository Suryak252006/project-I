const env=()=>{const {SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:pub,SUPABASE_SERVICE_ROLE_KEY:secret}=process.env;if(!url||!pub||!secret)throw Error('Server database configuration is missing');return {url:url.replace(/\/$/,''),pub,secret}};
async function request(path,{method='GET',body,token,service=false,prefer}={}){let {url,pub,secret}=env(),key=service?secret:pub;let headers={apikey:key,'Content-Type':'application/json'};if(token)headers.Authorization='Bearer '+token;else if(service&&secret.startsWith('ey'))headers.Authorization='Bearer '+secret;if(prefer)headers.Prefer=prefer;let r=await fetch(url+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store'});if(!r.ok)throw Error(r.status===401||r.status===403?'Sign-in or access denied':'Database request failed ('+r.status+')');return r.status===204?null:await r.json()}
export const login=(email,password)=>request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});
export async function member(token){if(!token)throw Error('Sign in first');let u=await request('/auth/v1/user',{token}),m=(await request('/rest/v1/lab_members?user_id=eq.'+encodeURIComponent(u.id)+'&select=role,display_name,workspace_id',{service:true}))[0];if(!m)throw Error('Your account is not assigned to this workspace');return {id:u.id,name:m.display_name,role:m.role,workspace_id:m.workspace_id}}
// Server-only passwordless sign-in for a previously verified manager. Never return OTPs to the client.
export async function staffMagicSession(userId,workspace){const memberships=await request('/rest/v1/lab_members?user_id=eq.'+encodeURIComponent(userId)+'&select=role,workspace_id',{service:true});const m=memberships[0];if(!m||m.role!=='manager'||m.workspace_id!==workspace)throw Error('Sign-in or access denied');const u=await request('/auth/v1/admin/users/'+encodeURIComponent(userId),{service:true});if(u.id!==userId||!u.email||!u.email_confirmed_at||(u.banned_until&&Date.parse(u.banned_until)>Date.now()))throw Error('Sign-in or access denied');const generated=await request('/auth/v1/admin/generate_link',{method:'POST',service:true,body:{type:'magiclink',email:u.email}});const hash=generated.hashed_token||generated.properties?.hashed_token;if(typeof hash!=='string'||!hash)throw Error('Sign-in or access denied');const session=await request('/auth/v1/verify',{method:'POST',body:{token_hash:hash,type:'email'}});const actor=await member(session.access_token);if(actor.id!==userId||actor.role!=='manager'||actor.workspace_id!==workspace)throw Error('Sign-in or access denied');return {session,actor}}
export async function load(workspace){let row=(await request('/rest/v1/lab_workspace?id=eq.'+encodeURIComponent(workspace)+'&select=revision,data',{service:true}))[0];if(!row)throw Error('Workspace has not been seeded');if(row.data.clock_mode==='live')row.data.asOf=new Intl.DateTimeFormat('en-CA',{timeZone:row.data.timezone||'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());return row}
export async function save(workspace,revision,data){let rows=await request('/rest/v1/lab_workspace?id=eq.'+encodeURIComponent(workspace)+'&revision=eq.'+revision,{method:'PATCH',service:true,prefer:'return=representation',body:{revision:revision+1,data,updated_at:new Date().toISOString()}});if(!rows?.length)throw Error('Another user changed this workspace. Refresh and try again.');return rows[0]}
export const cacheFor=workspace=>({async get(key){return (await request('/rest/v1/lab_ai_cache?workspace_id=eq.'+encodeURIComponent(workspace)+'&key=eq.'+encodeURIComponent(key)+'&select=output,provenance',{service:true}))[0]||null},async put(key,{output,provenance}){await request('/rest/v1/lab_ai_cache?on_conflict=workspace_id,key',{method:'POST',service:true,prefer:'resolution=ignore-duplicates,return=minimal',body:{workspace_id:workspace,key,output,provenance}})}});
function extractionFormat(kind){
 const nullable=t=>({type:[t,'null']});
 const fields=kind==='requests'
   ? {sender:{type:'string'},original:{type:'string'},raw_quantity:nullable('number'),raw_unit:nullable('string'),material_name:nullable('string'),quantity_evidence:nullable('string'),project:nullable('string'),needed_by:nullable('string'),action:{type:'string',enum:['request','purchase','cancel']}}
   : {vendor_code:nullable('string'),quoted_price:nullable('number'),price_basis:{type:['string','null'],enum:['stock_unit','kg','pack',null]},pack_quantity:nullable('number'),gst:{type:['string','null'],enum:['included','excluded',null]},...Object.fromEntries(['freight','lead_time','payment','grade','validity','minimum'].map(k=>[k,nullable('string')]))};
 const properties={source_id:{type:'string'},line:{type:'integer'},item_code:nullable('string'),review:{type:'array',items:{type:'string'}},...fields};
 const row={type:'object',properties,additionalProperties:false,required:Object.keys(properties)};
 return {type:'json_schema',json_schema:{name:'lab_'+kind,strict:true,schema:{type:'object',additionalProperties:false,required:['lines'],properties:{lines:{type:'array',items:row}}}}};
}
export function model(){const {AI_BASE_URL,AI_API_KEY,AI_MODEL}=process.env;if(!AI_BASE_URL||!AI_API_KEY||!AI_MODEL)return null;return async (system,input,kind)=>{let r=await fetch(AI_BASE_URL.replace(/\/$/,'')+'/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+AI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:AI_MODEL,messages:[{role:'system',content:system},{role:'user',content:JSON.stringify(input)}],response_format:extractionFormat(kind),temperature:0}),signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error('AI provider unavailable ('+r.status+')');let j=await r.json();return JSON.parse(j.choices[0].message.content)}}

async function allRows(path) {
 const rows=[];
 for(let offset=0;;offset+=100){
   const page=await request(path+'&limit=100&offset='+offset,{service:true});
   rows.push(...page);
   if(page.length<100)return rows;
 }
}
export function inboxFor(workspace,kind){
 const scoped='workspace_id=eq.'+encodeURIComponent(workspace);
 const inbox='/rest/v1/lab_message_inbox?'+scoped+'&kind=eq.'+kind;
 return {
   async list(){
     const field=kind==='requests'?'action':'quoted_price';
     // JSON existence includes quote lines whose price is explicitly null.
     const filter=kind==='requests'?'output->lines->0->>action=not.is.null':'output->lines->0->>action=is.null';
     const [runs,pending]=await Promise.all([
       allRows('/rest/v1/lab_ai_cache?'+scoped+'&'+filter+'&select=key,output,provenance,created_at&order=created_at.desc,key.asc'),
       allRows(inbox+'&completed=eq.false&select=source,run_key,created_at&order=created_at.desc,fingerprint.asc')
     ]);
     return {runs:runs.filter(r=>r.output?.lines?.some(l=>Object.hasOwn(l,field))),pending};
   },
   async register(fingerprint,source,run_key){
     await request('/rest/v1/lab_message_inbox?on_conflict=workspace_id,fingerprint',{service:true,method:'POST',prefer:'resolution=ignore-duplicates,return=minimal',body:{workspace_id:workspace,fingerprint,kind,source,run_key}});
     const path=inbox+'&fingerprint=eq.'+fingerprint;
     const [stored]=await request(path+'&select=run_key,completed',{service:true});
     return {stored,path};
   },
   async claim(path){
     const until=new Date(Date.now()+90000).toISOString();
     const rows=await request(path+'&completed=eq.false&or=(claimed_until.is.null,claimed_until.lt.'+encodeURIComponent(new Date().toISOString())+')',{method:'PATCH',service:true,prefer:'return=representation',body:{claimed_until:until}});
     return rows.length?until:null;
   },
   async finish(path,until,complete){
     await request(path+'&claimed_until=eq.'+encodeURIComponent(until),{service:true,method:'PATCH',prefer:'return=minimal',body:{completed:complete,claimed_until:null}});
   }
 };
}

