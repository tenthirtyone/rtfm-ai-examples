import {mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {emptyState,investigate} from './agent.ts';
import {liveModel,scriptedModel} from './model.ts';
import {callsFor,fixtures,scenario} from './scenarios.ts';
const config=JSON.parse(await readFile(new URL('./lesson.json',import.meta.url),'utf8'));
const args=process.argv.slice(2),mode=args.find(a=>a!=='--live')??config.defaultScenario;
const days=await fixtures();
if(mode==='feed'){
 console.log(JSON.stringify(days[0].sources,null,2));
}else{
 const selected=scenario(days,mode),live=args.includes('--live');
 console.log(live?'LIVE MODEL / fictional sources only':'OFFLINE / authored decisions; no model requests');
 // Every named experiment starts fresh. All days within it share saved state.
 const directory=new URL(`./data/${mode}/`,import.meta.url);await mkdir(directory,{recursive:true});
 let state=emptyState();
 for(const [i,day] of selected.entries()){
  const result=await investigate(day,state,live?liveModel:scriptedModel(callsFor(day)));state=result.state;
  await writeFile(new URL('state.json',directory),JSON.stringify(state,null,2)+'\n');
  const prefix=`${i+1}-${day.date}`;
  await writeFile(new URL(`${prefix}-trace.json`,directory),JSON.stringify(result.trace,null,2)+'\n');
  await rm(new URL(`${prefix}-brief.md`,directory),{force:true});
  if(result.run.brief)await writeFile(new URL(`${prefix}-brief.md`,directory),result.run.brief);
  // Reload the file so the next run really consumes persisted state.
  state=JSON.parse(await readFile(new URL('state.json',directory),'utf8'));
  if(!result.run.brief)process.exitCode=1;
  console.log(`\nRUN ${i+1} / ${day.date} / ${result.run.stop} / ${result.calls} calls`);
  for(const o of result.run.observations)console.log(`${o.change.toUpperCase()} ${o.key}: ${o.value??o.alternatives.join(' versus ')} [${o.status}]`);
  console.log(result.run.brief??`No final brief. Coverage gaps: ${result.run.coverageGaps.join(', ')}`);
 }
 console.log(`Saved state, traces, and briefs under data/${mode}/`);
}
