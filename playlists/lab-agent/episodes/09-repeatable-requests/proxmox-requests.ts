import {canonical,type Adapter,type Request,type Evidence} from './requests.ts';import {Jobs,advance} from './vm/jobs.ts';import {Ledger} from './vm/planner.ts';import {DurableProxmox} from './vm/durable-proxmox.ts';
export class ProxmoxRequests implements Adapter{
 jobs:Jobs;ledger:Ledger;durable:DurableProxmox;
 constructor(jobs:Jobs,ledger:Ledger,durable:DurableProxmox){this.jobs=jobs;this.ledger=ledger;this.durable=durable;}
 plan(request:Request){const spec=canonical(request.spec);if(spec.kind!=='redis-vm')throw Error('Expected Redis VM request');const {plan}=this.ledger.get(spec.id);this.ledger.requireApproval(plan);if(spec.target!==plan.node||spec.name!==plan.name||request.allocation.vmid!==plan.vmid)throw Error('Request allocation differs from exact approved plan');return plan;}
 saved(id:string){return !!this.jobs.db.prepare('SELECT 1 FROM jobs WHERE id=?').get(id);}
 async submit(request:Request){const p=this.plan(request);if(this.saved(p.id))throw Error('Durable job already exists; resume it');this.jobs.create({id:p.id,node:p.node,vmid:p.vmid,name:p.name,provision:p});await advance(this.jobs,p.id,this.durable);}
 async resume(request:Request){const p=this.plan(request);if(!this.saved(p.id)||JSON.stringify(this.jobs.plan(p.id).provision)!==JSON.stringify(p))throw Error('Saved job and approved plan must agree');await advance(this.jobs,p.id,this.durable);}
 async inspect(request:Request):Promise<Evidence>{
  const p=this.plan(request),lab=this.durable.lab,inventory=await lab.api.call('GET','/cluster/resources?type=vm');if(!Array.isArray(inventory))throw Error('Invalid guest inventory');
  const occupant=inventory.find(v=>v.vmid===p.vmid),nameConflict=inventory.some(v=>v.name===p.name&&v.vmid!==p.vmid),details={source:'Proxmox inventory plus saved durable job',planId:p.id,node:p.node,vmid:p.vmid,name:p.name};
  if(nameConflict||occupant&&(occupant.node!==p.node||occupant.type!=='qemu'))return {state:'conflict',details:{...details,reason:'Resource name or VM ID occupied by another target'}};
  if(occupant){try{await lab.owned(p);}catch{return {state:'conflict',details:{...details,reason:'Owned guest configuration not established'}};}}
  if(!this.saved(p.id))return {state:occupant?'conflict':'absent',details:{...details,reason:occupant?'Guest exists without this durable job':'No guest or saved durable job'}};
  if(JSON.stringify(this.jobs.plan(p.id).provision)!==JSON.stringify(p))return {state:'conflict',details:{...details,reason:'Saved job differs from approved plan'}};
  const job=this.jobs.summary(p.id);
  if(job.status!=='complete')return {state:job.status==='running'?'owned-running':job.status==='needs_attention'?'owned-partial':'pending',details:{...details,guestVisible:!!occupant,durableStatus:job.status,steps:job.steps}};
  if(!occupant)return {state:'owned-partial',details:{...details,reason:'Previously completed guest is now absent; no recreation'}};
  const ready=await lab.ready(p),service=await this.durable.service.verify(p);
  if(!ready.running||!ready.address||!ready.hostIdentityVerified||!ready.sshConnected||!ready.cloudInitComplete||!service.complete)return {state:'owned-partial',details:{...details,reason:'Current VM readiness or service verification failed; no reinstall'}};
  return {state:'owned-ready',details:{...details,ownership:`rtfm-plan:${p.id}`,durableStatus:'complete',service:service.evidence}};
 }
}
