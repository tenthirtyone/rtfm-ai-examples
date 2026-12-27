import {DatabaseSync} from 'node:sqlite';import type {Adapter,Stage,Plan,Observation} from './jobs.ts';
export class PersistentLab implements Adapter{
 db:DatabaseSync;crash:boolean;
 constructor(path:string,crash=false){this.crash=crash;this.db=new DatabaseSync(path);this.db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS operations(job TEXT,stage TEXT,vmid INTEGER,owner TEXT,task TEXT,status TEXT,submissions INTEGER,PRIMARY KEY(job,stage)); CREATE TABLE IF NOT EXISTS controls(key TEXT PRIMARY KEY,value TEXT);');}
 close(){this.db.close();}
 control(key:string,value:string){this.db.prepare('INSERT OR REPLACE INTO controls VALUES(?,?)').run(key,value);}
 value(key:string){return (this.db.prepare('SELECT value FROM controls WHERE key=?').get(key) as any)?.value;}
 async submit(stage:Stage,plan:Plan){
  const old=this.db.prepare('SELECT * FROM operations WHERE job=? AND stage=?').get(plan.id,stage) as any;
  if(old){this.db.prepare('UPDATE operations SET submissions=submissions+1 WHERE job=? AND stage=?').run(plan.id,stage);throw Error('Duplicate submission detected');}
  const task=`UPID:fixture:${plan.id}:${stage}`;
  this.db.prepare('INSERT INTO operations VALUES(?,?,?,?,?,?,?)').run(plan.id,stage,plan.vmid,plan.id,task,stage==='clone'?'running':stage==='guest-install'&&this.value('install-fails')==='yes'?'failed':'complete',1);
  if(stage==='clone'&&this.crash){process.kill(process.pid,'SIGKILL');await new Promise(()=>{});}
  return {task};
 }
 async observe(stage:Stage,plan:Plan,task?:string):Promise<Observation>{
  const row=this.db.prepare('SELECT * FROM operations WHERE job=? AND stage=?').get(plan.id,stage) as any;
  if(this.value('hide')==='yes'||!row)return {state:'needs_attention',evidence:{task:task??null,vmid:plan.vmid,visible:false},action:'Resolve response gap using task history and owned resource evidence; no automatic retry'};
  if(row.owner!==plan.id||row.vmid!==plan.vmid||(task&&task!==row.task))return {state:'needs_attention',evidence:{vmid:plan.vmid,ownershipMatches:false},action:'Inspect ownership conflict; do not modify this resource'};
  const evidence={source:'persistent deterministic lab fixture',vmid:row.vmid,ownerJob:row.owner,taskStatus:row.status,observedStep:stage};
  if(row.status==='running')return {state:'running',task:row.task,evidence,action:'Observe the same saved task again'};
  if(row.status==='failed')return {state:'needs_attention',task:row.task,evidence,action:'Guest remains present; inspect recipe failure and repair explicitly before verifying again'};
  return {state:'complete',task:row.task,evidence};
 }
 finish(job:string,stage:Stage){this.db.prepare('UPDATE operations SET status=? WHERE job=? AND stage=?').run('complete',job,stage);}
 counts(){return this.db.prepare('SELECT job,stage,vmid,status,submissions FROM operations ORDER BY rowid').all();}
}
