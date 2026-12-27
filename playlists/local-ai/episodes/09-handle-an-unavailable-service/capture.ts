import {mkdtemp,mkdir,readFile,writeFile,symlink,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {setTimeout as delay} from 'node:timers/promises';
const temp=await mkdtemp(join(tmpdir(),'rtfm-owned-ollama-'));
const source=process.env.OLLAMA_SOURCE_MODELS??'/usr/share/ollama/.ollama/models';
let child:ReturnType<typeof spawn>|undefined;
let logs='';
async function stop(){if(child?.pid){try{process.kill(-child.pid,'SIGTERM');}catch{}for(let i=0;i<50;i++){try{process.kill(-child.pid,0);}catch{return;}await delay(100);}try{process.kill(-child.pid,'SIGKILL');}catch{}}}
async function cli(url:string){return await new Promise<{code:number|null,stdout:string,stderr:string}>((resolve,reject)=>{const p=spawn(process.execPath,['prompt.ts','Reply with the single word ready.'],{cwd:import.meta.dirname,env:{...process.env,OLLAMA_URL:url},stdio:['ignore','pipe','pipe']});let stdout='',stderr='';p.stdout.on('data',b=>stdout+=b);p.stderr.on('data',b=>stderr+=b);p.on('error',reject);p.on('close',code=>resolve({code,stdout,stderr}));});}
try {
 const path='manifests/registry.ollama.ai/library/qwen3/8b';
 const manifestText=await readFile(join(source,path),'utf8'),manifest=JSON.parse(manifestText);
 await mkdir(join(temp,'models/manifests/registry.ollama.ai/library/qwen3'),{recursive:true});
 await mkdir(join(temp,'models/blobs'),{recursive:true});
 await writeFile(join(temp,'models',path),manifestText);
 for(const entry of [manifest.config,...manifest.layers]){if(!/^sha256:[0-9a-f]{64}$/.test(entry.digest))throw Error('Invalid model digest');const name=entry.digest.replace(':','-');await symlink(join(source,'blobs',name),join(temp,'models/blobs',name));}
 const port=await new Promise<number>((resolve,reject)=>{const s=createServer();s.on('error',reject);s.listen(0,'127.0.0.1',()=>{const p=(s.address() as any).port;s.close(()=>resolve(p));});});
 const url=`http://127.0.0.1:${port}`;
 child=spawn('ollama',['serve'],{detached:true,env:{...process.env,HOME:temp,OLLAMA_HOST:url,OLLAMA_MODELS:join(temp,'models'),OLLAMA_NOPRUNE:'true',OLLAMA_NO_CLOUD:'true',OLLAMA_NUM_PARALLEL:'1',CUDA_VISIBLE_DEVICES:'-1'},stdio:['ignore','pipe','pipe']});
 child.stdout?.on('data',b=>logs+=b);child.stderr?.on('data',b=>logs+=b);
 let spawnError:Error|undefined;child.on('error',e=>spawnError=e);
 let version:unknown;
 for(let i=0;i<100;i++){if(spawnError)throw spawnError;if(child.exitCode!==null)throw Error('Owned Ollama exited before readiness');try{const r=await fetch(url+'/api/version',{signal:AbortSignal.timeout(500)});if(r.ok){version=await r.json();break;}}catch{}await delay(100);}
 if(!version)throw Error('Owned Ollama did not become ready');
 const available=await cli(url);if(available.code!==0||!available.stdout.trim())throw Error('Successful inference required: '+JSON.stringify(available));
 await stop();
 const unavailable=await cli(url);if(unavailable.code!==1||unavailable.stdout||!unavailable.stderr.includes('unavailable'))throw Error('Expected clear unavailable CLI failure');
 await mkdir(new URL('recordings/',import.meta.url),{recursive:true});
 await writeFile(new URL('recordings/lifecycle.json',import.meta.url),JSON.stringify({capturedAt:new Date().toISOString(),kind:'actual owned Ollama lifecycle and CLI execution',version,model:'qwen3:8b',device:'CPU requested; separate process, existing model blobs read through individual temporary symlinks',prompt:'Reply with the single word ready.',available,unavailable,sharedService:'No stop or restart command issued to the shared service'},null,2)+'\n');
 console.log(JSON.stringify({available,unavailable},null,2));
} catch(error){console.error(logs.slice(-3000));throw error;}
finally {await stop();await rm(temp,{recursive:true,force:true});}
