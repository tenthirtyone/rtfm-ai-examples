import {readFile,stat} from 'node:fs/promises';import type {Plan} from './planner.ts';import {ProxmoxLab} from './proxmox.ts';import * as remote from './ssh-service.ts';import {health} from './health.ts';import type {Service} from './durable-proxmox.ts';
export function redisService(lab:Pick<ProxmoxLab,'ready'|'settings'>,credentialFile:string,transport:Pick<typeof remote,'install'|'recipeInstalled'|'tunnel'>=remote):Service{
 const password=async()=>{const s=await stat(credentialFile);if((s.mode&0o077)!==0)throw Error('Credential file must be private');const value=(await readFile(credentialFile,'utf8')).trim();if(!/^[a-f0-9]{64}$/.test(value))throw Error('Invalid credential');return value;};
 const address=async(p:Plan)=>{const r=await lab.ready(p);if(!r.running||!r.address||!r.hostIdentityVerified||!r.sshConnected||!r.cloudInitComplete)throw Error('Verified guest connection required');return r.address;};
 return {
  async install(p){await transport.install(await address(p),`rtfm-${p.id}`,lab.settings.guest,await password());},
  async verify(p){try{const host=await address(p),alias=`rtfm-${p.id}`;await transport.recipeInstalled(host,alias,lab.settings.guest);const channel=await transport.tunnel(host,alias,lab.settings.guest);try{const result=await health(channel.endpoint,await password());return {complete:true,evidence:{recipe:'redis-v1',hostIdentityVerified:true,health:result}};}finally{await channel.close();}}catch{return {complete:false,evidence:{reason:'Recipe, guest connection or authenticated service check failed; inspect partial guest'}};}}
 };
}
