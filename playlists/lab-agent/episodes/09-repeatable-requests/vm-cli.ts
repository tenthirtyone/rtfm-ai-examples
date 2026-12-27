import {access,readFile,mkdir,open,stat} from 'node:fs/promises';import {randomBytes} from 'node:crypto';import {Requests,run} from './requests.ts';import {Ledger,type Plan} from './vm/planner.ts';import {Jobs} from './vm/jobs.ts';import {Proxmox} from './vm/api.ts';import {ProxmoxLab,type Settings} from './vm/proxmox.ts';import {DurableProxmox} from './vm/durable-proxmox.ts';import {redisService} from './vm/redis-service.ts';import {ProxmoxRequests} from './proxmox-requests.ts';import {recoverTask} from './vm/recovery.ts';
const [mode,registryPath,ledgerPath,id,bootstrapPath,reviewPath,...extra]=process.argv.slice(2);let store:Requests|undefined,ledger:Ledger|undefined,jobs:Jobs|undefined;
async function saveNew(path:string,text:string){const f=await open(path,'wx',0o600);try{await f.writeFile(text);await f.sync();}finally{await f.close();}}
try{
 if(!['register-approved','run-approved','recover-task'].includes(mode)||!registryPath||!ledgerPath||!id||extra.length||(mode==='register-approved'?(!!bootstrapPath||!!reviewPath):!bootstrapPath||(mode==='recover-task'?!reviewPath:!!reviewPath)))throw Error('Invalid command arguments');
 await access(ledgerPath);ledger=new Ledger(ledgerPath);const {plan}=ledger.get(id);ledger.requireApproval(plan);if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Invalid approved plan ID');
 if(mode!=='register-approved')await access(registryPath);store=new Requests(registryPath);
 const api=new Proxmox({origin:process.env.PROXMOX_ORIGIN??'',tokenId:process.env.PROXMOX_TOKEN_ID??'',tokenSecret:process.env.PROXMOX_TOKEN_SECRET??'',ca:process.env.PROXMOX_CA_FILE?await readFile(process.env.PROXMOX_CA_FILE,'utf8'):undefined});
 if(mode==='register-approved'){
  const inventory=await api.call('GET','/cluster/resources?type=vm');if(!Array.isArray(inventory)||inventory.some(v=>!Number.isSafeInteger(v.vmid)))throw Error('Invalid inventory');
  const spec={id,kind:'redis-vm' as const,target:plan.node,name:plan.name};store.register(spec,{start:plan.vmid,end:plan.vmid,occupied:inventory.map(v=>v.vmid)});store.approve(spec);console.log(JSON.stringify(store.get(id),null,2));
 }else{
  const request=store.get(id);if(!request.approved||request.spec.kind!=='redis-vm'||request.spec.target!==plan.node||request.spec.name!==plan.name||request.allocation.vmid!==plan.vmid)throw Error('Exact approved request/plan match required');
  await mkdir('data/vm',{recursive:true,mode:0o700});const settingsFile=`data/vm/${id}.settings.json`,credentialFile=`data/vm/${id}.credential`;
  let settings:Settings;
  try{settings=JSON.parse(await readFile(settingsFile,'utf8'));}catch(error){
   if((error as NodeJS.ErrnoException).code!=='ENOENT'||mode==='recover-task')throw error;
   const b=JSON.parse(await readFile(bootstrapPath,'utf8'));await access(b.guest.identityFile);await access(b.guest.knownHostsFile);const plans=(ledger.db.prepare('SELECT plan FROM plans').all() as {plan:string}[]).map(r=>JSON.parse(r.plan) as Plan);
   settings={guest:b.guest,publicKey:(await readFile(b.publicKeyFile,'utf8')).trim(),runnerId:b.runnerId,reserveMemoryMiB:b.reserveMemoryMiB,reserveDiskGiB:b.reserveDiskGiB,reservedMemoryMiB:plans.reduce((n,p)=>n+p.memoryMiB,0),reservedDiskGiB:plans.reduce((n,p)=>n+p.diskGiB,0)};
   new ProxmoxLab(api,plan.node,settings);await saveNew(settingsFile,JSON.stringify(settings,null,2)+'\n');await saveNew(credentialFile,randomBytes(32).toString('hex')+'\n');
  }
  if(((await stat(credentialFile)).mode&0o077)!==0||! /^[a-f0-9]{64}$/.test((await readFile(credentialFile,'utf8')).trim()))throw Error('Valid private service credential required');const lab=new ProxmoxLab(api,plan.node,settings),durable=new DurableProxmox(lab,redisService(lab,credentialFile));
  if(mode==='recover-task')await access('data/vm/jobs.sqlite');jobs=new Jobs('data/vm/jobs.sqlite');const adapter=new ProxmoxRequests(jobs,ledger,durable);
  let result;
  if(mode==='recover-task'){
   const token=store.claim(id);if(!token)throw Error('Executor busy');try{adapter.plan(request);const review=JSON.parse(await readFile(reviewPath,'utf8'));if(review.job!==id)throw Error('Review targets another job');result=await recoverTask(jobs,review,durable);}finally{store.release(id,token);}
  }else result=await run(store,id,adapter);
  console.log(JSON.stringify(result,null,2));if(result.status==='needs_attention')process.exitCode=2;
 }
}catch{console.error('VM request not completed. Inspect the retained request, executor claim, approved plan and durable job. No automatic cleanup or fresh allocation was performed.');process.exitCode=1;}finally{jobs?.close();store?.close();ledger?.close();}
