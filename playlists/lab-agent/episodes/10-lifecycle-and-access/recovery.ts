import {Lifecycle,type Adapter} from './lifecycle.ts';
function fields(value:unknown,required:string[]){const r=value as Record<string,unknown>;if(!r||typeof r!=='object'||!required.every(k=>typeof r[k]==='string'&&(r[k] as string).trim().length>0&&(r[k] as string).length<=1000))throw Error('Complete operator review required');return r as Record<string,string> & {previousWorkerStopped?:boolean};}
export function inspect(store:Lifecycle,id:string){const operation=store.get(id);return {operation,worker:store.db.prepare('SELECT token FROM worker_claims WHERE operation=?').get(id)??null,targetClaim:store.db.prepare('SELECT * FROM target_claims WHERE vmid=?').get(operation.plan.action.vmid)??null};}
export function releaseWorker(store:Lifecycle,input:unknown){const r=fields(input,['operationId','expectedToken','reviewedBy','basis']);if(r.previousWorkerStopped!==true)throw Error('Confirm the previous worker has stopped');
 store.db.exec('BEGIN IMMEDIATE');try{
  const operation=store.get(r.operationId),removed=store.db.prepare('DELETE FROM worker_claims WHERE operation=? AND token=?').run(r.operationId,r.expectedToken);if(removed.changes!==1)throw Error('Worker claim absent or changed; inspect again');
  if(['proposed','approved','complete'].includes(operation.state))store.db.prepare('DELETE FROM target_claims WHERE operation=?').run(r.operationId);
  store.db.prepare('INSERT INTO events(id,state,evidence) VALUES(?,?,?)').run(r.operationId,'worker-released-after-review',JSON.stringify({expectedToken:r.expectedToken,reviewedBy:r.reviewedBy,basis:r.basis,previousWorkerStopped:true,reviewedAt:new Date().toISOString()}));store.db.exec('COMMIT');
 }catch(error){store.db.exec('ROLLBACK');throw error;}return inspect(store,r.operationId);
}
export async function recoverTask(store:Lifecycle,input:unknown,adapter:Pick<Adapter,'observe'>){const r=fields(input,['operationId','task','reviewedBy','basis']),initial=store.get(r.operationId);
 if(!initial.approved||initial.task||!['intent','needs_attention'].includes(initial.state))throw Error('Only an approved unresolved operation without a task receipt can be recovered');
 const token=store.claim(r.operationId);if(!token)throw Error('Operation or target busy; inspect worker claim');
 try{
  const before=store.get(r.operationId);if(JSON.stringify(before)!==JSON.stringify(initial))throw Error('Operation changed before recovery');
  const result=await adapter.observe(before.plan,r.task);if(!['running','complete'].includes(result.state))throw Error('Reviewed task did not establish running or verified completion');
  if(JSON.stringify(store.get(r.operationId))!==JSON.stringify(before))throw Error('Operation changed during observation');
  store.record(r.operationId,token,result.state,{observation:result.evidence,reviewedBy:r.reviewedBy,basis:r.basis,reviewedAt:new Date().toISOString()},r.task);return store.get(r.operationId);
 }finally{store.release(r.operationId,token);}
}
