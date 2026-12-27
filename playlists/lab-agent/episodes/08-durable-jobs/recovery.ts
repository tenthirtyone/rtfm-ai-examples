import {Jobs,type Adapter} from './jobs.ts';
export type Review={job:string;stage:'clone'|'resize'|'start';task:string;reviewedBy:string;basis:string};
export function validateReview(value:unknown):Review{
 const r=value as Review;
 if(!r||typeof r!=='object'||!['clone','resize','start'].includes(r.stage)||!['job','task','reviewedBy','basis'].every(k=>typeof (r as any)[k]==='string'&&(r as any)[k].trim().length>0&&(r as any)[k].length<=1000))throw Error('Review requires job, clone/resize/start stage, task, reviewedBy and an evidence basis');
 return {job:r.job,stage:r.stage,task:r.task,reviewedBy:r.reviewedBy,basis:r.basis};
}
// This is an operator attestation plus fresh read-only checks, not automatic
// discovery or proof that a clone task belongs to its destination VM.
export async function recoverTask(store:Jobs,input:unknown,reader:Pick<Adapter,'observe'>){
 const review=validateReview(input),plan=store.plan(review.job),before=store.step(review.job,review.stage);
 if(!['intent','uncertain','needs_attention'].includes(before.state)||before.task)throw Error('Only an unresolved step without a task receipt can be recovered');
 const observation=await reader.observe(review.stage,plan,review.task);
 if(observation.state==='needs_attention'||observation.task!==review.task)throw Error('Reviewed handle did not establish a running or successful owned operation');
 const evidence={observation:observation.evidence,operatorReview:{reviewedBy:review.reviewedBy,basis:review.basis,reviewedAt:new Date().toISOString()}};
 store.db.exec('BEGIN IMMEDIATE');
 try{
  const now=store.step(review.job,review.stage);
  if(JSON.stringify(now)!==JSON.stringify(before))throw Error('Step changed during review; inspect it again');
  store.db.prepare('UPDATE steps SET state=?,task=?,evidence=?,action=? WHERE job=? AND stage=?').run(observation.state,review.task,JSON.stringify(evidence),observation.action??null,review.job,review.stage);
  store.db.prepare('INSERT INTO events(job,stage,state,detail) VALUES(?,?,?,?)').run(review.job,review.stage,observation.state,JSON.stringify({task:review.task,evidence}));
  store.db.exec('COMMIT');
 }catch(error){store.db.exec('ROLLBACK');throw error;}
 return store.summary(review.job);
}
