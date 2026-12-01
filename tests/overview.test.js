import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import * as intelligence from '../public/intelligence.js';
const script=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8').replace(/^import .*?;\n/,'');
const item=(code,name,extra={})=>({code,name,unit:'box',book:10,held:0,reorder:2,usual:10,rate:100,vendor:'V',chemical:false,...extra});
const state={asOf:'2026-12-01',projects:['P'],items:[item('A','Potential material',{book:1}),item('B','Safety material',{held:5,expiry_estimate_qty:5}),item('C','Disputed material',{discrepancy:true}),item('D','Normal material')],vendors:{V:{name:'Test vendor',min:1000,days:3}},requests:[{id:'REQ-POTENTIAL',code:'A',project:'P',qty:6,date:'2026-12-02',status:'Review'},{id:'REQ-NORMAL',code:'D',project:'P',qty:1,date:'2026-12-02',status:'Pending'}],orders:[{id:'PO-OVERDUE',code:'A',vendor:'V',qty:4,remaining:4,rate:100,date:'2026-11-30',status:'Ordered'},{id:'PO-FUTURE',code:'D',vendor:'V',qty:4,remaining:4,rate:100,date:'2026-12-03',status:'Ordered'}],quote_lines:[],quotes:[],log:[]};
const recs=[{code:'A',vendor:'V',qty:3,rate:100,pack_check:true},{code:'D',vendor:'V',qty:0,rate:100}];
function harness(role='manager',data=state,recommendations=recs){const nodes=new Map(),events={},el=()=>({innerHTML:'',textContent:'',addEventListener(){}}),document={querySelector:k=>{if(!nodes.has(k))nodes.set(k,el());return nodes.get(k)},addEventListener(k,v){events[k]=v}};const c=vm.createContext({document,...intelligence,fixture:{data:structuredClone(data),actor:{id:role,name:'QA',role},revision:0,recommendations}});vm.runInContext(script,c);vm.runInContext('w=fixture;render()',c);const html=()=>nodes.get('#app').innerHTML;const click=async(action,id='')=>events.click({target:{closest:k=>k==='[data-action]'?{dataset:{action,id}}:null}});const savedWorkspace = async next => {
  c.nextFixture = {...c.fixture,data:structuredClone(next),revision:c.fixture.revision+1};
  c.setTimeout = () => 0;
  c.clearTimeout = () => {};
  await vm.runInContext("api=async()=>nextFixture;change({type:'receive'})",c);
};
const extractBatch = async lines => {
  c.batch = {key:'test-run',output:{lines},prompt:'Test prompt'};
  c.setTimeout = () => 0;
  c.clearTimeout = () => {};
  await vm.runInContext("api=async()=>batch;runExtract({assessment:true})",c);
};
return {html,click,savedWorkspace,extractBatch};}
const metricCount=h=>(h.match(/class="metric" data-action="(?:overview_scope|nav)"/g)||[]).length;
test('Overview restores exactly six metrics, safety remains critical with zero confirmed shortages',()=>{const h=harness().html();assert.equal(metricCount(h),6);assert.match(h,/Projects at material risk<\/span><strong>0<\/strong>/);assert.match(h,/1 potential shortages/);for(const title of ["Projects at material risk","Proposed purchase exposure","Eligible inventory estimate","Estimated expiry exposure","Overdue POs","Requests awaiting action"]){assert.equal(h.split(title).length-1,1,title+" appears once");}assert.match(h,/Check held or expired stock/);assert.match(h,/pill danger">Critical/);assert.match(h,/1 vendor minimum exceptions/);assert.doesNotMatch(h,/Proposed spend by vendor|Inventory health|Inbound supply deadlines|Material request deadlines|sort-header/);});
test('Material and active scopes filter records and clear correctly',async()=>{const t=harness();await t.click('overview_scope','material');assert.match(t.html(),/REQ-POTENTIAL/);assert.doesNotMatch(t.html(),/REQ-NORMAL/);await t.click('clear_scope');assert.match(t.html(),/REQ-NORMAL/);await t.click('nav','Today');await t.click('overview_scope','active');assert.match(t.html(),/REQ-NORMAL/);assert.match(t.html(),/REQ-POTENTIAL/);});
test('Overdue scope opens correct procurement tab, then tab switching clears it',async()=>{const t=harness();await t.click('overview_scope','overdue');assert.match(t.html(),/Outstanding supplier commitments/);assert.match(t.html(),/PO-OVERDUE/);assert.doesNotMatch(t.html(),/PO-FUTURE/);assert.match(t.html(),/Inbound supply deadlines/);await t.click('proc_tab','Open purchase orders');assert.match(t.html(),/PO-FUTURE/);assert.doesNotMatch(t.html(),/scope-banner/);});
test('Procurement relocation retains recommendation lines, vendor exceptions and largest line',async()=>{const t=harness();await t.click('overview_scope','commercial');assert.match(t.html(),/Proposed spend by vendor/);assert.match(t.html(),/Minimum order exception/);assert.match(t.html(),/Largest proposed line/);assert.doesNotMatch(t.html(),/PO-FUTURE/);await t.click('clear_scope');assert.match(t.html(),/PO-FUTURE/);});
test('Inventory and safety filters preserve detailed records and normal views',async()=>{const t=harness();await t.click('overview_scope','disputed');assert.match(t.html(),/Disputed material/);assert.doesNotMatch(t.html(),/Normal material/);await t.click('clear_scope');assert.match(t.html(),/Normal material/);assert.match(t.html(),/Inventory health/);assert.match(t.html(),/Eligible inventory estimate/);await t.click('overview_scope','safety');assert.match(t.html(),/Safety material/);assert.doesNotMatch(t.html(),/Normal material/);assert.match(t.html(),/Estimated expired value/);await t.click('nav','Project Readiness');assert.match(t.html(),/Material request deadlines/);assert.doesNotMatch(t.html(),/scope-banner/);});
test('Reviewer has same read-only overview; no exceptions does not imply verified safety',()=>{assert.equal(metricCount(harness('reviewer').html()),6);const clean={...state,items:[item('D','Normal material')],requests:[],orders:[]};const h=harness('manager',clean,[]).html();assert.match(h,/Continue routine verification/);assert.equal(metricCount(h),6);});

test('Recorded below-reorder filter is distinct from usable-stock warnings and can be cleared',async()=>{const t=harness();await t.click('nav','Stock');assert.match(t.html(),/Below reorder level \(book stock\)/);await t.click('overview_scope','below_book');assert.match(t.html(),/Recorded stock below reorder level/);assert.match(t.html(),/Potential material/);assert.doesNotMatch(t.html(),/Normal material/);assert.doesNotMatch(t.html(),/>Disputed material</);assert.doesNotMatch(t.html(),/>Safety material</);await t.click('clear_scope');assert.match(t.html(),/Normal material/);});

test('Role queues open the matching requests and preserve the clear filter action', async () => {
  const manager = harness();
  assert.match(manager.html(), /Review for approval \(1\)/);
  await manager.click('overview_scope', 'approve');
  assert.match(manager.html(), /REQ-NORMAL/);
  assert.doesNotMatch(manager.html(), /REQ-POTENTIAL/);
  const stores = harness('stores');
  await stores.click('overview_scope', 'clarify');
  assert.match(stores.html(), /REQ-POTENTIAL/);
  assert.doesNotMatch(stores.html(), /REQ-NORMAL/);
  await stores.click('clear_scope');
  assert.match(stores.html(), /REQ-NORMAL/);
});


test('Business analysis links summary measures to the contributing records', async () => {
  const t = harness();
  assert.match(t.html(), /Which supplier deliveries need a follow-up/);
  await t.click('insight', 'spending');
  assert.match(t.html(), /Test vendor accounts for 100%/);
  await t.click('insight', 'deliveries');
  assert.match(t.html(), /1 of 2 outstanding order lines/);
  assert.match(t.html(), /PO-OVERDUE/);
  assert.doesNotMatch(t.html(), /PO-FUTURE/);
  await t.click('insight', 'projects');
  assert.match(t.html(), /1 of 2 active request lines/);
  assert.match(t.html(), /REQ-POTENTIAL/);
  await t.click('overview_scope', 'material');
  assert.doesNotMatch(t.html(), /REQ-NORMAL/);
});

test('Saving a receipt recalculates priority and reports the change in late lines', async () => {
  const t = harness();
  assert.match(t.html(), /Which supplier deliveries need a follow-up/);
  const received = structuredClone(state);
  received.orders[0].remaining = 0;
  await t.savedWorkspace(received);
  assert.match(t.html(), /Late order lines 1 → 0/);
  assert.match(t.html(), /Which requests need a decision/);
  await t.click('insight','spending');
  await t.click('insight_auto');
  assert.match(t.html(), /Which requests need a decision/);
});

test('A confirmed project shortage outranks late orders and opens the matching AI input', async () => {
  const data = structuredClone(state);
  data.requests[0].status = 'Pending';
  const t = harness('manager',data);
  assert.match(t.html(), /Which requests need a decision/);
  await t.click('insight_ai','requests');
  assert.match(t.html(), /<option value="requests" selected>/);
  await t.click('nav','Today');
  await t.click('insight','spending');
  await t.click('insight_ai','quotes');
  assert.match(t.html(), /<option value="quotes" selected>/);
});

test('Metrics precede decisions and supporting analysis in reading order', () => {
  const html = harness().html();
  assert.ok(html.indexOf('Business measures') < html.indexOf('Needs attention first'));
  assert.ok(html.indexOf('Needs attention first') < html.indexOf('aria-label="Business analysis"'));
  assert.match(html, /more decision groups/);
  assert.match(html, /class="panel priority-decisions"[\s\S]*?class="topic-boxes"[\s\S]*?<\/section><\/section>/);
  assert.equal((html.match(/class="topic-box"/g)||[]).length,3);
});

test('Desktop and mobile navigation offer the same destinations for each role', async () => {
  for (const role of ['manager','reviewer','scientist','stores','purchasing']) {
    const t = harness(role);
    const nav = t.html().match(/<nav aria-label="Main navigation">([\s\S]+?)<\/nav>/)[1];
    const routes = [...nav.matchAll(/data-id="([^"]+)"/g)].map(match=>match[1]);
    const mobile = t.html().match(/id="mobilePage"[^>]*>([\s\S]+?)<\/select>/)[1];
    assert.deepEqual([...mobile.matchAll(/value="([^"]+)"/g)].map(match=>match[1]),routes);
    for (const route of routes) {
      await t.click('nav',route);
      assert.match(t.html(), /<section id="content">[\s\S]*?<h1>/);
    }
  }
});

test('Request review prioritizes missing information and keeps the original wording escaped', async () => {
  const t=harness('stores');
  await t.click('nav','AI extraction');
  const clear={source_id:'TEST-A',item_code:'A',quantity:1,stock_unit:'box',project:'P',needed_by:'2026-12-10',action:'request',review:[],original:'<sample>'};
  await t.extractBatch([clear,{...clear,source_id:'TEST-B',quantity:null}]);
  assert.match(t.html(),/Extracted lines: 2 · Sources: 2 · Needs checking: 1/);
  assert.match(t.html(),/Send batch to request review/);
  assert.match(t.html(),/Confirm the quantity/);
  assert.match(t.html(),/&lt;sample&gt;/);
  await t.click('entry_filter','flagged');
  assert.doesNotMatch(t.html(),/TEST-A/);
  assert.match(t.html(),/TEST-B/);
});

test('Quote review shows price basis and reserves saving for Purchasing', async () => {
  const line={source_id:'Q-demo',item_code:'A',vendor_code:'V',quoted_price:118,price_basis:'stock_unit',stock_unit:'box',ex_gst:100,inc_gst:118,review:[],original:'Example'};
  for(const role of ['purchasing','reviewer']){
    const t=harness(role);
    if(role==='reviewer')await t.click('insight_ai','quotes');
    else await t.click('nav','AI extraction');
    await t.extractBatch([line]);
    assert.match(t.html(),/₹100 \/ box ex-GST/);
    assert.match(t.html(),/₹118 \/ box/);
    assert.equal(t.html().includes('data-action="save_quotes"'),role==='purchasing');
  }
});

test('Budget chart renders vendor shares from recommendations and omits an empty budget', async () => {
  const t=harness();
  await t.click('insight','spending');
  assert.match(t.html(),/Share of proposed purchases/);
  assert.match(t.html(),/<strong>100%<\/strong>/);
  const empty=harness('manager',state,[]);
  await empty.click('insight','spending');
  assert.doesNotMatch(empty.html(),/class="budget-ring"/);
});

test('AI entry renders an automatic inbox without a manual assessment run button',async()=>{
 const t=harness('stores');
 await t.click('nav','AI extraction');
 assert.match(t.html(),/id="savedInbox"/);
 assert.doesNotMatch(t.html(),/data-action="extract_assessment"/);
});
