import { connect } from './client.ts';
import { ask } from './host.ts';
import { getSetting } from './server.ts';
import { mkdtemp,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const [episode,mode='after']=process.argv.slice(2);
if(episode==='07')await ask(mode==='port'?'What is the local development port?':'Which environment is active, and what is its deployment command?');
else if(episode==='01'&&mode==='direct')console.log('LOCAL FUNCTION  '+JSON.stringify(await getSetting('dev_port')));
else {
 const stage=episode==='02'?(mode==='before'?1:2):Number(episode);
 const temp=await mkdtemp(join(tmpdir(),'rtfm-mcp-'));
 const {client,transport}=await connect(stage,episode==='04'&&mode==='error'||episode==='09'&&mode==='tool-error',temp);
 try {
  if(episode==='01') {console.log('CONNECTED  '+client.getServerVersion()?.name);const result=await client.callTool({name:'get_setting',arguments:{key:'dev_port'}});console.log('MCP RESULT  '+JSON.stringify(result.content));}
  else if(episode==='02') {const result=await client.listTools();for(const t of result.tools)console.log(`TOOL  ${t.name}\nDESCRIPTION  ${t.description}`);}
  else if(episode==='03') {
    const args=mode==='invalid'?{key:42}:{key:'dev_port'};console.log('ARGUMENTS  '+JSON.stringify(args));
    const r=await client.callTool({name:'get_setting',arguments:args});
    if(mode==='invalid'&&!r.isError)throw Error('Invalid arguments were accepted');
    console.log(`IS_ERROR  ${Boolean(r.isError)}\nRESULT  ${JSON.stringify(r.content)}`);
  }
  else if(episode==='04') {
    const result=await client.callTool({name:'get_setting',arguments:{key:mode==='missing'?'rollback_command':'dev_port'}});
    console.log(`IS_ERROR  ${Boolean(result.isError)}\nSTRUCTURED  ${JSON.stringify(result.structuredContent??null)}\nTEXT  ${JSON.stringify(result.content)}`);
  }
  else if(episode==='05') {
    if(mode==='list') {const r=await client.listResources();for(const x of r.resources)console.log(`RESOURCE  ${x.name}\nURI  ${x.uri}\nTYPE  ${x.mimeType}`);}
    else {const r=await client.readResource({uri:'lantern://handbook/deployment'});for(const c of r.contents)console.log(`URI  ${c.uri}\n${'text' in c?c.text:''}`);}
  }
  else if(episode==='06') {
    if(mode==='list') {for(const p of (await client.listPrompts()).prompts)console.log(`PROMPT  ${p.name}\nDESCRIPTION  ${p.description}`);}
    else {const p=await client.getPrompt({name:'project-summary',arguments:{audience:'new maintainers'}});console.log('USER-INVOKED TEMPLATE');for(const m of p.messages)console.log(`${m.role.toUpperCase()}  ${m.content.type==='text'?m.content.text:'Non-text content'}`);console.log('MODEL REQUESTS  0');}
  }
  else if(episode==='08') {
    const proposal={name:'deployment-note',text:'Check the active environment before deploying.'};
    console.log('PROPOSED TOOL  write_note\nARGUMENTS  '+JSON.stringify(proposal));
    if(mode!=='approve')console.log('APPROVAL  not supplied\nTOOL EXECUTED  false\nFILES WRITTEN  0');
    else {console.log('APPROVAL  explicit CLI selection');const r=await client.callTool({name:'write_note',arguments:proposal});if(r.isError)throw Error('Write failed');console.log('RESULT  '+JSON.stringify(r.structuredContent));console.log('FILE CONTENT  '+(await readFile(join(temp,'deployment-note.md'),'utf8')).trim());}
    console.log('Demo uses an isolated temporary notes directory.');
  }
  else if(episode==='09') {
    if(mode==='disconnect') {
      await transport.close();
      try {await client.callTool({name:'get_setting',arguments:{key:'dev_port'}});throw Error('Unexpected success');}
      catch(e) {if((e as Error).message==='Unexpected success')throw e;console.log('TRANSPORT CLOSED\nREQUEST FAILED  '+(e as Error).message);}
    } else {const r=await client.callTool({name:'get_setting',arguments:{key:'dev_port'}});console.log(`CONNECTED  true\nIS_ERROR  ${Boolean(r.isError)}\nRESULT  ${JSON.stringify(r.content)}`);}
  }
  else throw Error('Choose an episode from 01 to 09. Episode 10 runs contract tests.');
 } finally {await client.close();await rm(temp,{recursive:true,force:true});}
}
