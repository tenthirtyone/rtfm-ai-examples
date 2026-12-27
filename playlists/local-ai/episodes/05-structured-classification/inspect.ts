import {cpus,totalmem,freemem,platform,release} from 'node:os';
import {execFile} from 'node:child_process';import {promisify} from 'node:util';
import {baseUrl} from './client.ts';
const exec=promisify(execFile);
export async function inspect(model=process.env.OLLAMA_MODEL??'qwen3:8b'){
 const base=baseUrl(),get=async(path:string)=>{const r=await fetch(base+path,{signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error(`Inspect ${path}: HTTP ${r.status}`);return r.json();};
 const [version,tags,running]=await Promise.all([get('/api/version'),get('/api/tags'),get('/api/ps')]);
 const installed=tags.models?.find((m:{name:string})=>m.name===model);if(!installed)throw Error(`Model ${model} is not installed; select a model listed by ollama list`);
 let gpu:string|null=null,processes:string|null=null;try{gpu=(await exec('nvidia-smi',['--query-gpu=name,memory.total,memory.free','--format=csv,noheader'],{timeout:5000})).stdout.trim();}catch{}
 try{processes=(await exec('ps',['-C','ollama','-o','pid,comm,pcpu,rss'],{timeout:5000})).stdout.trim();}catch{}
 return {observedAt:new Date().toISOString(),runtimeVersion:version.version,selectedModel:{name:installed.name,digest:installed.digest,size:installed.size,details:installed.details},loadedModel:running.models?.find((m:{name:string})=>m.name===model)??null,hardware:{platform:platform(),release:release(),cpu:cpus()[0]?.model,logicalCpus:cpus().length,totalMemoryBytes:totalmem(),freeMemoryBytes:freemem(),gpu},processes,measurementNote:'Host snapshot and loaded-model allocation, not isolated per-request peak memory or a utilization benchmark.'};
}
if(process.argv[1]?.endsWith('/inspect.ts'))console.log(JSON.stringify(await inspect(),null,2));
