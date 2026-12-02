import test from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import assessment from '../api/assessment.js';

test('The audit download streams the assigned workbook trace and ignores client workspace selection',async t=>{
 const csv='txn_id,normalized_qty\r\nT01,0.5\r\n';
 process.env.SUPABASE_URL='https://fixture.invalid';
 process.env.SUPABASE_PUBLISHABLE_KEY='fixture';
 process.env.SUPABASE_SERVICE_ROLE_KEY='fixture';
 t.mock.method(globalThis,'fetch',async url=>{
   assert.equal(new URL(url).searchParams.get('id'),'eq.public-workbook-audit-v2');
   return Response.json([{revision:0,data:{gzip_base64:gzipSync(csv).toString('base64')}}]);
 });
 const headers={};
 const res={setHeader(k,v){headers[k]=v;},status(s){this.code=s;return this;},end(body){this.body=body;},json(body){this.body=body;}};
 await assessment({method:'GET',headers:{},query:{download:'ledger',workspace:'other'}},res);
 assert.equal(res.code,200);
 assert.match(headers['Content-Disposition'],/attachment/);
 assert.equal(res.body.toString(),csv);
});
