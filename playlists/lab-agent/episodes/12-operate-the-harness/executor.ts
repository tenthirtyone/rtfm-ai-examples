import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {readFile,stat,access} from 'node:fs/promises';
import {isAbsolute,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Requests} from '../09-repeatable-requests/requests.ts';
import type {Work} from './store.ts';
export type Config={stateDir:string;postgresTarget:string;plansDb:string;bootstrap:string};
export async function config(path:string):Promise<Config>{
 const c=JSON.parse(await readFile(path,'utf8'));
 if(Object.keys(c).sort().join(',')!=='bootstrap,plansDb,postgresTarget,stateDir'||!Object.values(c).every(v=>typeof v==='string'&&isAbsolute(v)))throw Error('Absolute configured paths required');
 const s=await stat(c.stateDir);if(!s.isDirectory()||(s.mode&0o077)!==0||s.uid!==process.getuid?.())throw Error('State directory must belong to this user and be private');return c;
}
export async function approved(c:Config,id:string):Promise<Work['kind']>{
 if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(id))throw Error('Invalid request ID');
 const path=join(c.stateDir,'requests.sqlite');await access(path);const registry=new Requests(path);
 try{const r=registry.get(id);if(!r.approved)throw Error('Exact existing request approval required');return r.spec.kind;}finally{registry.close();}
}
export async function execute(c:Config,item:Work){
 const kind=await approved(c,item.id);if(kind!==item.kind)throw Error('Registered request kind changed');
 const base=fileURLToPath(new URL('../09-repeatable-requests/',import.meta.url));
 const args=kind==='postgres-database'?[join(base,'postgres-cli.ts'),'run',join(c.stateDir,'requests.sqlite'),item.id,c.postgresTarget]:[join(base,'vm-cli.ts'),'run-approved',join(c.stateDir,'requests.sqlite'),c.plansDb,item.id,c.bootstrap];
 try{
  const {stdout}=await promisify(execFile)(process.execPath,args,{cwd:c.stateDir,env:process.env,maxBuffer:1024*1024});
  const result=JSON.parse(stdout);
  if(!['complete','reused','running','in_progress'].includes(result.status))return {state:'needs_attention',result:'Inspect original request journal; execution did not establish success'};
  return {state:result.status==='reused'?'complete':result.status,result:'See original request journal for resource and health evidence'};
 }catch{return {state:'needs_attention',result:'Command failed or outcome uncertain; inspect original request journal and executor claim'};}
}
