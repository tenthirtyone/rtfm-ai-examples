import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {workspace,cleanup,install,snapshot,protectedFiles,command} from './harness.ts';
import {investigate} from './agent.ts';
import {scriptedModel} from './model.ts';
import {callsFor,apiMigration} from './scenarios.ts';
async function run(mode:string){const dir=await workspace();try{install(dir);return await investigate(dir,scriptedModel(callsFor(mode)),{allowChanges:['upgrade','compatibility','handoff'].includes(mode)});}finally{await cleanup(dir);}}
test('selection records direct usage and leaves transitive dependency unchanged',async()=>{
 const r=await run('select');assert.equal(r.selected,'2.0.0');assert.equal(r.initialGraph.dependencies['@rtfm-fixture/formatter'].version,'1.0.0');assert.equal(r.initialGraph.dependencies['@rtfm-fixture/formatter'].dependencies['@rtfm-fixture/labels'].version,'1.0.0');assert.equal(r.patch,'');assert.match(r.selectionReason,/transitive/);
});
test('migration plan ties applicable guide rules to real call sites and contract',async()=>{
 const r=await run('plan');const plan=r.plan as {rules:string[];sourceExcerpt:string;requirement:string;notes:string};assert.deepEqual(plan.rules,['API-1','NULL-1']);assert.match(plan.sourceExcerpt,/renderRows/);assert.match(plan.requirement,/null notes remain empty/);assert.match(plan.notes,/WEB-1 is irrelevant/);assert.equal(r.patch,'');
});
test('version-only bump fails TypeScript; API migration compiles with a changed lockfile',async()=>{
 const r=await run('upgrade');const builds=r.trace.filter(t=>t.name==='run_check'&&(t.arguments as {name:string}).name==='build').map(t=>t.result as {exit:number;stdout:string});
 assert.equal(builds[0].exit,0);assert.notEqual(builds[1].exit,0);assert.match(builds[1].stdout,/renderRows/);assert.equal(builds[2].exit,0);assert.equal(r.finalGraph.dependencies['@rtfm-fixture/formatter'].version,'2.0.0');assert.match(r.patch,/package-lock.json/);assert.equal(r.verified,false);
});
test('green build and smoke test do not hide null-field incompatibility',async()=>{
 const r=await run('compatibility');const checks=r.trace.filter(t=>t.name==='run_check'&&(t.arguments as {name:string}).name==='compatibility').map(t=>t.result as {exit:number;stdout:string});assert.deepEqual(checks.map(c=>c.exit),[0,1,0]);assert.match(checks[1].stdout,/NULL/);assert.match(r.patch,/nullValue/);
});
test('runtime-incompatible version is deferred without modifying the project',async()=>{
 const r=await run('defer');assert.equal(r.selected,null);assert.equal(r.patch,'');assert.match(JSON.stringify(r.deferred),/Node 26/);assert.match(r.nextStep,/runtime migration/);assert.equal(r.finalGraph.dependencies['@rtfm-fixture/formatter'].version,'1.0.0');
});
test('clean lockfile verification and rollback pass; unrelated dependencies and tests stay fixed',async()=>{
 const r=await run('handoff');assert.equal(r.verified,true);const v=r.verification as {labelsUnchanged:boolean;compilerUnchanged:boolean;testsUnchanged:boolean;rollback:{graph:{dependencies:Record<string,{version:string}>};checks:{exit:number}[]}};
 assert.ok(v.labelsUnchanged&&v.compilerUnchanged&&v.testsUnchanged);assert.equal(v.rollback.graph.dependencies['@rtfm-fixture/formatter'].version,'1.0.0');assert.ok(v.rollback.checks.every(c=>c.exit===0));
});
test('read-only scope rejects upgrades and migrations',async()=>{
 const dir=await workspace();try{install(dir);const before=await snapshot(dir);const calls=callsFor('select');calls.pop();calls.push(['upgrade',{}],...apiMigration);
 const r=await investigate(dir,scriptedModel(calls));assert.deepEqual(await snapshot(dir),before);assert.ok(r.trace.slice(-3).every(t=>JSON.stringify(t.result).includes('error')));
 }finally{await cleanup(dir);}
});
test('exported patch installs from its lockfile in a fresh fixture',async()=>{
 const r=await run('compatibility'),dir=await workspace();try{
  const before=await snapshot(dir,protectedFiles),file=join(dir,'upgrade.patch');await writeFile(file,r.patch);const applied=spawnSync('git',['apply',file],{cwd:dir,encoding:'utf8'});assert.equal(applied.status,0,applied.stderr);assert.deepEqual(await snapshot(dir,protectedFiles),before);install(dir);for(const check of ['build','smoke','compatibility'])assert.equal(command(dir,['run',check]).exit,0);
 }finally{await cleanup(dir);}
});
test('migration plan cannot cite rules from an unread version-2 guide',async()=>{
 const dir=await workspace();try{install(dir);const r=await investigate(dir,scriptedModel([['read_file',{path:'app.ts'}],['read_guide',{version:'3.0.0'}],['save_plan',{rules:['API-1'],notes:'Unsupported inference from an unrelated guide.'}]]));assert.equal(r.plan,null);assert.match(JSON.stringify(r.trace),/Read source and guide/);}finally{await cleanup(dir);}
});
test('PR helper uses the designated repository and reviewed body without publishing in tests',async()=>{
 const {chmod}=await import('node:fs/promises');const dir=await workspace();
 try{
  const cli=join(dir,'gh');await writeFile(cli,"#!/usr/bin/env node\nimport {writeFileSync} from 'node:fs';writeFileSync(process.env.ARGUMENT_FILE,JSON.stringify(process.argv.slice(2)));console.log('https://github.example/pull/1');\n");await chmod(cli,0o755);
  const body=join(dir,'review body.md');await writeFile(body,'## Verification\nFixture only.\n');
  const env={...process.env,PATH:`${dir}:${process.env.PATH}`,ARGUMENT_FILE:join(dir,'args.json')};delete (env as NodeJS.ProcessEnv).NODE_TEST_CONTEXT;
  const result=spawnSync(process.execPath,[new URL('./publish.ts',import.meta.url).pathname,'owner/demo','upgrade','main',body],{env,encoding:'utf8'});assert.equal(result.status,0,result.stderr);
  const args=JSON.parse(await readFile(env.ARGUMENT_FILE,'utf8'));assert.equal(args[args.indexOf('--repo')+1],'owner/demo');assert.equal(args[args.indexOf('--body-file')+1],body);
 }finally{await cleanup(dir);}
});
