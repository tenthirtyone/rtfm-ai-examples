import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { fileURLToPath } from 'node:url';
import { createServer } from './server.ts';
const stage=Number(process.argv[2]??10);
if(!Number.isInteger(stage)||stage<1||stage>10)throw Error('Stage must be 1–10');
const dataDir=process.env.MCP_DEMO_DATA_DIR ?? fileURLToPath(new URL('./data/notes/',import.meta.url));
const server=createServer({stage,dataDir,fault:process.argv.includes('--fault')});
await server.connect(new StdioServerTransport());
