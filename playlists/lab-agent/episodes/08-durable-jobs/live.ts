import {access,readFile,mkdir,open} from 'node:fs/promises';import {randomBytes} from 'node:crypto';
import {Ledger,type Plan as ProvisionPlan} from './planner.ts';import {Jobs,advance,type Plan} from './jobs.ts';import {Proxmox} from './api.ts';import {ProxmoxLab,type Settings} from './proxmox.ts';import {DurableProxmox} from './durable-proxmox.ts';import {redisService} from './redis-service.ts';import {recoverTask} from './recovery.ts';
const [mode,ledgerPath,id,extra,...rest]=process.argv.slice(2);let ledger:Ledger|undefined,jobs:Jobs|undefined;
async function saveNew(path:string,value:string){const f=await open(path,'wx',0o600);try{await f.writeFile(value);await f.sync();}finally{await f.close();}}
try{
 if(!['--begin-approved','--resume-approved','--recover-reviewed'].includes(mode)||!ledgerPath||!id||rest.length||(mode==='--resume-approved'?!!extra:!extra))throw Error('Usage: live.ts --begin-approved PLANS_DB ID BOOTSTRAP_JSON | --resume-approved PLANS_DB ID | --recover-reviewed PLANS_DB ID REVIEW_JSON');
 await access(ledgerPath);ledger=new Ledger(ledgerPath);const {plan}=ledger.get(id);ledger.requireApproval(plan);
 if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Invalid plan ID');
 const settingsPath=`data/${id}.settings.json`,credentialPath=`data/${id}.credential`;
 let settings:Settings;
 if(mode==='--begin-approved'){
  await mkdir('data',{recursive:true,mode:0o700});const b=JSON.parse(await readFile(extra,'utf8'));await access(b.guest.identityFile);await access(b.guest.knownHostsFile);
  const all=(ledger.db.prepare('SELECT plan FROM plans').all() as {plan:string}[]).map(r=>JSON.parse(r.plan) as ProvisionPlan);
  settings={guest:b.guest,publicKey:(await readFile(b.publicKeyFile,'utf8')).trim(),runnerId:b.runnerId,reserveMemoryMiB:b.reserveMemoryMiB,reserveDiskGiB:b.reserveDiskGiB,reservedMemoryMiB:all.reduce((n,p)=>n+p.memoryMiB,0),reservedDiskGiB:all.reduce((n,p)=>n+p.diskGiB,0)};
 }else{await access('data/jobs.sqlite');settings=JSON.parse(await readFile(settingsPath,'utf8'));}
 const api=new Proxmox({origin:process.env.PROXMOX_ORIGIN??'',tokenId:process.env.PROXMOX_TOKEN_ID??'',tokenSecret:process.env.PROXMOX_TOKEN_SECRET??'',ca:process.env.PROXMOX_CA_FILE?await readFile(process.env.PROXMOX_CA_FILE,'utf8'):undefined});
 const lab=new ProxmoxLab(api,plan.node,settings),adapter=new DurableProxmox(lab,redisService(lab,credentialPath));
 jobs=new Jobs('data/jobs.sqlite');
 if(mode==='--begin-approved'){
  await lab.preflight(plan);
  await saveNew(settingsPath,JSON.stringify(settings,null,2)+'\n');await saveNew(credentialPath,randomBytes(32).toString('hex')+'\n');
  jobs.create({id:plan.id,node:plan.node,vmid:plan.vmid,name:plan.name,provision:plan});
 }
 const stored:Plan=jobs.plan(id);if(JSON.stringify(stored.provision)!==JSON.stringify(plan))throw Error('Persisted plan differs from current exact approval');
 // Old four-step development databases must not silently skip disk preparation.
 if(!jobs.db.prepare('SELECT 1 FROM steps WHERE job=? AND stage=?').get(id,'resize'))throw Error('Old job format: inspect manually; no operation submitted');
 let result;
 if(mode==='--recover-reviewed'){const review=JSON.parse(await readFile(extra,'utf8'));if(review.job!==id)throw Error('Review targets another job');result=await recoverTask(jobs,review,adapter);}
 else result=await advance(jobs,id,adapter);
 console.log(JSON.stringify(result,null,2));
}catch{console.error('Job not completed. Inspect its retained journal, owned resource and local settings. Do not delete partial state or blindly repeat --begin-approved.');process.exitCode=1;}finally{jobs?.close();ledger?.close();}
