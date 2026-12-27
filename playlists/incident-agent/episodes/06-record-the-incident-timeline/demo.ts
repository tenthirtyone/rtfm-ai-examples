import {readFile,mkdir,writeFile,rm} from 'node:fs/promises';
import {createIncident} from './service.ts';
import {investigate} from './agent.ts';
import {scriptedModel,liveModel} from './model.ts';
import {scenarios,callsFor} from './scenarios.ts';
const config=JSON.parse(await readFile(new URL('./lesson.json',import.meta.url),'utf8'));
const args=process.argv.slice(2),mode=args.find(a=>a!=='--live')??config.defaultScenario,scenario=scenarios[mode];if(!scenario)throw Error('Unknown scenario');
const live=args.includes('--live');console.log(live?'LIVE MODEL / owned local demo services only':'OFFLINE / authored decisions; real local HTTP and worker processes');
for(const kind of scenario.cases){
 const service=await createIncident(kind),before=await service.state();
 try{
  const result=await investigate(service,live?liveModel:scriptedModel(callsFor(mode,kind)),{allowRecovery:scenario.recovery});
  const output=new URL(`./data/${mode}/${kind}/`,import.meta.url);await mkdir(output,{recursive:true});
  await writeFile(new URL('report.json',output),JSON.stringify({scenario:kind,before,...result},null,2)+'\n');
  await rm(new URL('incident.md',output),{force:true});
  if(result.report){
   const r=result.report,lines=[`# checkout-demo — ${kind}`,'',`Status: ${result.status}`,`Original window: ${result.alert.window.from} → ${result.alert.window.to}`,'',`Observed symptom: ${result.alert.symptom}`,'',`Diagnosis: ${result.diagnosis?.kind??'unresolved'}`,`Interpretation: ${result.diagnosis?.explanation??'No diagnosis recorded.'}`,'','## Conclusion','',r.conclusion,'',`Unresolved: ${r.unresolvedQuestions||'None recorded.'}`,`Proposed prevention/follow-up: ${r.followUp}`,`Evidence: ${r.evidenceIds.map(id=>`[${id}](#${id.toLowerCase()})`).join(', ')}`,'','## Recorded timeline',''];
   for(const event of result.events)lines.push(`### ${event.id}`,'',`${event.at} — ${event.tool}`,'','```json',JSON.stringify(event.result,null,2),'```','');
   await writeFile(new URL('incident.md',output),lines.join('\n'));
   console.log(`\n${kind}: ${result.status}\n${r.conclusion}\nUnresolved: ${r.unresolvedQuestions}\nFollow-up: ${r.followUp}`);
  }else{process.exitCode=1;console.log(`No report: ${result.stop}`);}
  for(const event of result.events)if(['compare_previous','execute_runbook','observe_recovery'].includes(event.tool))console.log(`${event.id} ${event.tool} ${JSON.stringify(event.result)}`);
  console.log(`Saved data/${mode}/${kind}/`);
 }finally{await service.close();}
}
