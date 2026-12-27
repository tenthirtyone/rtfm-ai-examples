import {DatabaseSync} from 'node:sqlite';import {randomUUID} from 'node:crypto';
export type VM={node:string;vmid:number;name:string;owner:string;status:'running'|'stopped';diskGiB:number;volumes:string[];snapshots:string[];configDigest?:string};
export type Action={kind:'stop';node:string;vmid:number}|{kind:'delete-vm';node:string;vmid:number}|{kind:'grow-disk';node:string;vmid:number;diskGiB:number};
export type Policy={protectedVmIds:number[];managed:{node:string;vmid:number;owner:string;disposable:boolean}[];maxDiskGiB:number};
export type Plan={id:string;action:Action;before:VM;impact:string[]};
export type Observation={state:'running'|'complete'|'needs_attention';evidence:Record<string,unknown>};
export type Adapter={read(node:string,vmid:number):Promise<VM|undefined>;submit(plan:Plan):Promise<{task:string}>;observe(plan:Plan,task?:string):Promise<Observation>};
function action(value:Action):Action{
 if(!value||!['stop','grow-disk','delete-vm'].includes(value.kind)||! /^[a-zA-Z][a-zA-Z0-9_-]*$/.test(value.node)||!Number.isSafeInteger(value.vmid)||value.vmid<100)throw Error('Invalid explicit lifecycle action');
 if(Object.keys(value).sort().join(',')!==(value.kind==='grow-disk'?'diskGiB,kind,node,vmid':'kind,node,vmid'))throw Error('Unexpected action fields');
 if(value.kind==='grow-disk'){if(!Number.isSafeInteger(value.diskGiB)||value.diskGiB<=0)throw Error('Invalid absolute disk size');return {kind:value.kind,node:value.node,vmid:value.vmid,diskGiB:value.diskGiB};}
 return {kind:value.kind,node:value.node,vmid:value.vmid};
}
export function snapshot(vm:VM):VM{
 if(!vm||!vm.owner||!vm.name||!['running','stopped'].includes(vm.status)||!Number.isSafeInteger(vm.diskGiB)||vm.diskGiB<=0||!Array.isArray(vm.volumes)||!vm.volumes.length||!Array.isArray(vm.snapshots)||[...vm.volumes,...vm.snapshots].some(x=>typeof x!=='string'||!x))throw Error('Complete current resource evidence required');
 return {node:vm.node,vmid:vm.vmid,name:vm.name,owner:vm.owner,status:vm.status,diskGiB:vm.diskGiB,volumes:[...vm.volumes].sort(),snapshots:[...vm.snapshots].sort(),...(vm.configDigest?{configDigest:vm.configDigest}:{})};
}
export function enforce(a:Action,vm:VM,policy:Policy){
 if(!Number.isSafeInteger(policy.maxDiskGiB)||policy.maxDiskGiB<=0)throw Error('Invalid configured disk bound');
 if(policy.protectedVmIds.includes(a.vmid))throw Error('Protected runner or shared service; lifecycle operation denied');
 const owned=policy.managed.find(r=>r.node===a.node&&r.vmid===a.vmid);
 if(!owned||owned.owner!==vm.owner||vm.node!==a.node||vm.vmid!==a.vmid)throw Error('Current resource ownership does not match the managed record');
 if(a.kind==='stop'&&vm.status==='stopped')throw Error('Guest already stopped; no stop operation needed');
 if(a.kind==='delete-vm'&&owned.disposable!==true)throw Error('Cleanup is limited to explicitly disposable guests');
 if(a.kind==='delete-vm'&&vm.status!=='stopped')throw Error('Stop and verify this guest before planning deletion');
 if(a.kind==='grow-disk'&&(a.diskGiB<=vm.diskGiB||a.diskGiB>policy.maxDiskGiB))throw Error('Only a bounded absolute disk increase is allowed');
}
export class Lifecycle{
 db:DatabaseSync;
 constructor(path:string){this.db=new DatabaseSync(path);this.db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS operations(id TEXT PRIMARY KEY,plan TEXT NOT NULL,approved TEXT,state TEXT NOT NULL,task TEXT,result TEXT); CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY,id TEXT,state TEXT,evidence TEXT); CREATE TABLE IF NOT EXISTS target_claims(vmid INTEGER PRIMARY KEY,operation TEXT NOT NULL); CREATE TABLE IF NOT EXISTS worker_claims(operation TEXT PRIMARY KEY,token TEXT NOT NULL);');}
 close(){this.db.close();}
 async propose(input:Action,adapter:Adapter,policy:Policy){const a=action(input),found=await adapter.read(a.node,a.vmid);if(!found)throw Error('Resource is absent');const before=snapshot(found);enforce(a,before,policy);const impact=a.kind==='delete-vm'?[`Remove VM ${a.node}/${a.vmid} (${before.name})`,'Remove guest configuration, VM-specific permissions and firewall rules',`Permanently remove listed guest volumes: ${before.volumes.join(', ')}`,`Remove listed VM snapshots: ${before.snapshots.length?before.snapshots.join(', '):'none'}`,'Guest data is lost; snapshots are not a tested database backup']:a.kind==='stop'?[`Request graceful shutdown of VM ${a.node}/${a.vmid} (${before.name}); its services become unavailable; no forced stop`]:[`Grow scsi0 for ${a.node}/${a.vmid} from ${before.diskGiB} GiB to ${a.diskGiB} GiB; guest filesystem growth is separate`];const plan:Plan={id:randomUUID(),action:a,before,impact};this.db.prepare('INSERT INTO operations(id,plan,state) VALUES(?,?,?)').run(plan.id,JSON.stringify(plan),'proposed');return plan;}
 get(id:string){const r=this.db.prepare('SELECT * FROM operations WHERE id=?').get(id) as any;if(!r)throw Error('Operation not found');return {plan:JSON.parse(r.plan) as Plan,approved:r.approved===r.plan,state:r.state as string,task:r.task as string|null,result:r.result?JSON.parse(r.result):null};}
 approve(displayed:Plan){const r=this.db.prepare("UPDATE operations SET approved=plan,state='approved' WHERE id=? AND plan=? AND state='proposed'").run(displayed.id,JSON.stringify(displayed));if(r.changes!==1)throw Error('Approve the exact displayed plan before execution');}
 claim(id:string){
  const token=randomUUID();this.db.exec('BEGIN IMMEDIATE');try{
   const op=this.get(id),vmid=op.plan.action.vmid,owner=this.db.prepare('SELECT operation FROM target_claims WHERE vmid=?').get(vmid) as {operation:string}|undefined;
   if(owner&&owner.operation!==id){this.db.exec('COMMIT');return undefined;}
   if(this.db.prepare('SELECT 1 FROM worker_claims WHERE operation=?').get(id)){this.db.exec('COMMIT');return undefined;}
   this.db.prepare('INSERT OR IGNORE INTO target_claims VALUES(?,?)').run(vmid,id);this.db.prepare('INSERT INTO worker_claims VALUES(?,?)').run(id,token);this.db.exec('COMMIT');return token;
  }catch(error){this.db.exec('ROLLBACK');throw error;}
 }
 release(id:string,token:string){this.db.exec('BEGIN IMMEDIATE');try{
  const removed=this.db.prepare('DELETE FROM worker_claims WHERE operation=? AND token=?').run(id,token);
  if(removed.changes===1&&['proposed','approved','complete'].includes(this.get(id).state))this.db.prepare('DELETE FROM target_claims WHERE operation=?').run(id);
  this.db.exec('COMMIT');
 }catch(error){this.db.exec('ROLLBACK');throw error;}}
 record(id:string,token:string,state:string,evidence:unknown,task?:string){this.db.exec('BEGIN IMMEDIATE');try{
  if(!this.db.prepare('SELECT 1 FROM worker_claims WHERE operation=? AND token=?').get(id,token))throw Error('Worker no longer owns this operation');
  this.db.prepare('UPDATE operations SET state=?,task=COALESCE(?,task),result=? WHERE id=?').run(state,task??null,JSON.stringify(evidence),id);this.db.prepare('INSERT INTO events(id,state,evidence) VALUES(?,?,?)').run(id,state,JSON.stringify(evidence));this.db.exec('COMMIT');
 }catch(error){this.db.exec('ROLLBACK');throw error;}}
 async execute(id:string,adapter:Adapter,policy:Policy){
  const initial=this.get(id);if(!initial.approved)throw Error('Exact approval required');if(initial.state==='complete')return initial;
  const token=this.claim(id);if(!token)return {...this.get(id),state:'busy',result:{reason:'This operation or target has an active or unresolved owner'}};
  try{
   const op=this.get(id);if(op.state==='complete')return op;
   if(op.state==='approved'){
    const found=await adapter.read(op.plan.action.node,op.plan.action.vmid);if(!found)throw Error('Resource disappeared; review again');const current=snapshot(found);enforce(op.plan.action,current,policy);
    if(JSON.stringify(current)!==JSON.stringify(op.plan.before))throw Error('Resource changed since approval; create and review a new plan');
    this.record(id,token,'intent',{target:op.plan.action,impact:op.plan.impact});
    try{const receipt=await adapter.submit(op.plan);if(!receipt.task)throw Error('Task receipt missing');this.record(id,token,'running',{accepted:true},receipt.task);}catch{this.record(id,token,'needs_attention',{reason:'Submission outcome uncertain; inspect the original task, do not resubmit'});}
   }
   const saved=this.get(id);let observed:Observation;try{observed=await adapter.observe(saved.plan,saved.task??undefined);}catch{observed={state:'needs_attention',evidence:{reason:'Observation failed; restore visibility and inspect the original operation'}};}
   this.record(id,token,observed.state,observed.evidence);return this.get(id);
  }finally{this.release(id,token);}
 }
}
