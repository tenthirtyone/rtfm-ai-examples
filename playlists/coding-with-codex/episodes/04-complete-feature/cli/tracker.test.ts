import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,rm,readFile,writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const main=fileURLToPath(new URL('./main.ts',import.meta.url));
async function isolated(fn:(file:string)=>Promise<void>){const dir=await mkdtemp(join(tmpdir(),'rtfm-cli-test-'));try{await fn(join(dir,'issues.json'));}finally{await rm(dir,{recursive:true,force:true});}}
function cli(file:string,...args:string[]){return spawnSync(process.execPath,[main,...args],{env:{...process.env,ISSUE_FILE:file},encoding:'utf8'});}
test('two separate add processes preserve both issues and stable distinct IDs',async()=>isolated(async file=>{
 assert.equal(cli(file,'add','First').status,0);const first=JSON.parse(await readFile(file,'utf8'))[0];
 assert.equal(cli(file,'add','Second').status,0);const saved=JSON.parse(await readFile(file,'utf8'));
 assert.equal(saved.length,2);assert.equal(saved[0].id,first.id);assert.notEqual(saved[0].id,saved[1].id);
 assert.equal(cli(file,'list').stdout.trim(),'[open] First\n[open] Second');
}));
test('filter preserves stored data and the unfiltered list',async()=>isolated(async file=>{
 await writeFile(file,JSON.stringify([{id:'1',title:'First',status:'open'},{id:'2',title:'Second',status:'closed'}]));
 const before=await readFile(file,'utf8');assert.equal(cli(file,'list','closed').stdout.trim(),'[closed] Second');
 assert.equal(cli(file,'list').stdout.trim(),'[open] First\n[closed] Second');assert.equal(await readFile(file,'utf8'),before);
 assert.equal(cli(file,'list','other').status,1);
}));
test('blank title is rejected without changing saved data',async()=>isolated(async file=>{
 assert.equal(cli(file,'add','Existing').status,0);const before=await readFile(file,'utf8');
 assert.equal(cli(file,'add','   ').status,1);assert.equal(await readFile(file,'utf8'),before);
}));
