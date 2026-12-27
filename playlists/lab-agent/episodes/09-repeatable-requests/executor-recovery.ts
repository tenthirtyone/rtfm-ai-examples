import {Requests} from './requests.ts';
export type Review={requestId:string;expectedToken:string;previousWorkerStopped:true;reviewedBy:string;basis:string};
export function inspectExecutor(store:Requests,id:string){const request=store.get(id),claim=store.db.prepare('SELECT token FROM executors WHERE job=?').get(id) as {token:string}|undefined;return {request,executor:claim?{requestId:id,token:claim.token}:null};}
export function releaseReviewed(store:Requests,input:unknown){
 const r=input as Review;
 if(!r||typeof r!=='object'||r.previousWorkerStopped!==true||!['requestId','expectedToken','reviewedBy','basis'].every(k=>typeof (r as any)[k]==='string'&&(r as any)[k].trim().length>0&&(r as any)[k].length<=1000))throw Error('Review must identify the exact claim, reviewer, evidence and stopped-worker confirmation');
 store.db.exec('BEGIN IMMEDIATE');
 try{
  store.get(r.requestId);
  const deleted=store.db.prepare('DELETE FROM executors WHERE job=? AND token=?').run(r.requestId,r.expectedToken);
  if(deleted.changes!==1)throw Error('Executor claim is absent or changed; inspect it again');
  store.db.prepare('INSERT INTO events(job,state,evidence) VALUES(?,?,?)').run(r.requestId,'executor-released-after-review',JSON.stringify({expectedToken:r.expectedToken,previousWorkerStopped:true,reviewedBy:r.reviewedBy,basis:r.basis,reviewedAt:new Date().toISOString()}));
  store.db.exec('COMMIT');
 }catch(error){store.db.exec('ROLLBACK');throw error;}
 return inspectExecutor(store,r.requestId);
}
