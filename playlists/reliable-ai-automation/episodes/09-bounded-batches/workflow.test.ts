import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,rm,readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { retry,RequestFailure,processTicket,outboxCount,batch } from './workflow.ts';
import type { Classification,Ticket } from './classifier.ts';
const ticket:Ticket={id:'T1',subject:'Bug',body:'Reproducible bug'};
const result:Classification={category:'bug',urgency:'normal',summary:'Investigate the bug.',needsReview:false};
async function isolated(fn:(dir:string)=>Promise<void>){const dir=await mkdtemp(join(tmpdir(),'rtfm-flow-test-'));try{await fn(dir);}finally{await rm(dir,{recursive:true,force:true});}}
test('transient failure retries; permanent error and retry exhaustion stop',async()=>{
 let n=0;assert.equal(await retry(async()=>{if(++n===1)throw new RequestFailure(503);return 'ok';},()=>{}),'ok');assert.equal(n,2);
 n=0;await assert.rejects(retry(async()=>{n++;throw new RequestFailure(401);},()=>{}));assert.equal(n,1);
 n=0;await assert.rejects(retry(async()=>{n++;throw new RequestFailure(503);},()=>{}));assert.equal(n,3);
});
test('repeated ticket produces one local outbox action and rejects changed payload',async()=>isolated(async dir=>{
 let calls=0;const options={classify:async()=>{calls++;return result;},log:()=>{}};
 await processTicket(ticket,dir,options);await processTicket(ticket,dir,options);assert.equal(await outboxCount(dir),1);assert.equal(calls,1);
 await assert.rejects(processTicket({...ticket,body:'Different'},dir,options),/different content/);
}));
test('review pause creates no action; explicit approval resumes saved classification',async()=>isolated(async dir=>{
 let calls=0;const options={classify:async()=>{calls++;return {...result,needsReview:true};},log:()=>{}};
 assert.equal((await processTicket(ticket,dir,options)).stage,'awaiting_review');assert.equal(await outboxCount(dir),0);
 assert.equal((await processTicket(ticket,dir,{...options,approve:true})).stage,'complete');assert.equal(await outboxCount(dir),1);assert.equal(calls,1);
}));
test('stop after outbox write resumes without duplicate or another classification',async()=>isolated(async dir=>{
 let calls=0;const options={classify:async()=>{calls++;return result;},log:()=>{}};
 await assert.rejects(processTicket(ticket,dir,{...options,crashAfterDelivery:true}),/SIMULATED_CRASH/);
 assert.equal(JSON.parse(await readFile(join(dir,'T1.json'),'utf8')).stage,'classified');assert.equal(await outboxCount(dir),1);
 assert.equal((await processTicket(ticket,dir,options)).stage,'complete');assert.equal(await outboxCount(dir),1);assert.equal(calls,1);
}));
test('invalid classification cannot create an outbox action',async()=>isolated(async dir=>{
 await assert.rejects(processTicket(ticket,dir,{classify:async()=>({category:'wrong'} as unknown as Classification),log:()=>{}}),/Invalid classification/);assert.equal(await outboxCount(dir),0);
}));
test('bounded batch records per-item failures and completes remaining work',async()=>{
 const visited:number[]=[];const r=await batch([1,2,3,4],2,async n=>{await new Promise(r=>setTimeout(r,10));if(n===2)throw Error('injected');visited.push(n);});
 assert.equal(r.peak,2);assert.equal(r.outcomes.filter(x=>x.status==='failed').length,1);assert.deepEqual(visited.sort(),[1,3,4]);
});
