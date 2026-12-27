import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {workspace,cleanup,seedCorrect,testRun,buggy,correct} from './harness.ts';
import {investigate} from './agent.ts';
import {scriptedModel} from './model.ts';
import {callsFor} from './scenarios.ts';
import {summarizeChecks} from './handoff.ts';
async function run(mode:string){const dir=await workspace();try{if(mode==='unreproduced')await seedCorrect(dir);return await investigate(dir,scriptedModel(callsFor(mode)));}finally{await cleanup(dir);}}
test('inspection does not pretend a hypothesis is a reproduction',async()=>{
 const report=await run('inspect');assert.equal(report.baselineReproduced,false);assert.equal(report.verified,false);assert.equal(report.runs.length,0);assert.equal(report.patches,0);
 assert.match(report.hypothesis,/candidate explanation/);
});
test('actual regression reproduces; mismatched local version remains unverified',async()=>{
 const fail=await run('reproduce'),pass=await run('unreproduced');
 assert.equal(fail.runs[0].exit,1);assert.equal(fail.baselineReproduced,true);
 assert.equal(pass.runs[0].exit,0);assert.equal(pass.baselineReproduced,false);assert.equal(pass.verified,false);assert.match(pass.hypothesis,/does not reproduce/);
});
test('repair passes trusted regression and suite, changes only implementation',async()=>{
 const report=await run('repair');assert.equal(report.verified,true);assert.equal(report.patches,1);
 assert.equal(report.runs[0].exit,1);assert.ok(report.runs.slice(1).every(r=>r.exit===0));
 assert.ok(report.runs.every(r=>r.tests===report.runs[0].tests));assert.match(report.patch,/map\(value => value.trim\(\)\).filter/);
 const verification=report.trace.find(t=>t.name==='verify_repair')!.result as {unrelatedUnchanged:boolean};assert.equal(verification.unrelatedUnchanged,true);
});
test('first plausible repair fails empty-entry case; second repair preserves failed attempt',async()=>{
 const report=await run('recover');assert.equal(report.patches,2);assert.equal(report.verified,true);
 const validations=report.trace.filter(t=>t.name==='verify_repair').map(t=>t.result as {verified:boolean;full:{exit:number;stdout:string}});
 assert.equal(validations[0].verified,false);assert.equal(validations[0].full.exit,1);assert.match(validations[0].full.stdout,/drops empty targets/);
 assert.equal(validations[1].verified,true);
});
test('skipping assertions produces a false green that trusted tests expose',async()=>{
 const dir=await workspace();try{
  const path=join(dir,'targets.test.ts'),original=await readFile(path,'utf8');await writeFile(path,original.replaceAll("test('","test.skip('"));
  assert.equal((await testRun(dir,1,'all')).exit,0);
  const reject=await investigate(dir,scriptedModel([['verify_repair',{}]]));
  assert.match(JSON.stringify(reject.trace),/Tests differ from the trusted baseline/);assert.equal(reject.verified,false);
  await writeFile(path,original);assert.equal((await testRun(dir,2,'all')).exit,1);
 }finally{await cleanup(dir);}
});
test('patches require reproduction; test edits and path traversal are rejected',async()=>{
 const dir=await workspace();try{
  const report=await investigate(dir,scriptedModel([['replace_text',{path:'targets.ts',before:buggy,after:correct}],['run_tests',{scope:'regression'}],['replace_text',{path:'targets.test.ts',before:'test(',after:'test.skip('}],['read_file',{path:'../../.env'}]]));
  assert.equal(report.patches,0);assert.match(JSON.stringify(report.trace),/Reproduce the baseline/);assert.match(JSON.stringify(report.trace),/Only a bounded targets.ts/);assert.match(JSON.stringify(report.trace),/Unknown fixture file/);
 }finally{await cleanup(dir);}
});
test('budget stops repeated repair attempts without reporting success',async()=>{
 const dir=await workspace();try{const report=await investigate(dir,scriptedModel(callsFor('recover')),{maxPatches:1});assert.equal(report.patches,1);assert.equal(report.verified,false);assert.match(JSON.stringify(report.trace),/Patch budget exhausted/);}finally{await cleanup(dir);}
});
test('remote checks preserve failure, pending, skipped and absent states',()=>{
 const make=(bucket:string)=>({name:'check',bucket,state:bucket,link:''});
 assert.equal(summarizeChecks([make('pass'),make('fail')]).state,'failed');
 assert.equal(summarizeChecks([make('pending')]).state,'pending');assert.equal(summarizeChecks([]).state,'unknown');assert.equal(summarizeChecks([make('unknown')]).state,'incomplete');assert.equal(summarizeChecks([make('pass')]).state,'passed');
});
test('exported repair patch applies cleanly to the original fixture',async()=>{
 const report=await run('repair'),dir=await workspace();
 try{
  const {spawnSync}=await import('node:child_process');
  const patch=join(dir,'repair.patch');await writeFile(patch,report.patch);
  const applied=spawnSync('git',['apply','--check',patch],{cwd:dir,encoding:'utf8'});
  assert.equal(applied.status,0,applied.stderr);
  assert.equal(spawnSync('git',['apply',patch],{cwd:dir}).status,0);
  assert.equal((await testRun(dir,1,'all')).exit,0);
 }finally{await cleanup(dir);}
});
test('PR helper passes explicit repository and body file, and reports actual failed-check shape',async()=>{
 const {mkdtemp,chmod}=await import('node:fs/promises');const {tmpdir}=await import('node:os');const {spawnSync}=await import('node:child_process');
 const dir=await mkdtemp(join(tmpdir(),'rtfm-fake-gh-'));
 try{
  const executable=join(dir,'gh');
  await writeFile(executable,`#!/usr/bin/env node\nconst fs=require('node:fs');fs.writeFileSync(process.env.GH_ARGS_FILE,JSON.stringify(process.argv.slice(2)));if(process.argv[3]==='create')console.log('https://github.example/pull/1');else console.log(JSON.stringify({url:'https://github.example/pull/1',headRefOid:'fixture-head',statusCheckRollup:[{name:'tests',status:'COMPLETED',conclusion:'SUCCESS'},{name:'integration',status:'COMPLETED',conclusion:'FAILURE',detailsUrl:'https://ci.example/failure'}]}));\n`);
  await chmod(executable,0o755);const body=join(dir,'body with spaces.md');await writeFile(body,'## Verification\nFixture checks only.\n');
  const env={...process.env,PATH:`${dir}:${process.env.PATH}`,GH_ARGS_FILE:join(dir,'args.json')};delete (env as NodeJS.ProcessEnv).NODE_TEST_CONTEXT;
  const script=new URL('./publish.ts',import.meta.url);
  const create=spawnSync(process.execPath,[script.pathname,'create','owner/demo','repair','main',body],{env,encoding:'utf8'});
  assert.equal(create.status,0,create.stderr);
  const args=JSON.parse(await readFile(env.GH_ARGS_FILE,'utf8'));
  assert.equal(args[args.indexOf('--repo')+1],'owner/demo');assert.equal(args[args.indexOf('--body-file')+1],body);
  const checks=spawnSync(process.execPath,[script.pathname,'checks','owner/demo','1'],{env,encoding:'utf8'});
  assert.equal(checks.status,0,checks.stderr);const result=JSON.parse(checks.stdout);assert.equal(result.head,'fixture-head');assert.equal(result.state,'failed');assert.equal(result.checks[1].link,'https://ci.example/failure');
 }finally{await cleanup(dir);}
});
