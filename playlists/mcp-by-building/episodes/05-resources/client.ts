import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'node:url';
export async function connect(stage=10,fault=false,dataDir?:string) {
  const client=new Client({name:'rtfm-demo-client',version:'1.0.0'});
  const transport=new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('./serve.ts',import.meta.url)),String(stage),...(fault?['--fault']:[])],stderr:'pipe',...(dataDir?{env:{PATH:process.env.PATH??'',MCP_DEMO_DATA_DIR:dataDir}}:{})});
  await client.connect(transport);
  return {client,transport};
}
