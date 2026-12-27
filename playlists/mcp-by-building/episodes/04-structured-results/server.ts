import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
export type Options = { stage?: number; dataDir: string; fault?: boolean };
export async function getSetting(key: string) {
  const data=JSON.parse(await readFile(new URL('./docs/settings.json',import.meta.url),'utf8'));
  const value=Object.hasOwn(data.project,key)?data.project[key]:null;
  return {found:value!==null,value};
}
export function createServer({stage=10,dataDir,fault=false}:Options) {
  const server=new McpServer({name:'lantern-project',version:'1.0.0'});
  const resultSchema={found:z.boolean(),value:z.string().nullable()};
  server.registerTool('get_setting',{
    description:'Read a named Lantern project setting. Missing settings return found=false.',
    inputSchema:{key:z.enum(['dev_port','active_environment','rollback_command'])},
    ...(stage>=4?{outputSchema:resultSchema}:{})
  },async({key})=>{
    if(fault)return {isError:true,content:[{type:'text',text:'Settings store unavailable (injected local failure).'}]};
    const result=await getSetting(key);
    return {content:[{type:'text',text:JSON.stringify(result)}],...(stage>=4?{structuredContent:result}:{})};
  });
  if(stage>=2)server.registerTool('get_environment',{
    description:'Return the command for a named environment; does not execute it.',
    inputSchema:{name:z.enum(['staging','production'])},
    outputSchema:resultSchema
  },async({name})=>{
    const data=JSON.parse(await readFile(new URL('./docs/settings.json',import.meta.url),'utf8'));
    const result={found:true,value:data.environments[name] as string};
    return {content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result};
  });
  if(stage>=5)server.registerResource('deployment-guide','lantern://handbook/deployment',{
    description:'Read-only deployment guidance for the fictional Lantern project.',mimeType:'text/markdown'
  },async uri=>({contents:[{uri:uri.href,mimeType:'text/markdown',text:await readFile(new URL('./docs/deployment.md',import.meta.url),'utf8')}]}));
  if(stage>=6)server.registerPrompt('project-summary',{
    description:'A user-invoked template for summarizing project deployment information.',
    argsSchema:{audience:z.string().min(1).max(60)}
  },async({audience})=>({messages:[{role:'user',content:{type:'text',text:`Summarize Lantern deployment for ${audience}. Read the deployment guide, then look up the active environment and its command. Distinguish returned instructions from executed actions.`}}]}));
  if(stage>=8)server.registerTool('write_note',{
    description:'Write one local Markdown note. This changes a file; the host must obtain approval before calling.',
    inputSchema:{name:z.string().regex(/^[a-z0-9-]{1,40}$/),text:z.string().min(1).max(1000)},
    outputSchema:{saved:z.boolean(),file:z.string()}
  },async({name,text})=>{
    await mkdir(dataDir,{recursive:true});const file=name+'.md';
    await writeFile(join(dataDir,file),text+'\n',{flag:'wx'});
    return {content:[{type:'text',text:`Saved ${file}`}],structuredContent:{saved:true,file}};
  });
  return server;
}
