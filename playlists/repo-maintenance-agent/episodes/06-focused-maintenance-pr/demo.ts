import {readFile,mkdir,writeFile,rm} from 'node:fs/promises';
import {workspace,cleanup,install,copyProject} from './harness.ts';
import {investigate} from './agent.ts';
import {liveModel,scriptedModel} from './model.ts';
import {callsFor} from './scenarios.ts';
const config=JSON.parse(await readFile(new URL('./lesson.json',import.meta.url),'utf8'));
const args=process.argv.slice(2),mode=args.find(a=>a!=='--live')??config.defaultScenario;
if(!['select','plan','upgrade','compatibility','defer','handoff'].includes(mode))throw Error('Unknown scenario');
const dir=await workspace();
try{
 const setup=install(dir),live=args.includes('--live');console.log(live?'LIVE MODEL / local package fixtures':'SCRIPTED MODEL / actual npm and compiler commands; npm may download pinned dependencies');
 const result=await investigate(dir,live?liveModel:scriptedModel(callsFor(mode)),{allowChanges:['upgrade','compatibility','handoff'].includes(mode)});
 const output=new URL(`./data/${mode}/`,import.meta.url);await mkdir(output,{recursive:true});
 await writeFile(new URL('report.json',output),JSON.stringify({setup,...result},null,2)+'\n');
 await writeFile(new URL('upgrade.patch',output),result.patch);await copyProject(dir,new URL('candidate/',output));
 console.log(`STOP ${result.stop}\nSELECTED ${result.selected??'none'}\nCLEAN VERIFICATION ${result.verified}`);
 for(const step of result.trace)if(['inspect_dependencies','inspect_candidate','save_plan','select_upgrade'].includes(step.name))console.log(step.name+' '+JSON.stringify(step.result));
 for(const run of result.runs as {command:string[];exit:number|null;stdout:string;stderr:string}[])console.log(`\n$ ${run.command.join(' ')}\n${run.stdout}${run.stderr}EXIT ${run.exit}`);
 console.log(result.conclusion+'\nNEXT '+result.nextStep);
 await rm(new URL('pr-body.md',output),{force:true});
 if(mode==='handoff'){
  if(!result.verified)throw Error('No verified lockfile handoff is available');
  const body=['Upgrade the fictional formatter from 1.0.0 to 2.0.0 while preserving empty fields required by the report importer.','','## Migration','','Replace renderRows with createFormatter().format and explicitly configure nullValue. Package source and migration guidance are supplied fixture artifacts, not claims about a real vendor release.','','## Verification','','The version-only build fails on the removed export. The API-only migration builds but fails the null-note compatibility case. The complete migration passes build, smoke and compatibility checks after a clean npm ci. The transitive labels package and TypeScript version are unchanged.','','## Rollback','','Restore app.ts, package.json and package-lock.json together from the original base revision, then run npm ci and all three checks. This exact original-version combination was also verified in a separate clean fixture workspace.','','## Focused patch','','```diff',result.patch,'```',''].join('\n');
  await writeFile(new URL('pr-body.md',output),body);
 }
 console.log(`Saved data/${mode}/`);if(result.stop!=='report-written')process.exitCode=1;
}finally{await cleanup(dir);}
