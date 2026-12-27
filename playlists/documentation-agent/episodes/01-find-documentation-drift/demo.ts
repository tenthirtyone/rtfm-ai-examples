import {readFile,mkdir,writeFile,cp,rm} from 'node:fs/promises';
import {workspace,cleanup} from './harness.ts';
import {investigate} from './agent.ts';
import {scriptedModel,liveModel} from './model.ts';
import {callsFor} from './scenarios.ts';
const config=JSON.parse(await readFile(new URL('./lesson.json',import.meta.url),'utf8'));
const args=process.argv.slice(2),mode=args.find(a=>a!=='--live')??config.defaultScenario;
if(!['inspect','reproduce','repair','references','setup','handoff'].includes(mode))throw Error('Unknown scenario');
const dir=await workspace(),live=args.includes('--live');
try{
 console.log(live?'LIVE MODEL / local fixture only':'OFFLINE / authored decisions; actual commands and checks');
 const result=await investigate(dir,live?liveModel:scriptedModel(callsFor(mode)),{allowEdits:!['inspect','reproduce'].includes(mode)});
 const output=new URL(`./data/${mode}/`,import.meta.url);await mkdir(output,{recursive:true});
 await writeFile(new URL('report.json',output),JSON.stringify(result,null,2)+'\n');
 await writeFile(new URL('documentation.patch',output),result.patch);
 await cp(dir,new URL('candidate/',output),{recursive:true});
 console.log(`STOP ${result.stop}\nLOCAL EXAMPLES AND REFERENCES VERIFIED ${result.verified}\nCODE UNCHANGED ${result.codeUnchanged}`);
 for(const run of result.runs)console.log(`\n${run.id} / setup=${run.setup}\n$ ${run.command}\n${run.stdout}${run.stderr}EXIT ${run.exit} / EXPECTED OUTPUT MATCH ${run.matchesExpected}`);
 console.log(result.patch);console.log(result.conclusion+'\nNEXT '+result.nextStep);
 await rm(new URL('pr-body.md',output),{force:true});
 if(mode==='handoff'){
  if(!result.verified)throw Error('Cannot prepare a verified handoff before all checks pass');
  const body=['Correct stale CLI documentation after the --state → --status rename and filterIssues move. Add the missing workspace configuration step. Application behavior is unchanged.','','## Source change','','See fixtures/change.json: authored drift scenario, not a real repository commit.','','## Executable evidence','',...result.runs.map(r=>`- ${r.command}; setup=${r.setup}; exit=${r.exit}; expected-output match=${r.matchesExpected}.`),'','## Verification','','All documented examples pass from fresh fixture workspaces using the documented setup. Local paths and exported symbols resolve. External availability remains unverified.','','## Documentation-only patch','','```diff',result.patch,'```',''].join('\n');
  await writeFile(new URL('pr-body.md',output),body);
 }
 console.log(`Saved data/${mode}/`);
 if(result.stop!=='report-written')process.exitCode=1;
}finally{await cleanup(dir);}
