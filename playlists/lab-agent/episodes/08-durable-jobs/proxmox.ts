import type {Plan} from './planner.ts';import type {Lab,Task,Readiness} from './provision-types.ts';import {Proxmox} from './api.ts';import {verifySsh,sshArgs,type SshSettings} from './ssh.ts';import {isIP} from 'node:net';
export type Settings={guest:SshSettings;publicKey:string;runnerId:number;reserveMemoryMiB:number;reserveDiskGiB:number;reservedMemoryMiB:number;reservedDiskGiB:number};
export type Api=Pick<Proxmox,'call'>;
export class ProxmoxLab implements Lab{
 api:Api;settings:Settings;node:string;probe:typeof verifySsh;
 constructor(api:Api,node:string,settings:Settings,probe=verifySsh){if(!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(node))throw Error('Invalid node');if(!/^ssh-(ed25519|rsa) [A-Za-z0-9+/=]+(?: [^\r\n]*)?$/.test(settings.publicKey.trim()))throw Error('Set one supported SSH public key');for(const k of ['runnerId','reserveMemoryMiB','reserveDiskGiB','reservedMemoryMiB','reservedDiskGiB'] as const)if(!Number.isSafeInteger(settings[k])||settings[k]<=0)throw Error('Invalid capacity setting');sshArgs('192.0.2.1','rtfm-settings-check',settings.guest);this.api=api;this.node=node;this.settings=settings;this.probe=probe;}
 path(id:number){if(!Number.isSafeInteger(id)||id<100)throw Error('Invalid VM ID');return `/nodes/${encodeURIComponent(this.node)}/qemu/${id}`;}
 async preflight(p:Plan){
  if(p.node!==this.node||p.vmid===this.settings.runnerId||p.vmid===p.templateId)throw Error('Protected or mismatched target');
  const all=await this.api.call('GET','/cluster/resources?type=vm');if(!Array.isArray(all))throw Error('Invalid inventory');
  if(all.some(v=>v.vmid===p.vmid||v.name===p.name))throw Error('Target already exists');
  if(!all.some(v=>v.vmid===p.templateId&&v.node===p.node&&v.type==='qemu')||!all.some(v=>v.vmid===this.settings.runnerId))throw Error('Template or runner not visible');
  const template=await this.api.call('GET',this.path(p.templateId)+'/config');
  if(template.template!==1||!template.scsi0||!String(template.ide2).includes('cloudinit'))throw Error('Expected scsi0 cloud-init template');
  const size=String(template.scsi0).match(/(?:^|,)size=(\d+(?:\.\d+)?)([KMGT])(?:,|$)/);const scale:{[key:string]:number}={K:1/1048576,M:1/1024,G:1,T:1024};if(!size||Number(size[1])*scale[size[2]]>p.diskGiB)throw Error('Template size unknown or larger than requested disk');
  if(Object.keys(template).some(k=>/^(scsi|virtio|sata)\d+$/.test(k)&&k!=='scsi0'))throw Error('This lesson expects a single-disk template');
  const status=await this.api.call('GET',`/nodes/${this.node}/status`),storage=await this.api.call('GET',`/nodes/${this.node}/storage/${encodeURIComponent(p.storage)}/status`),net=await this.api.call('GET',`/nodes/${this.node}/network`);
  if(!Array.isArray(net)||!net.some(n=>n.iface===p.bridge&&n.active===1))throw Error('Approved bridge not active');
  if(storage.active!==1||!Number.isFinite(storage.avail)||!Number.isFinite(status.memory?.free))throw Error('Missing fresh capacity');
  if(this.settings.reservedMemoryMiB<p.memoryMiB||this.settings.reservedDiskGiB<p.diskGiB)throw Error('Reservation totals exclude this plan');
  if(status.memory.free/1048576<this.settings.reservedMemoryMiB+this.settings.reserveMemoryMiB||storage.avail/1073741824<this.settings.reservedDiskGiB+this.settings.reserveDiskGiB)throw Error('Fresh capacity does not cover reservations and headroom');
 }
 async clone(p:Plan){return await this.api.call('POST',this.path(p.templateId)+'/clone',{newid:String(p.vmid),name:p.name,full:'1',storage:p.storage,description:`rtfm-plan:${p.id}`}) as string;}
 async configure(p:Plan){await this.owned(p);const r=await this.api.call('PUT',this.path(p.vmid)+'/config',{cores:String(p.cores),memory:String(p.memoryMiB),net0:`virtio,bridge=${p.bridge}`,ipconfig0:'ip=dhcp',ciuser:this.settings.guest.user,sshkeys:encodeURIComponent(this.settings.publicKey.trim()),agent:'enabled=1'});if(r!==null)throw Error('Unexpected configuration response');return null;}
 async resize(p:Plan){await this.owned(p);return await this.api.call('PUT',this.path(p.vmid)+'/resize',{disk:'scsi0',size:`${p.diskGiB}G`}) as string|null;}
 async start(p:Plan){await this.owned(p);return await this.api.call('POST',this.path(p.vmid)+'/status/start') as string;}
 async owned(p:Plan){const c=await this.api.call('GET',this.path(p.vmid)+'/config');if(c.description!==`rtfm-plan:${p.id}`||c.name!==p.name||c.template===1)throw Error('Guest ownership/configuration mismatch');return c;}
 async task(handle:string):Promise<Task>{if(!handle.startsWith(`UPID:${this.node}:`))throw Error('Task handle belongs to another node');const r=await this.api.call('GET',`/nodes/${this.node}/tasks/${encodeURIComponent(handle)}/status`);if(!['running','stopped'].includes(r?.status))throw Error('Invalid task status');return {status:r.status,exitstatus:r.exitstatus};}
 async ready(p:Plan):Promise<Readiness>{
  const actual=await this.owned(p);if(Number(actual.cores)!==p.cores||Number(actual.memory)!==p.memoryMiB||!String(actual.net0).split(',').includes('bridge='+p.bridge)||actual.ipconfig0!=='ip=dhcp'||!String(actual.scsi0).split(',').includes('size='+p.diskGiB+'G'))throw Error('Guest configuration does not match approved size/network');const status=await this.api.call('GET',this.path(p.vmid)+'/status/current');const base={running:status.status==='running',address:null,addressSource:null,hostIdentityVerified:false,sshConnected:false,cloudInitComplete:false};if(!base.running)return base;
  let interfaces:any;try{interfaces=await this.api.call('GET',this.path(p.vmid)+'/agent/network-get-interfaces');}catch{return base;}
  const addresses=[...new Set<string>((interfaces?.result??[]).filter((n:any)=>n.name!=='lo').flatMap((n:any)=>(n['ip-addresses']??[]).map((a:any)=>a['ip-address'])).filter((a:any)=>typeof a==='string'&&isIP(a)===4&&!a.startsWith('127.')&&!a.startsWith('169.254.')&&a!=='0.0.0.0'))];
  if(addresses.length!==1)return base;const address=addresses[0],proof=await this.probe(address,`rtfm-${p.id}`,this.settings.guest);
  return {...base,address,addressSource:'QEMU guest agent interface inventory for owned VM',...proof};
 }
}
