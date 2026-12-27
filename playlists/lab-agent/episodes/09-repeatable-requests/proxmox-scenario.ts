import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {Requests,run} from './requests.ts';import {Jobs} from './vm/jobs.ts';import {Ledger,type Plan} from './vm/planner.ts';import {Proxmox} from './vm/api.ts';import {ProxmoxLab,type Settings} from './vm/proxmox.ts';import {DurableProxmox} from './vm/durable-proxmox.ts';import {ProxmoxRequests} from './proxmox-requests.ts';import {fixture} from './vm/tls-fixture.ts';
export async function proxmoxScenario(){
 const dir=await mkdtemp(join(tmpdir(),'rtfm-vm-replay-')),storePath=join(dir,'requests.sqlite'),jobsPath=join(dir,'jobs.sqlite');let store=new Requests(storePath),jobs=new Jobs(jobsPath);const ledger=new Ledger(join(dir,'plans.sqlite'));
 const guests=new Map<number,any>(),installed=new Set<string>(),writes:{method:string;path:string;body:Record<string,string>}[]=[];let tasksComplete=false,taskNumber=1000;
 const task=(type:string,id:number)=>`UPID:pve:${(++taskNumber).toString(16)}:00005678:12345678:${type}:${id}:demo@pve:`;
 const server=await fixture({handler:async(req,res)=>{let text='';for await(const chunk of req)text+=chunk;const body=Object.fromEntries(new URLSearchParams(text)),path=req.url!.replace('/api2/json',''),id=Number(path.match(/\/qemu\/(\d+)/)?.[1]);let data:any;
 if(req.method!=='GET')writes.push({method:req.method!,path,body});
 if(path==='/cluster/resources?type=vm')data=[{vmid:9000,node:'pve',type:'qemu'},{vmid:9100,node:'pve',type:'qemu'},...Array.from(guests,([vmid,g])=>({vmid,node:'pve',type:'qemu',name:g.name}))];
 else if(path.endsWith('/9000/config'))data={template:1,scsi0:'local-lvm:base,size=8G',ide2:'local-lvm:cloudinit'};
 else if(path==='/nodes/pve/status')data={memory:{free:64*1024**3}};
 else if(path.includes('/storage/'))data={active:1,avail:200*1024**3};
 else if(path.endsWith('/network'))data=[{iface:'vmbr0',active:1}];
 else if(path.endsWith('/clone')){guests.set(Number(body.newid),{name:body.name,description:body.description,scsi0:'local-lvm:disk,size=8G'});data=task('qmclone',9000);}
 else if(path.includes('/tasks/'))data=tasksComplete?{status:'stopped',exitstatus:'OK'}:{status:'running'};
 else if(path.endsWith('/config')){if(req.method==='PUT'){Object.assign(guests.get(id),body);data=null;}else data=guests.get(id);}
 else if(path.endsWith('/resize')){guests.get(id).scsi0='local-lvm:disk,size='+body.size;data=task('resize',id);}
 else if(path.endsWith('/status/start'))data=task('qmstart',id);
 else if(path.endsWith('/status/current'))data={status:'running'};
 else if(path.endsWith('/agent/network-get-interfaces'))data={result:[{name:'eth0','ip-addresses':[{'ip-address':'192.0.2.25'}]}]};
 else{res.writeHead(404);res.end();return;}res.setHeader('content-type','application/json');res.end(JSON.stringify({data}));}});
 const settings:Settings={guest:{user:'lab',identityFile:'/fixture-key',knownHostsFile:'/fixture-hosts'},publicKey:'ssh-ed25519 AAAAtest fixture',runnerId:9100,reserveMemoryMiB:12288,reserveDiskGiB:16,reservedMemoryMiB:6144,reservedDiskGiB:48};
 const lab=new ProxmoxLab(new Proxmox({...server,tokenId:'demo@pve!inventory',tokenSecret:'fixture-secret'}),'pve',settings,async()=>({hostIdentityVerified:true,sshConnected:true,cloudInitComplete:true}));
 const durable=new DurableProxmox(lab,{async install(p){installed.add(p.id);},async verify(p){return {complete:installed.has(p.id),evidence:{source:'synthetic guest installation/health proof',installed:installed.has(p.id)}};}});
 let adapter=new ProxmoxRequests(jobs,ledger,durable);
 function approved(id:string,vmid:number,name:string){const p:Plan={id,service:'redis',node:'pve',storage:'local-lvm',bridge:'vmbr0',templateId:9000,vmid,name,cores:2,memoryMiB:2048,diskGiB:16,network:'dhcp',defaultsUsed:[],inventoryAt:'2026-12-24T12:00:00Z',inventorySource:'fictional HTTPS lab fixture'};ledger.db.prepare('INSERT INTO plans(id,vmid,name,plan,approved_plan) VALUES(?,?,?,?,?)').run(id,vmid,name,JSON.stringify(p),JSON.stringify(p));const spec={id,kind:'redis-vm' as const,target:p.node,name};store.register(spec,{start:vmid,end:vmid,occupied:[]});store.approve(spec);return p;}
 try{
  const first=approved('aaaaaaaa-bbbb-cccc-dddd-000000000001',9200,'redis-one'),running=await run(store,first.id,adapter),stillRunning=await run(store,first.id,adapter);
  const cloneCountWhileRunning=writes.filter(w=>w.path.endsWith('/clone')).length;tasksComplete=true;const completed=await run(store,first.id,adapter);
  store.close();jobs.close();store=new Requests(storePath);jobs=new Jobs(jobsPath);adapter=new ProxmoxRequests(jobs,ledger,durable);const replayed=await run(store,first.id,adapter);
  const second=approved('aaaaaaaa-bbbb-cccc-dddd-000000000002',9201,'redis-two'),distinct=await run(store,second.id,adapter);
  const conflicting=approved('aaaaaaaa-bbbb-cccc-dddd-000000000003',9202,'unmanaged');guests.set(9202,{name:'unmanaged',description:'owned-by-someone-else',scsi0:'local-lvm:disk,size=16G'});const conflict=await run(store,conflicting.id,adapter);
  if(running.status!=='running'||stillRunning.status!=='running'||cloneCountWhileRunning!==1||completed.status!=='complete'||replayed.status!=='reused'||distinct.status!=='complete'||conflict.status!=='needs_attention'||writes.filter(w=>w.path.endsWith('/clone')).length!==2)throw Error('Unexpected Proxmox request replay result');
  return {source:'Actual local HTTPS transport and SQLite persistence; Proxmox state, SSH readiness and Redis installation are synthetic fixtures',running,stillRunning,cloneCountWhileRunning,completed,replayed,distinct,conflict,writes,guestCount:guests.size,installedServices:installed.size};
 }finally{await server.close();ledger.close();jobs.close();store.close();await rm(dir,{recursive:true,force:true});}
}
