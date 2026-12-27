import type {Lab,Task,Readiness} from './workflow.ts';import type {Plan} from './planner.ts';
export class FixtureLab implements Lab{
 writes:string[]=[];polls=new Map<string,number>();reads=0;mode:string;
 constructor(mode='success'){this.mode=mode;}
 async preflight(plan:Plan){if(this.mode==='occupied')throw Error('VM ID already occupied');if(this.mode==='stale')throw Error('Capacity changed; review plan');if(plan.vmid===plan.templateId)throw Error('Protected template');}
 async clone(_plan:Plan){this.writes.push('clone');if(this.mode==='lost-response')throw Error('response lost after acceptance');return 'UPID:fixture:clone';}
 async configure(_plan:Plan){this.writes.push('configure');return null;}
 async resize(_plan:Plan){this.writes.push('resize');return null;}
 async start(_plan:Plan){this.writes.push('start');return 'UPID:fixture:start';}
 async task(handle:string):Promise<Task>{const n=(this.polls.get(handle)??0)+1;this.polls.set(handle,n);if(this.mode==='timeout'||n===1)return {status:'running'};return {status:'stopped',exitstatus:(this.mode==='clone-fails'&&handle.endsWith('clone'))||(this.mode==='boot-fails'&&handle.endsWith('start'))?'ERROR fixture failure':'OK'};}
 async ready(_plan:Plan):Promise<Readiness>{this.reads++;return {running:true,address:this.reads>1?'192.0.2.25':null,addressSource:'fictional DHCP lease matched to fixture guest',hostIdentityVerified:this.mode!=='wrong-host',sshConnected:this.mode!=='ssh-fails',cloudInitComplete:this.mode!=='cloud-init-fails'};}
}
