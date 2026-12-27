import { readFile,mkdtemp,rm,mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classify,validate,type Ticket } from './classifier.ts';
import { route,retry,RequestFailure,processTicket,outboxCount,batch } from './workflow.ts';
const [episode,mode='after']=process.argv.slice(2);
const tickets=JSON.parse(await readFile(new URL('./fixtures/tickets.json',import.meta.url),'utf8')) as Ticket[];
const temp=await mkdtemp(join(tmpdir(),'rtfm-workflow-'));
try {
 if(episode==='01'){const t=tickets[mode==='billing'?1:0];console.log(`TICKET  ${t.id}: ${t.subject}\nTEXT  ${t.body}`);console.log('CLASSIFICATION\n'+JSON.stringify(await classify(t),null,2));}
 else if(episode==='02'){const t=tickets[mode==='billing'?1:0];const c=await classify(t);console.log(`TICKET  ${t.id}\nMODEL CATEGORY  ${c.category}\nAPPLICATION ROUTE  ${route(c)}\nEXTERNAL ACTIONS  0`);}
 else if(episode==='03'){
  if(mode==='invalid'){try{validate({category:'misc',urgency:'urgent',summary:'Guess',needsReview:false});throw Error('Unexpected acceptance');}catch(e){if((e as Error).message==='Unexpected acceptance')throw e;console.log('REJECTED  '+(e as Error).message+'\nOUTBOX ENTRIES  '+await outboxCount(temp));}}
  else{console.log('VALIDATED  '+JSON.stringify(validate(await classify(tickets[0]))));}
 }
 else if(episode==='04'){await processTicket(tickets[0],temp,{classify});if(mode==='journal')console.log('SAVED EVENTS\n'+await readFile(join(temp,'events.jsonl'),'utf8'));else {const state=JSON.parse(await readFile(join(temp,'T100.json'),'utf8'));console.log('STATE SUMMARY\n'+JSON.stringify({ticket:state.ticket.id,stage:state.stage,classification:state.classification},null,2));}}
 else if(episode==='05'){
  let attempts=0;try{const c=await retry(async()=>{attempts++;if(mode==='permanent'||attempts===1)throw new RequestFailure(mode==='permanent'?401:503);return classify(tickets[0]);},console.log);console.log('RECOVERED  '+c.category);}catch(e){console.log('STOPPED  '+(e as Error).message);}console.log('ATTEMPTS TOTAL  '+attempts+'\nFailure injection is local; no remote failure was induced.');
 }
 else if(episode==='06'){
  await processTicket(tickets[0],temp,{classify});if(mode==='repeat')await processTicket(tickets[0],temp,{classify});console.log('OUTBOX ENTRIES  '+await outboxCount(temp));
 }
 else if(episode==='07'){
  await processTicket(tickets[2],temp,{classify});console.log('BEFORE APPROVAL  '+await outboxCount(temp)+' outbox entries');if(mode==='approve'){await processTicket(tickets[2],temp,{classify,approve:true});console.log('AFTER APPROVAL  '+await outboxCount(temp)+' outbox entries');}
 }
 else if(episode==='08'){
  const dir=fileURLToPath(new URL('./data/resume-demo/',import.meta.url));
  if(mode==='crash'){await rm(dir,{recursive:true,force:true});await mkdir(dir,{recursive:true});try{await processTicket(tickets[0],dir,{classify,crashAfterDelivery:true});}catch(e){if((e as Error).message!=='SIMULATED_CRASH')throw e;console.log('PROCESS EXIT  70 (injected interruption)');process.exitCode=70;}}
  else{const state=await processTicket(tickets[0],dir,{classify});console.log(`FINAL STATE  ${state.stage}\nOUTBOX ENTRIES  ${await outboxCount(dir)}`);}
 }
 else if(episode==='09'){
  const limit=mode==='serial'?1:2;
  const report=await batch(tickets,limit,async ticket=>{await new Promise(r=>setTimeout(r,40));if(ticket.id==='T101')throw Error('Injected per-ticket failure');await processTicket(ticket,temp,{classify,log:()=>{}});});
  console.log(`CONCURRENCY LIMIT  ${limit}\nOBSERVED PEAK  ${report.peak}`);
  for(const row of report.outcomes){const id=tickets[row.index].id;let stage='failed';if(row.status==='complete')stage=JSON.parse(await readFile(join(temp,id+'.json'),'utf8')).stage;console.log(`${id}  ${stage}${row.error?' / '+row.error:''}`);}console.log('OUTBOX ENTRIES  '+await outboxCount(temp));console.log('Local fixture injects one failure and a 40ms processing delay.');
 }
 else throw Error('Choose episode 01–09; episode 10 runs tests.');
}finally{await rm(temp,{recursive:true,force:true});}
