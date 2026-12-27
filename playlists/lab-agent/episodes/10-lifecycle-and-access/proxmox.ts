import {Proxmox} from './api.ts';import {snapshot,enforce,type Adapter,type Plan,type Policy,type VM,type Observation} from './lifecycle.ts';
export class ProxmoxLifecycle implements Adapter{
 api:Pick<Proxmox,'call'>;policy:Policy;
 constructor(api:Pick<Proxmox,'call'>,policy:Policy){this.api=api;this.policy=policy;}
 path(node:string,vmid:number){if(!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(node)||!Number.isSafeInteger(vmid)||vmid<100)throw Error('Invalid explicit VM target');return `/nodes/${node}/qemu/${vmid}`;}
 volumes(config:Record<string,unknown>,vmid:number){const result:string[]=[];
  for(const [key,value] of Object.entries(config))if(key==='vmstate'||/^(scsi|virtio|sata|ide|unused|efidisk|tpmstate)\d+$/.test(key)){
   if(typeof value!=='string')throw Error('Unknown volume representation');const volume=value.split(',')[0];
   // This chapter uses the managed LVM or file-backed disk layout. Raw devices,
   // ISO media, shared foreign disks and unknown storage syntax require review.
   const expected=new RegExp(`^[a-zA-Z][a-zA-Z0-9_-]*:(?:vm-${vmid}-(?:disk-\\d+|cloudinit|state-[a-zA-Z0-9_-]+)|${vmid}/vm-${vmid}-(?:disk-\\d+|state-[a-zA-Z0-9_-]+)\\.(?:qcow2|raw))$`);
   if(!expected.test(volume))throw Error('Volume is outside the supported owned-guest layout');result.push(volume);
  }
  if(!result.length)throw Error('No complete volume inventory');return result;
 }
 async read(node:string,vmid:number):Promise<VM|undefined>{
  const base=this.path(node,vmid),inventory=await this.api.call('GET','/cluster/resources?type=vm');if(!Array.isArray(inventory))throw Error('Invalid inventory');const entry=inventory.find(v=>v.vmid===vmid);if(!entry)return undefined;if(entry.node!==node||entry.type!=='qemu')throw Error('VM ID resolves to a different node/type');
  const c=await this.api.call('GET',base+'/config'),status=await this.api.call('GET',base+'/status/current'),snaps=await this.api.call('GET',base+'/snapshot');
  if(c.template===1||c.lock||c.protection===1||! /^[a-fA-F0-9]{40}$/.test(c.digest??'')||!['running','stopped'].includes(status.status)||!Array.isArray(snaps))throw Error('Guest state or configuration is not eligible for lifecycle operations');
  const size=String(c.scsi0).match(/(?:^|,)size=(\d+)G(?:,|$)/);if(!size)throw Error('Expected a known scsi0 size in GiB');
  const snapshots=snaps.filter(s=>s.name!=='current').map(s=>s.name);if(snapshots.some(n=>typeof n!=='string'||! /^[a-zA-Z0-9_-]+$/.test(n)))throw Error('Invalid snapshot inventory');
  const volumes=this.volumes(c,vmid);for(const name of snapshots){const old=await this.api.call('GET',base+'/snapshot/'+encodeURIComponent(name)+'/config');volumes.push(...this.volumes(old,vmid));}
  return snapshot({node,vmid,name:c.name,owner:c.description,status:status.status,diskGiB:Number(size[1]),volumes:[...new Set(volumes)],snapshots,configDigest:c.digest});
 }
 async submit(plan:Plan){const a=plan.action,base=this.path(a.node,a.vmid),current=await this.read(a.node,a.vmid);if(!current)throw Error('Guest missing');enforce(a,current,this.policy);if(JSON.stringify(current)!==JSON.stringify(plan.before))throw Error('Guest changed since review');
  let task:unknown;
  if(a.kind==='stop')task=await this.api.call('POST',base+'/status/shutdown',{timeout:'60',forceStop:'0'});
  else if(a.kind==='grow-disk')task=await this.api.call('PUT',base+'/resize',{disk:'scsi0',size:a.diskGiB+'G',digest:current.configDigest!});
  else task=await this.api.call('DELETE',base+'?purge=0&destroy-unreferenced-disks=0');
  if(typeof task!=='string'||!task.startsWith('UPID:'))throw Error('Missing task receipt');return {task};
 }
 async observe(plan:Plan,task?:string):Promise<Observation>{const a=plan.action,expected=a.kind==='stop'?'qmshutdown':a.kind==='grow-disk'?'resize':'qmdestroy',parts=task?.split(':');
  if(!parts||parts.length!==9||parts[0]!=='UPID'||parts[1]!==a.node||parts[5]!==expected||parts[6]!==String(a.vmid)||parts[8]!==''||parts.slice(2,5).some(p=>! /^[a-fA-F0-9]+$/.test(p)))return {state:'needs_attention',evidence:{reason:'Exact node, operation and VM task identity required; no retry'}};
  const r=await this.api.call('GET',`/nodes/${a.node}/tasks/${encodeURIComponent(task!)}/status`);if(r.status==='running')return {state:'running',evidence:{task,status:'running'}};
  if(r.status!=='stopped'||r.exitstatus!=='OK')return {state:'needs_attention',evidence:{task,reason:'Task failed or completion unknown'}};
  const current=await this.read(a.node,a.vmid),matches=a.kind==='delete-vm'?!current:!!current&&current.owner===plan.before.owner&&(a.kind==='stop'?current.status==='stopped':current.diskGiB===a.diskGiB);
  return {state:matches?'complete':'needs_attention',evidence:{task,taskExit:'OK',observedPostcondition:matches,resourcePresent:!!current}};
 }
}
