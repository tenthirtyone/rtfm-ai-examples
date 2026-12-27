import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {investigate} from './agent.ts';
import {scriptedModel,offlineCalls,liveModel} from './model.ts';
const fixtures=JSON.parse(await readFile(new URL('./fixtures/sources.json',import.meta.url),'utf8'));
test('six feed entries become two attributed findings, retaining correction and uncertainty',async()=>{
 const report=await investigate(fixtures,scriptedModel(),{now:'2026-12-24T12:00:00Z'});
 assert.equal(fixtures.feed.length,6); assert.equal(report.findings.length,2);
 assert.match(report.findings[0].summary,/February 10, corrected from February 3/);
 assert.deepEqual(report.findings[0].sources,['https://news-a.example/lantern','https://lantern.example/announcements/export']);
 assert.equal(report.findings[1].status,'uncorroborated');assert.deepEqual(report.coverageGaps,[]);
 assert.equal(report.stop,'model-finished');
});
test('prior observation keeps its first-seen time and identifies unchanged content',async()=>{
 const first=await investigate(fixtures,scriptedModel(),{now:'2026-12-23T12:00:00Z'});
 const next=await investigate(fixtures,scriptedModel(),{prior:first.findings,now:'2026-12-24T12:00:00Z'});
 assert.ok(next.findings.every(f=>f.change==='unchanged'&&f.firstSeen==='2026-12-23T12:00:00Z'));
 const changed=structuredClone(offlineCalls);changed[4][1].summary='A revised attributed summary.';
 const update=await investigate(fixtures,scriptedModel(changed),{prior:first.findings});
 assert.equal(update.findings[0].change,'updated');
});
test('budget stops before further tools and records uncovered topics',async()=>{
 const report=await investigate(fixtures,scriptedModel(),{maxCalls:3});
 assert.equal(report.calls,3);assert.equal(report.stop,'call-budget');assert.equal(report.findings.length,0);
 assert.deepEqual(report.coverageGaps,['Lantern','Northstar']);
});
test('saving unfetched or falsely primary evidence fails without adding findings',async()=>{
 const unfetched=await investigate(fixtures,scriptedModel([offlineCalls[4]]));
 assert.equal(unfetched.findings.length,0);assert.ok('error' in (unfetched.trace[0].result as object));
 const claim={...offlineCalls[7][1],status:'primary-source'};
 const falsePrimary=await investigate(fixtures,scriptedModel([offlineCalls[6],['save_finding',claim]]));
 assert.equal(falsePrimary.findings.length,0);assert.match(JSON.stringify(falsePrimary.trace),/No primary source/);
});
test('tool outputs are returned with their call IDs; incomplete responses execute nothing',async()=>{
 let round=0;
 const report=await investigate(fixtures,async input=>{
  if(round++===0)return {status:'completed',output:[{type:'function_call',name:'inspect_prior',arguments:'{}',call_id:'abc'}]};
  assert.deepEqual(input.at(-1),{type:'function_call_output',call_id:'abc',output:'[]'});
  return {status:'incomplete',output:[{type:'function_call',name:'search_feed',arguments:'{"topic":"Lantern"}',call_id:'def'}]};
 });
 assert.equal(report.calls,1);assert.equal(report.stop,'incomplete-response');
});
test('live client sends tool context and handles HTTP errors using a fake transport',async()=>{
 const originalFetch=globalThis.fetch,oldKey=process.env.OPENAI_API_KEY;
 process.env.OPENAI_API_KEY='test-only';
 try{
  globalThis.fetch=async(url,init)=>{
   assert.equal(url,'https://api.openai.com/v1/responses');
   const body=JSON.parse(String(init?.body));assert.equal(body.parallel_tool_calls,false);assert.deepEqual(body.input,[{role:'user',content:'test'}]);
   return new Response(JSON.stringify({status:'completed',output:[]}),{status:200});
  };
  assert.equal((await liveModel([{role:'user',content:'test'}],[])).status,'completed');
  globalThis.fetch=async()=>new Response('',{status:429});
  await assert.rejects(()=>liveModel([],[]),/HTTP 429/);
 }finally{globalThis.fetch=originalFetch;if(oldKey===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=oldKey;}
});
