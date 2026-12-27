import type {Adapter,Plan,Stage} from './jobs.ts';import {ProxmoxLab} from './proxmox.ts';import {ProxmoxRecovery,type Proof} from './proxmox-recovery.ts';import type {Plan as ProvisionPlan} from './planner.ts';
export type Service={install(plan:ProvisionPlan):Promise<void>;verify(plan:ProvisionPlan):Promise<Proof>};
export function resolved(plan:Plan):ProvisionPlan{
 const p=plan.provision;
 if(!p||p.id!==plan.id||p.node!==plan.node||p.vmid!==plan.vmid||p.name!==plan.name||p.service!=='redis')throw Error('Full approved provisioning plan must be persisted with this job');
 return p;
}
export class DurableProxmox implements Adapter{
 lab:ProxmoxLab;service:Service;reader:ProxmoxRecovery;
 constructor(lab:ProxmoxLab,service:Service){
  this.lab=lab;this.service=service;this.reader=new ProxmoxRecovery(lab.api,{
   configuration:async job=>{const p=resolved(job),c=await lab.owned(p);return {complete:!c.lock&&Number(c.cores)===p.cores&&Number(c.memory)===p.memoryMiB&&String(c.net0).split(',').includes('bridge='+p.bridge)&&c.ipconfig0==='ip=dhcp'&&c.ciuser===lab.settings.guest.user&&decodeURIComponent(c.sshkeys??'').trim()===lab.settings.publicKey.trim()&&['1','enabled=1'].includes(String(c.agent)),evidence:{approvedConfigurationChecked:true}};},
   disk:async job=>{const p=resolved(job),c=await lab.owned(p);return {complete:!c.lock&&String(c.scsi0).split(',').includes('size='+p.diskGiB+'G'),evidence:{disk:'scsi0',approvedGiB:p.diskGiB}};},
   service:async job=>service.verify(resolved(job))
  });
 }
 async prepare(stage:Stage,job:Plan){
  if(stage!=='guest-install')return;
  const r=await this.lab.ready(resolved(job));
  if(!r.running||!r.address||!r.hostIdentityVerified||!r.sshConnected||!r.cloudInitComplete)return {evidence:{reason:'Waiting for verified SSH and cloud-init readiness'},action:'Resume observation later; guest install has not been submitted'};
 }
 async submit(stage:Stage,job:Plan){
  const p=resolved(job);
  if(stage==='clone'){await this.lab.preflight(p);return {task:await this.lab.clone(p)};}
  if(stage==='configure'){await this.lab.configure(p);return {};}
  if(stage==='resize'){const task=await this.lab.resize(p);if(!task)throw Error('Resize receipt missing');return {task};}
  if(stage==='start')return {task:await this.lab.start(p)};
  const ready=await this.lab.ready(p);if(!ready.running||!ready.address||!ready.hostIdentityVerified||!ready.sshConnected||!ready.cloudInitComplete)throw Error('Guest readiness not established');
  await this.service.install(p);return {};
 }
 async observe(stage:Stage,job:Plan,task?:string){resolved(job);return this.reader.observe(stage,job,task);}
}
