import type {Observation,Plan,Stage} from './jobs.ts';
export type Reader={call(method:'GET',path:string):Promise<any>};
export type Proof={complete:boolean;evidence:Record<string,unknown>};
// These probes must check the approved configuration or service through a verified
// guest connection. Neither VM existence nor a successful start proves installation.
export type Probes={configuration(plan:Plan):Promise<Proof>;service(plan:Plan):Promise<Proof>;disk?(plan:Plan):Promise<Proof>};
const attention=(reason:string):Observation=>({state:'needs_attention',evidence:{reason},action:'Inspect the original task and owned guest; do not resubmit the operation'});
export class ProxmoxRecovery {
 private api:Reader;private probes:Probes;
 constructor(api:Reader,probes:Probes){this.api=api;this.probes=probes;}
 async observe(stage:Stage,plan:Plan,task?:string):Promise<Observation>{
  if(!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(plan.node)||!Number.isSafeInteger(plan.vmid)||plan.vmid<100)throw Error('Invalid target');
  const base=`/nodes/${encodeURIComponent(plan.node)}/qemu/${plan.vmid}`;
  const config=await this.api.call('GET',base+'/config');
  if(config?.description!==`rtfm-plan:${plan.id}`||config?.name!==plan.name||config?.template===1)return attention('Guest ownership does not match the persisted job');
  if(stage==='configure'||stage==='guest-install'){
   const proof=await (stage==='configure'?this.probes.configuration(plan):this.probes.service(plan));
   return proof.complete?{state:'complete',evidence:proof.evidence}:attention(stage==='configure'?'Approved configuration is not verified':'Guest recipe and service health are not verified');
  }
  // An owned resource alone cannot recover a lost task identity. Require an
  // operator-confirmed handle rather than guessing from recent task history.
  if(!task)return attention('Task handle missing; an owned VM does not prove the interrupted task finished');
  const parts=task.split(':');
  if(parts.length!==9||parts[0]!=='UPID'||parts[1]!==plan.node||parts[8]!==''||parts.slice(2,5).some(p=>! /^[0-9A-Fa-f]+$/.test(p))||!parts[7])return attention('Invalid task handle or task node mismatch');
  if(parts[5]!== (stage==='clone'?'qmclone':stage==='resize'?'resize':'qmstart'))return attention('Task type does not match the interrupted step');
  // qmclone identifies its source template, not the destination VM. A clone
  // handle must therefore come from this job receipt or explicit operator review.
  if(stage!=='clone'&&parts[6]!==String(plan.vmid))return attention('Task targets another guest');
  const status=await this.api.call('GET',`/nodes/${plan.node}/tasks/${encodeURIComponent(task)}/status`);
  if(status?.status==='running')return {state:'running',task,evidence:{ownedGuest:plan.vmid,taskStatus:'running'}};
  if(status?.status!=='stopped'||status?.exitstatus!=='OK')return attention('Task completion is failed or unresolved');
  if(config.lock)return attention('Guest remains locked after task completion');
  if(stage==='resize'){const proof=await this.probes.disk?.(plan);if(!proof?.complete)return attention('Approved disk size is not verified');}
  if(stage==='start'){
   const current=await this.api.call('GET',base+'/status/current');
   if(current?.status!=='running')return attention('Start task succeeded but guest is not currently running');
  }
  return {state:'complete',task,evidence:{ownedGuest:plan.vmid,taskStatus:'stopped',exitstatus:'OK'}};
 }
}
