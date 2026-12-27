import {readFile,mkdir,writeFile,rm} from 'node:fs/promises';
import {startService} from './service.ts';
import type {Fixtures} from './service.ts';
import {investigate} from './agent.ts';
import {scriptedModel,liveModel} from './model.ts';
import {scenarios,callsFor} from './scenarios.ts';
const config=JSON.parse(await readFile(new URL('./lesson.json',import.meta.url),'utf8'));
const args=process.argv.slice(2),mode=args.find(a=>a!=='--live')??config.defaultScenario,scenario=scenarios[mode];
if(!scenario)throw Error('Choose documented, triage, inspect, repair, verify, or complete');
const fixtures:Fixtures=JSON.parse(await readFile(new URL('./fixtures/support.json',import.meta.url),'utf8'));
const live=args.includes('--live');
console.log(live?'LIVE MODEL / fictional local support service':'OFFLINE / authored decisions; real local HTTP requests');
for(const ticketId of scenario.tickets){
 const ticket=fixtures.tickets.find(t=>t.id===ticketId)!;
 const service=await startService(fixtures),before=service.snapshot();
 try{
  const result=await investigate(fixtures,ticket,service.base,live?liveModel:scriptedModel(callsFor(mode,ticketId)),{allowRepair:scenario.repair});
  const output=new URL(`./data/${mode}/${ticketId}/`,import.meta.url);await mkdir(output,{recursive:true});
  await writeFile(new URL('report.json',output),JSON.stringify(result,null,2)+'\n');
  await writeFile(new URL('state.json',output),JSON.stringify({before,after:service.snapshot()},null,2)+'\n');
  await rm(new URL('draft.md',output),{force:true});
  if(result.record){
   const r=result.record;
   const draft=`# ${ticket.subject}\n\nStatus: ${r.disposition}\nOwner: ${r.owner}\n\n## Draft — not sent\n\n${r.draft}\n\n## Case record\n\nCustomer report: ${r.customerReport}\n\nDiagnosis (agent interpretation): ${r.diagnosis}\n\nPossible duplicates: ${r.possibleDuplicates.join(', ')||'none recorded'}\n\n${r.evidence.map(e=>`- [${e.id}](${e.url}): ${e.text}`).join('\n')}\n\nActions: ${r.actions.length}. Access checks: ${r.accessChecks.length}. Full receipts and observations are in report.json.\n`;
   await writeFile(new URL('draft.md',output),draft);console.log(draft);
  }else{process.exitCode=1;console.log(`No case saved: ${result.stop}`);}
  for(const step of result.trace)if(['inspect_account','repair_membership','check_access','inspect_service'].includes(step.name))console.log(step.name+' '+JSON.stringify(step.result));
  console.log(`Saved data/${mode}/${ticketId}/`);
 }finally{await service.close();}
}
