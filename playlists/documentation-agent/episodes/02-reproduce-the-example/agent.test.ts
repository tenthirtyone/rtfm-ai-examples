import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {workspace,cleanup,audit,links,examples,runExample,snapshot,codePaths,docPaths} from './harness.ts';
import {investigate} from './agent.ts';
import {scriptedModel} from './model.ts';
import {callsFor,optionEdits} from './scenarios.ts';
import type {Call} from './model.ts';
async function run(mode:string){const dir=await workspace();try{return await investigate(dir,scriptedModel(callsFor(mode)),{allowEdits:!['inspect','reproduce'].includes(mode)});}finally{await cleanup(dir);}}
test('drift maps the obsolete claim to real source and leaves valid neighbor unflagged',async()=>{
 const dir=await workspace();try{const mismatches=await audit(dir);assert.equal(mismatches.length,1);assert.equal(mismatches[0].claim,'node tools/list.ts --state open');assert.equal(mismatches[0].implementation,'tools/list.ts');assert.match(mismatches[0].evidence,/--status/);assert.ok(mismatches[0].line>0&&mismatches[0].implementationLine>0);}finally{await cleanup(dir);}
});
test('reproduction distinguishes obsolete option, working neighbor, and absent setup',async()=>{
 const result=await run('reproduce');assert.deepEqual(result.runs.map(r=>r.exit),[2,0,3]);assert.match(result.runs[0].stderr,/Unknown option/);assert.match(result.runs[2].stderr,/Missing workspace.json/);assert.equal(result.runs[1].matchesExpected,true);assert.equal(result.verified,false);
});
test('focused correction matches output without changing valid examples or application code',async()=>{
 const result=await run('repair');assert.deepEqual(result.runs.map(r=>r.exit),[2,0,0]);assert.equal(result.runs[1].matchesExpected,true);assert.equal(result.codeUnchanged,true);assert.match(result.patch,/print only open issues/);assert.doesNotMatch(result.patch,/^[+-](?![+-]).*closed`/m);assert.equal(result.verified,false);
});
test('local files and exported symbols resolve while external availability stays unknown',async()=>{
 const result=await run('references');const checks=result.trace.filter(t=>t.name==='check_references').map(t=>t.result as Awaited<ReturnType<typeof links>>);
 assert.equal(checks[0].filter(l=>l.ok===false).length,2);assert.ok(checks[1].filter(l=>l.kind!=='external').every(l=>l.ok));assert.equal(checks[1].find(l=>l.kind==='external')!.ok,null);assert.ok(checks[1].some(l=>l.target==='../src/filter.ts#L2'));
});
test('developer config masks a missing instruction that fresh documented setup exposes',async()=>{
 const result=await run('setup');assert.deepEqual(result.runs.map(r=>r.exit),[0,3,0]);assert.deepEqual(result.runs.map(r=>r.setupExecuted),[true,false,true]);assert.equal(result.runs[2].matchesExpected,true);
});
test('whole-guide verification reproduces all expected outputs with unchanged code',async()=>{
 const result=await run('handoff');assert.equal(result.verified,true);assert.equal(result.codeUnchanged,true);assert.equal(result.verification!.examples.length,3);assert.ok(result.verification!.examples.every(r=>r.setup==='documented'&&r.matchesExpected));assert.ok(result.runs.some(r=>r.exit===2)&&result.runs.some(r=>r.exit===3));assert.match(result.patch,/diff --git a\/docs\/setup.md b\/docs\/setup.md/);
});
test('edits cannot remove examples, change expected results, or alter code',async()=>{
 const dir=await workspace();try{
  const before=await snapshot(dir,[...codePaths,...docPaths]);
  const calls:Call[]=[['replace_documentation',{path:'docs/usage.md',before:'[{"id":"1","status":"open"}]',after:'[]'}],['replace_documentation',{path:'docs/usage.md',before:'<!-- example: open -->',after:'<!-- removed -->'}],['replace_documentation',{path:'tools/list.ts',before:'--status',after:'--state'}]];
  const result=await investigate(dir,scriptedModel(calls),{allowEdits:true});assert.deepEqual(await snapshot(dir,[...codePaths,...docPaths]),before);assert.ok(result.trace.every(t=>typeof t.result==='object'&&t.result!==null&&'error' in t.result));
 }finally{await cleanup(dir);}
});
test('edits after verification invalidate a previously passing result',async()=>{
 const dir=await workspace();try{
  const calls=callsFor('handoff');calls.pop();calls.push(['replace_documentation',{path:'docs/usage.md',before:'node tools/list.ts --status open',after:'node tools/list.ts --state open'}]);
  const result=await investigate(dir,scriptedModel(calls),{allowEdits:true});assert.equal(result.verified,false);assert.equal(result.verification,null);
 }finally{await cleanup(dir);}
});
test('runner ignores developer workspace state and refuses arbitrary shell snippets',async()=>{
 const dir=await workspace();try{
  await writeFile(join(dir,'workspace.json'),'{"issueFile":"issues.json"}');assert.equal((await runExample(dir,'closed','none')).exit,3);
  const path=join(dir,'docs/usage.md');await writeFile(path,(await readFile(path,'utf8')).replace('node tools/list.ts --state open','node tools/list.ts --status open; touch unexpected'));
  await assert.rejects(()=>runExample(dir,'open','developer'),/Only the documented fixture CLI/);
 }finally{await cleanup(dir);}
});
test('exported docs-only patch applies to a clean fixture and leaves source intact',async()=>{
 const result=await run('handoff'),dir=await workspace();try{
  const original=await snapshot(dir,codePaths);const file=join(dir,'docs.patch');await writeFile(file,result.patch);
  const applied=spawnSync('git',['apply',file],{cwd:dir,encoding:'utf8'});assert.equal(applied.status,0,applied.stderr);assert.deepEqual(await snapshot(dir,codePaths),original);
  for(const example of await examples(dir))assert.equal((await runExample(dir,example.id,'documented')).matchesExpected,true);
 }finally{await cleanup(dir);}
});
test('read-only mode and exhausted budget cannot claim a verified correction',async()=>{
 const dir=await workspace();try{
  const readonly=await investigate(dir,scriptedModel(optionEdits));assert.equal(readonly.patch,'');assert.equal(readonly.verified,false);assert.match(JSON.stringify(readonly.trace),/read-only/);
  const limited=await investigate(dir,scriptedModel(callsFor('handoff')),{allowEdits:true,maxCalls:2});assert.equal(limited.stop,'call-budget');assert.equal(limited.verified,false);
 }finally{await cleanup(dir);}
});
test('PR helper preserves explicit repository and spaced body path using a fake CLI',async()=>{
 const {chmod}=await import('node:fs/promises');const dir=await workspace();
 try{
  const file=join(dir,'gh');await writeFile(file,"#!/usr/bin/env node\nrequire('node:fs').writeFileSync(process.env.ARGUMENT_FILE,JSON.stringify(process.argv.slice(2)));console.log('https://github.example/pull/1');\n");await chmod(file,0o755);
  const body=join(dir,'review body.md');await writeFile(body,'## Verification\nFixture only.\n');
  const env={...process.env,PATH:`${dir}:${process.env.PATH}`,ARGUMENT_FILE:join(dir,'args.json')};delete (env as NodeJS.ProcessEnv).NODE_TEST_CONTEXT;
  const result=spawnSync(process.execPath,[new URL('./publish.ts',import.meta.url).pathname,'owner/demo','docs-fix','main',body],{env,encoding:'utf8'});assert.equal(result.status,0,result.stderr);
  const args=JSON.parse(await readFile(env.ARGUMENT_FILE,'utf8'));assert.equal(args[args.indexOf('--repo')+1],'owner/demo');assert.equal(args[args.indexOf('--body-file')+1],body);assert.equal(args[args.indexOf('--head')+1],'docs-fix');
 }finally{await cleanup(dir);}
});
