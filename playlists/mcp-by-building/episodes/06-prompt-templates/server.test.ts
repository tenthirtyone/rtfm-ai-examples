import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { connect } from './client.ts';
async function session(run: (client:Awaited<ReturnType<typeof connect>>['client'],dir:string)=>Promise<void>,fault=false) {
 const dir=await mkdtemp(join(tmpdir(),'rtfm-mcp-test-'));const {client}=await connect(10,fault,dir);
 try{await run(client,dir);}finally{await client.close();await rm(dir,{recursive:true,force:true});}
}
test('discovery and structured lookup work over a real stdio connection',async()=>session(async client=>{
 const names=(await client.listTools()).tools.map(t=>t.name);assert.deepEqual(names,['get_setting','get_environment','write_note']);
 const result=await client.callTool({name:'get_setting',arguments:{key:'dev_port'}});assert.deepEqual(result.structuredContent,{found:true,value:'5178'});
}));
test('invalid inputs and injected tool failures differ from a missing value',async()=>{
 await session(async client=>{
  const invalid=await client.callTool({name:'get_setting',arguments:{key:42}});assert.equal(invalid.isError,true);
  const missing=await client.callTool({name:'get_setting',arguments:{key:'rollback_command'}});assert.equal(Boolean(missing.isError),false);assert.deepEqual(missing.structuredContent,{found:false,value:null});
 });
 await session(async client=>{const result=await client.callTool({name:'get_setting',arguments:{key:'dev_port'}});assert.equal(result.isError,true);},true);
});
test('resources and prompt templates are accessible without a model',async()=>session(async client=>{
 const r=await client.readResource({uri:'lantern://handbook/deployment'});assert.ok('text' in r.contents[0]);assert.match(r.contents[0].text,/does not execute/);
 const p=await client.getPrompt({name:'project-summary',arguments:{audience:'new maintainers'}});assert.equal(p.messages[0].role,'user');assert.match(JSON.stringify(p.messages),/new maintainers/);
}));
test('note tool rejects traversal, writes the requested file, and refuses overwrite',async()=>session(async(client,dir)=>{
 const bad=await client.callTool({name:'write_note',arguments:{name:'../outside',text:'bad'}});assert.equal(bad.isError,true);assert.deepEqual(await readdir(dir),[]);
 const result=await client.callTool({name:'write_note',arguments:{name:'approved-note',text:'Read the guide.'}});assert.equal(Boolean(result.isError),false);assert.equal(await readFile(join(dir,'approved-note.md'),'utf8'),'Read the guide.\n');
 const again=await client.callTool({name:'write_note',arguments:{name:'approved-note',text:'Replace'}});assert.equal(again.isError,true);assert.equal(await readFile(join(dir,'approved-note.md'),'utf8'),'Read the guide.\n');
}));
