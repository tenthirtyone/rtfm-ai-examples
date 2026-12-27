import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {assess,evaluate,type Execution} from './evaluate.ts';
import {catalog,fixtures} from './catalog.ts';
const success:Execution={exitCode:0,signal:null,stderr:'',stdout:'# tests 2\n# pass 2\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0\n'};
test('nonzero exit, missing summary, empty suite and skipped assertions cannot pass',()=>{
  assert.equal(assess(success).status,'passed');
  for(const execution of [{...success,exitCode:1},{...success,signal:'SIGTERM'},{...success,stdout:'Looks good!'},{...success,stdout:success.stdout.replace('# tests 2','# tests 0').replace('# pass 2','# pass 0')},{...success,stdout:success.stdout.replace('# skipped 0','# skipped 1')},{...success,stdout:success.stdout+'# tests 2\n'}])assert.equal(assess(execution).status,'failed');
});
test('a failed case leaves evidence and does not suppress later cases',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'rtfm-evaluation-'));
  try{let calls=0;const report=await evaluate(fixtures.slice(0,2),dir,async()=>++calls===1?{...success,exitCode:1,stderr:'deliberate test failure'}:success);assert.equal(report.status,'failed');assert.equal(calls,2);const saved=JSON.parse(await readFile(join(dir,'report.json'),'utf8'));assert.equal(saved.results[0].execution.stderr,'deliberate test failure');assert.equal(saved.results[1].status,'passed');assert.ok(saved.finishedAt);}finally{await rm(dir,{recursive:true,force:true});}
});
test('empty selection and execution errors fail closed',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'rtfm-evaluation-'));
  try{assert.equal((await evaluate([],dir)).status,'failed');const r=await evaluate(fixtures.slice(0,1),dir,async()=>{throw Error('cannot start');});assert.equal(r.status,'failed');assert.match(r.results[0].execution.error!,/cannot start/);}finally{await rm(dir,{recursive:true,force:true});}
});
test('catalog separates real services from fixture evidence and rejects unknown profiles',()=>{assert.equal(catalog('all').length,7);assert.equal(catalog('services').length,3);assert.equal(catalog('fixtures').length,4);assert.throws(()=>catalog('live'));});
