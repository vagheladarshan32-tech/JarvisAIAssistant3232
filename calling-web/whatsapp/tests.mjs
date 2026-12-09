/**
 * No-network test suite. Run: node calling-web/whatsapp/tests.mjs
 * Requires Node.js 20+; does not read tokens or touch real Google Sheets.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHmac, webcrypto} from 'node:crypto';
import vm from 'node:vm';
import webhook from './worker.mjs';

globalThis.crypto ||= webcrypto;
const source=readFileSync(new URL('./WA_BRIDGE.gs',import.meta.url),'utf8');
const sandbox={};
vm.runInNewContext(source+'\nthis.testParser=wa_parse_;',sandbox);
const parse=sandbox.testParser;
assert.equal(parse('ADD CUSTOMER\nName: RAVI BHAI\nMobile: 9876543210\nBike: GLAMOUR').type,'add');
assert.equal(parse('SELECT 9876543210').mobile,'9876543210');
assert.equal(parse('CALL DONE 9876543210: Called').status,'DONE');
assert.equal(parse('PENDING 9876543210').status,'PENDING');
assert.equal(parse('FOLLOWUP 9876543210 2026-12-10 11:30').date,'2026-12-10');
assert.equal(parse('RECOVERY 9876543210 2026-12-12').type,'recovery');
assert.equal(parse('Name: RAVI BHAI\nMobile: 9876543210\nBike: GLAMOUR').type,'add');
assert.equal(parse('UNKNOWN MESSAGE').type,'text');

const env={WA_VERIFY_TOKEN:'test-verify-token',WA_META_APP_SECRET:'test-app-secret',WA_FORWARD_SECRET:'test-secret-32-characters-minimum',WA_APPS_SCRIPT_URL:'https://example.invalid/exec'};
let res=await webhook.fetch(new Request('https://example.workers.dev/?hub.mode=subscribe&hub.verify_token=test-verify-token&hub.challenge=12345'),env);
assert.equal(res.status,200);assert.equal(await res.text(),'12345');
res=await webhook.fetch(new Request('https://example.workers.dev/?hub.mode=subscribe&hub.verify_token=WRONG&hub.challenge=12345'),env);
assert.equal(res.status,403);
const event=JSON.stringify({object:'whatsapp_business_account',entry:[{changes:[{field:'messages',value:{messages:[{id:'wamid.test1',from:'919876543210',type:'text',text:{body:'SELECT 9876543210'}}]}}]}]});
const oldFetch=globalThis.fetch;
let forwarded;
globalThis.fetch=async(_url,opts)=>{forwarded=JSON.parse(opts.body);return new Response(JSON.stringify({ok:true,saved:1}),{status:200,headers:{'content-type':'application/json'}})};
try{
  res=await webhook.fetch(new Request('https://example.workers.dev/',{method:'POST',body:event,headers:{'x-hub-signature-256':'sha256=00'}}),env);
  assert.equal(res.status,401);
  const sig=createHmac('sha256',env.WA_META_APP_SECRET).update(event).digest('hex');
  res=await webhook.fetch(new Request('https://example.workers.dev/',{method:'POST',body:event,headers:{'x-hub-signature-256':'sha256='+sig}}),env);
  assert.equal(res.status,200);
  assert.equal(forwarded.messages[0].sender,'919876543210');
  assert.equal(forwarded.messages[0].message.id,'wamid.test1');
  assert.equal(forwarded.secret,env.WA_FORWARD_SECRET);
}finally{globalThis.fetch=oldFetch}
console.log('PASS: 8 command checks, webhook GET challenge, wrong token, bad signature, signed forward.');
