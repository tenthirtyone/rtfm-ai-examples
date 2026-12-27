import {mkdtemp,mkdir,writeFile,readFile,rename,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {spawn,execFile} from 'node:child_process';import {promisify} from 'node:util';import {once} from 'node:events';
import {fixture} from '../09-repeatable-requests/vm/tls-fixture.ts';import {Ledger,type Plan} from '../09-repeatable-requests/vm/planner.ts';import {Requests} from '../09-repeatable-requests/requests.ts';import {localCluster} from '../09-repeatable-requests/local.ts';
import {call} from './cli.ts';import {backup,restore} from './snapshot.ts';import {sshFixture} from './ssh-fixture.ts';
const review={previousRunnerStopped:true,reconciled:true,reviewedBy:'local-acceptance',basis:'Owned test processes only; fixture VM inventory and retained tasks inspected'};
const delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function until(check:()=>Promise<boolean>){for(let n=0;n<600;n++){if(await check())return;await delay(50);}throw Error('Acceptance observation timed out');}
export async function acceptance(){
 const root=await mkdtemp(join(tmpdir(),'rtfm-operations-')),stateDir=join(root,'state'),configDir=join(root,'config'),bin=join(configDir,'bin');for(const d of [stateDir,configDir,bin])await mkdir(d,{mode:0o700});
 const pg=await localCluster(),ssh=await sshFixture(bin);let guest:any=null,done=false;const writes:string[]=[];
 const api=await fixture({handler:async(req,res)=>{let text='';for await(const c of req)text+=c;const values=Object.fromEntries(new URLSearchParams(text)),path=req.url!.replace('/api2/json','');let data:any;
  if(req.method!=='GET')writes.push(`${req.method} ${path}`);
  if(path==='/cluster/resources?type=vm')data=[{vmid:9000,node:'pve',type:'qemu'},{vmid:9100,node:'pve',type:'qemu'},...(guest?[{vmid:9200,node:'pve',type:'qemu',name:'operations-demo'}]:[])];
  else if(path.endsWith('/9000/config'))data={template:1,scsi0:'local-lvm:base,size=8G',ide2:'local-lvm:cloudinit'};
  else if(path==='/nodes/pve/status')data={memory:{free:64*1024**3}};
  else if(path.includes('/storage/'))data={active:1,avail:200*1024**3};
  else if(path.endsWith('/network'))data=[{iface:'vmbr0',active:1}];
  else if(path.endsWith('/clone')){guest={name:values.name,description:values.description,scsi0:'local-lvm:disk,size=8G'};data='UPID:pve:00001234:00005678:12345678:qmclone:9000:demo@pve:';}
  else if(path.includes('/tasks/'))data=done?{status:'stopped',exitstatus:'OK'}:{status:'running'};
  else if(path.endsWith('/9200/config')){if(req.method==='PUT'){Object.assign(guest,values);data=null;}else data=guest;}
  else if(path.endsWith('/resize')){guest.scsi0='local-lvm:disk,size='+values.size;data='UPID:pve:00001234:00005678:12345678:resize:9200:demo@pve:';}
  else if(path.endsWith('/status/start'))data='UPID:pve:00001234:00005678:12345678:qmstart:9200:demo@pve:';
  else if(path.endsWith('/status/current'))data={status:'running'};
  else if(path.endsWith('/agent/network-get-interfaces'))data={result:[{name:'eth0','ip-addresses':[{'ip-address':'192.0.2.25'}]}]};
  else{res.writeHead(404);res.end();return;}res.setHeader('content-type','application/json');res.end(JSON.stringify({data}));
 }});
 let child:ReturnType<typeof spawn>|undefined;const socket=join(stateDir,'control.sock'),snapshots:Record<string,unknown>={};
 try{
  const p:Plan={id:'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',service:'redis',node:'pve',storage:'local-lvm',bridge:'vmbr0',templateId:9000,vmid:9200,name:'operations-demo',cores:2,memoryMiB:2048,diskGiB:16,network:'dhcp',defaultsUsed:[],inventoryAt:new Date().toISOString(),inventorySource:'fictional local HTTPS fixture'};
  const c={stateDir,plansDb:join(stateDir,'plans.sqlite'),bootstrap:join(configDir,'bootstrap.json'),postgresTarget:join(configDir,'postgres-target.json')},configPath=join(configDir,'config.json'),registry=join(stateDir,'requests.sqlite');
  await writeFile(configPath,JSON.stringify(c));const ledger=new Ledger(c.plansDb);ledger.db.prepare('INSERT INTO plans VALUES(?,?,?,?,?)').run(p.id,p.vmid,p.name,JSON.stringify(p),JSON.stringify(p));ledger.close();
  const identityFile=join(configDir,'guest.key'),knownHostsFile=join(configDir,'known-hosts'),publicKeyFile=join(configDir,'guest.pub'),ca=join(configDir,'ca.pem');await writeFile(identityFile,'fixture only');await writeFile(knownHostsFile,'fixture only');await writeFile(publicKeyFile,'ssh-ed25519 AAAAtest fixture');await writeFile(ca,api.ca);await writeFile(c.bootstrap,JSON.stringify({runnerId:9100,reserveMemoryMiB:12288,reserveDiskGiB:16,publicKeyFile,guest:{user:'lab',identityFile,knownHostsFile}}));
  const credentialFile=join(configDir,'provisioner.credential');await writeFile(credentialFile,pg.target.password,{mode:0o600});await writeFile(c.postgresTarget,JSON.stringify({...pg.target,password:undefined,credentialFile}));
  const env={...process.env,NODE_BIN:process.execPath,PATH:bin+':'+process.env.PATH,PROXMOX_ORIGIN:api.origin,PROXMOX_TOKEN_ID:'demo@pve!inventory',PROXMOX_TOKEN_SECRET:'fixture-only',PROXMOX_CA_FILE:ca};
  const run=promisify(execFile),vm=new URL('../09-repeatable-requests/vm-cli.ts',import.meta.url).pathname;
  await run(process.execPath,[vm,'register-approved',registry,c.plansDb,p.id],{cwd:stateDir,env});
  const requests=new Requests(registry),spec={id:'operations-postgres',kind:'postgres-database' as const,target:pg.target.id,name:'operations_notes',role:'operations_app'};requests.register(spec);requests.approve(spec);requests.close();
  const start=async()=>{child=spawn('/bin/sh',[new URL('./runner.sh',import.meta.url).pathname,configPath],{env,stdio:'ignore'});await until(async()=>{if(child!.exitCode!==null)throw Error('Runner exited');try{return (await call(socket,'status')).paused===true;}catch{return false;}});};
  const stop=async()=>{if(!child)return;const ended=once(child,'close');child.kill('SIGTERM');await ended;child=undefined;};
  const drain=async()=>{await call(socket,'pause');await until(async()=>!(await call(socket,'status')).executing);};
  await start();await call(socket,'enqueue',{id:p.id});await call(socket,'resume',review);await until(async()=>(await call(socket,'status')).work[0]?.state==='running');await drain();snapshots.beforeRestart=await call(socket,'status');await stop();
  await start();snapshots.afterRestart=await call(socket,'status');done=true;await call(socket,'resume',review);await until(async()=>(await call(socket,'status')).work[0]?.state==='complete');
  await call(socket,'enqueue',{id:spec.id});await until(async()=>(await call(socket,'status')).work[1]?.state==='complete');await drain();snapshots.beforeBackup=await call(socket,'status');await stop();
  const saved=join(root,'backup');await backup(configDir,stateDir,saved);await rename(stateDir,join(root,'retired-state'));await rename(configDir,join(root,'retired-config'));await mkdir(stateDir,{mode:0o700});await mkdir(configDir,{mode:0o700});await restore(saved,configDir,stateDir);
  // The test SSH shim is an executable fixture, not production configuration.
  const {chmod}=await import('node:fs/promises');await chmod(join(bin,'ssh'),0o700);
  await start();snapshots.afterRestore=await call(socket,'status');await stop();
  const vmReplay=JSON.parse((await run(process.execPath,[vm,'run-approved',registry,c.plansDb,p.id,c.bootstrap],{cwd:stateDir,env})).stdout);
  const pgCli=new URL('../09-repeatable-requests/postgres-cli.ts',import.meta.url).pathname,pgReplay=JSON.parse((await run(process.execPath,[pgCli,'run',registry,spec.id,c.postgresTarget],{cwd:stateDir,env})).stdout);
  const r=new Requests(registry);const receipts=[r.get(p.id),r.get(spec.id)].map(x=>({id:x.spec.id,state:x.state,evidence:x.receipt}));const intents=r.db.prepare("SELECT job,count(*) AS count FROM events WHERE state='intent' GROUP BY job").all();r.close();
  return {source:'Actual local service processes, Unix-socket CLI, HTTPS, SQLite, Redis and PostgreSQL; VM inventory, guest installation and SSH are simulated',versions:{redis:ssh.redis!.version,postgres:pg.version},snapshots,proxmoxWrites:writes,recipeSubmissions:ssh.installs,intents,receipts,replay:{redis:vmReplay.status,postgres:pgReplay.status},restore:'Same absolute paths, original process stopped, restored queue paused; local resources rechecked without new submissions'};
 }finally{if(child&&child.exitCode===null){const ended=once(child,'close');child.kill('SIGTERM');await ended;}await api.close();await ssh.close();await pg.close();await rm(root,{recursive:true,force:true});}
}
