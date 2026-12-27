import {mkdir,readFile,writeFile,cp} from 'node:fs/promises';
import {join} from 'node:path';
import {workspace,cleanup,seedCorrect,testRun} from './harness.ts';
import {investigate} from './agent.ts';
import {scriptedModel,liveModel} from './model.ts';
import {callsFor} from './scenarios.ts';
import {summarizeChecks} from './handoff.ts';
const config=JSON.parse(await readFile(new URL('./lesson.json',import.meta.url),'utf8'));
const args=process.argv.slice(2),mode=args.find(a=>a!=='--live')??config.defaultScenario,dir=await workspace();
try{
 if(mode==='unreproduced')await seedCorrect(dir);
 const offline=!args.includes('--live');
 console.log(offline?'OFFLINE / authored tool decisions; actual local commands':'LIVE MODEL / actual local commands in a temporary fixture directory');
 const result=await investigate(dir,offline?scriptedModel(callsFor(mode)):liveModel,{allowRepair:!['inspect','reproduce','unreproduced'].includes(mode)});
 const output=new URL(`./data/${mode}/`,import.meta.url);await mkdir(output,{recursive:true});
 await writeFile(new URL('report.json',output),JSON.stringify(result,null,2)+'\n');
 await writeFile(new URL('candidate.patch',output),result.patch);
 await cp(dir,new URL('candidate/',output),{recursive:true});
 console.log(`STOP ${result.stop}\nREPRODUCED ${result.baselineReproduced}\nVERIFIED ${result.verified}\nPATCHES ${result.patches}`);
 console.log(result.ci.warning);
 for(const run of result.runs)console.log(`\n$ ${run.command.join(' ')}\n${run.stdout}${run.stderr}EXIT ${run.exit}`);
 console.log(result.patch);console.log(`HYPOTHESIS ${result.hypothesis}\nNEXT ${result.nextStep}`);
 if(mode==='verify'){
  const tampered=await workspace();
  try{
   const path=join(tampered,'targets.test.ts');await writeFile(path,(await readFile(path,'utf8')).replaceAll("test('","test.skip('"));
   const superficial=await testRun(tampered,1,'all');
   // Put the trusted assertions back, then run against the still-broken candidate.
   await cp(new URL('./fixtures/project/targets.test.ts',import.meta.url),path);
   const trusted=await testRun(tampered,2,'all');
   const comparison={label:'Authored bad candidate: skip every test',superficial,trusted};
   await writeFile(new URL('weakened-tests.json',output),JSON.stringify(comparison,null,2)+'\n');
   console.log(`WEAKENED TESTS exit=${superficial.exit}; TRUSTED ASSERTIONS exit=${trusted.exit}`);
  }finally{await cleanup(tampered);}
 }
 if(mode==='handoff'){
  if(!result.verified)throw Error('Cannot prepare a verified-repair handoff without verification');
  const body=`The parser regression leaves spaces in comma-separated targets. Trim entries and then remove empty entries.\n\n## Evidence\n\nFailure: ${result.ci.runId} (local fixture, not a real Actions run). The unrelated compatibility warning is unchanged.\n\n## Verification\n\nThe unchanged whitespace regression fails on the baseline and passes on the candidate. All three original tests pass. Only targets.ts changes. Exact patch follows.\n\n\`\`\`diff\n${result.patch}\`\`\`\n\nCommands: ${result.runs.map(run=>run.command.join(' ')+' (exit '+run.exit+')').join('; ')}.\n\n## Remote CI\n\nNot run yet. Local success does not establish remote CI success.\n`;
  await writeFile(new URL('pr-body.md',output),body);
  const fixture=[{name:'node-24-tests',bucket:'pass',state:'SUCCESS',link:'https://ci.example/runs/1'},{name:'deployment-config',bucket:'fail',state:'FAILURE',link:'https://ci.example/runs/2'}];
  console.log('SIMULATED REMOTE CHECKS '+JSON.stringify(summarizeChecks(fixture)));
  await writeFile(new URL('remote-checks-fixture.json',output),JSON.stringify({provenance:'Authored remote-check fixture, not a GitHub API response',...summarizeChecks(fixture)},null,2)+'\n');
 }
 console.log(`Saved data/${mode}/report.json and candidate.patch`);
 if(!offline&&result.stop!=='report-written')process.exitCode=1;
}finally{await cleanup(dir);}
