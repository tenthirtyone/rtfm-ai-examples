import {DatabaseSync} from 'node:sqlite';import {randomUUID} from 'node:crypto';
export type Spec={id:string;kind:'redis-vm';target:string;name:string}|{id:string;kind:'postgres-database';target:string;name:string;role:string};
export type Request={spec:Spec;allocation:{vmid?:number};state:string;receipt:unknown;approved:boolean};
export type Evidence={state:'absent'|'pending'|'owned-running'|'owned-ready'|'owned-partial'|'conflict';details:Record<string,unknown>};
export type Adapter={inspect(request:Request):Promise<Evidence>;submit(request:Request):Promise<void>;resume?(request:Request):Promise<void>};
export function canonical(value:Spec):Spec{
 if(!value||!['redis-vm','postgres-database'].includes(value.kind)||!['id','target','name'].every(k=>typeof (value as any)[k]==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test((value as any)[k])))throw Error('Invalid request identity, explicit target or resource name');
 if(Object.keys(value).sort().join(',')!==(value.kind==='redis-vm'?'id,kind,name,target':'id,kind,name,role,target'))throw Error('Unexpected request fields; review the explicit contract');
 if(value.kind==='postgres-database'){
  if(typeof value.role!=='string'||!/^[a-z][a-z0-9_]{0,39}$/.test(value.name)||value.name.startsWith('pg_')||! /^[a-z][a-z0-9_]{0,39}$/.test(value.role)||value.role.startsWith('pg_')||value.role===value.name)throw Error('Invalid database/application role');
  return {id:value.id,kind:value.kind,target:value.target,name:value.name,role:value.role};
 }
 return {id:value.id,kind:value.kind,target:value.target,name:value.name};
}
export class Requests{
 db:DatabaseSync;
 constructor(path:string){this.db=new DatabaseSync(path);this.db.exec(`PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;
 CREATE TABLE IF NOT EXISTS requests(id TEXT PRIMARY KEY,spec TEXT NOT NULL,allocation TEXT NOT NULL,approved TEXT,state TEXT NOT NULL,receipt TEXT);
 CREATE TABLE IF NOT EXISTS claims(resource TEXT PRIMARY KEY,job TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS executors(job TEXT PRIMARY KEY,token TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY,job TEXT,state TEXT,evidence TEXT);`);}
 close(){this.db.close();}
 get(id:string):Request{const r=this.db.prepare('SELECT * FROM requests WHERE id=?').get(id) as any;if(!r)throw Error('Request not found');return {spec:JSON.parse(r.spec),allocation:JSON.parse(r.allocation),state:r.state,receipt:r.receipt?JSON.parse(r.receipt):null,approved:r.approved===r.spec};}
 register(input:Spec,pool?:{start:number;end:number;occupied:number[]}){
  const spec=canonical(input),text=JSON.stringify(spec);this.db.exec('BEGIN IMMEDIATE');
  try{
   const prior=this.db.prepare('SELECT spec FROM requests WHERE id=?').get(spec.id) as any;
   if(prior){if(prior.spec!==text)throw Error('Request ID already belongs to a different exact request');this.db.exec('COMMIT');return this.get(spec.id);}
   let allocation:{vmid?:number}={},keys:string[];
   if(spec.kind==='redis-vm'){
    if(!pool||!Number.isSafeInteger(pool.start)||!Number.isSafeInteger(pool.end)||pool.start<100||pool.end<pool.start||pool.end-pool.start>10000||!Array.isArray(pool.occupied)||pool.occupied.some(v=>!Number.isSafeInteger(v)))throw Error('Explicit VM ID pool and observed occupied IDs required');
    let vmid=pool.start;while(vmid<=pool.end&&(pool.occupied.includes(vmid)||this.db.prepare('SELECT 1 FROM claims WHERE resource=?').get(`vm:${vmid}`)))vmid++;
    if(vmid>pool.end)throw Error('No available VM ID; refresh inventory or replan');allocation={vmid};keys=[`vm:${vmid}`,`vm-name:${spec.name}`];
   }else keys=[`database:${spec.target}:${spec.name}`,`role:${spec.target}:${spec.role}`];
   for(const key of keys)if(this.db.prepare('SELECT 1 FROM claims WHERE resource=?').get(key))throw Error('Target already claimed by another request; inspect or replan');
   this.db.prepare('INSERT INTO requests(id,spec,allocation,state) VALUES(?,?,?,?)').run(spec.id,text,JSON.stringify(allocation),'queued');
   for(const key of keys)this.db.prepare('INSERT INTO claims VALUES(?,?)').run(key,spec.id);
   this.db.exec('COMMIT');return this.get(spec.id);
  }catch(error){this.db.exec('ROLLBACK');throw error;}
 }
 approve(displayed:Spec){const spec=canonical(displayed);const r=this.db.prepare('UPDATE requests SET approved=spec WHERE id=? AND spec=?').run(spec.id,JSON.stringify(spec));if(r.changes!==1)throw Error('Review the exact stored request');}
 claim(id:string){const token=randomUUID();const result=this.db.prepare('INSERT OR IGNORE INTO executors VALUES(?,?)').run(id,token);return result.changes===1?token:undefined;}
 release(id:string,token:string){this.db.prepare('DELETE FROM executors WHERE job=? AND token=?').run(id,token);}
 record(id:string,token:string,state:string,evidence:unknown){this.db.exec('BEGIN IMMEDIATE');try{
  if(!this.db.prepare('SELECT 1 FROM executors WHERE job=? AND token=?').get(id,token))throw Error('Executor claim no longer belongs to this worker');
  this.db.prepare('UPDATE requests SET state=?,receipt=? WHERE id=?').run(state,JSON.stringify(evidence),id);this.db.prepare('INSERT INTO events(job,state,evidence) VALUES(?,?,?)').run(id,state,JSON.stringify(evidence));this.db.exec('COMMIT');
 }catch(error){this.db.exec('ROLLBACK');throw error;}}
}
export async function run(store:Requests,id:string,adapter:Adapter){
 const initial=store.get(id);if(!initial.approved)throw Error('Exact request approval required');const token=store.claim(id);if(!token)return {status:'busy',request:store.get(id)};
 try{
  let request=store.get(id),evidence:Evidence;
  try{evidence=await adapter.inspect(request);}catch{store.record(id,token,request.state==='queued'?'queued':'needs_attention',{reason:'Read failed; restore visibility and reconcile'});return {status:'needs_attention',request:store.get(id)};}
  if(request.state==='queued'&&evidence.state==='absent'){
   store.record(id,token,'intent',{target:request.spec.target,allocation:request.allocation,reason:'Persisted before external submission'});
   request=store.get(id);
   try{await adapter.submit(request);}catch{/* A lost response is not permission to submit again. */}
   try{evidence=await adapter.inspect(request);}catch{store.record(id,token,'needs_attention',{reason:'Submission outcome unresolved; inspect owned resources without retrying'});return {status:'needs_attention',request:store.get(id)};}
  }else if(request.state==='queued'){
   store.record(id,token,'needs_attention',{reason:'Resource exists before this request submitted intent; do not adopt or destroy',observed:evidence});return {status:'needs_attention',request:store.get(id)};
  }
  const hasIntent=!!store.db.prepare('SELECT 1 FROM events WHERE job=? AND state=? LIMIT 1').get(id,'intent');
  if(hasIntent&&initial.state!=='queued'&&adapter.resume&&['pending','owned-running','owned-partial'].includes(evidence.state)){
   try{await adapter.resume(store.get(id));evidence=await adapter.inspect(store.get(id));}catch{store.record(id,token,'needs_attention',{reason:'Existing job could not be reconciled; retain its journal and inspect'});return {status:'needs_attention',request:store.get(id)};}
  }
  const complete=hasIntent&&evidence.state==='owned-ready',state=complete?'complete':hasIntent&&evidence.state==='owned-running'?'running':hasIntent&&evidence.state==='pending'?'in_progress':'needs_attention';store.record(id,token,state,evidence);
  return {status:complete?(initial.state==='complete'?'reused':'complete'):state,request:store.get(id)};
 }finally{store.release(id,token);}
}
