import {access,readFile,mkdir,writeFile} from 'node:fs/promises';import {Ledger,type Plan} from './planner.ts';import {Proxmox} from './api.ts';import {ProxmoxLab,type Settings} from './proxmox.ts';import {execute,Journal} from './workflow.ts';import {provisionService,verifyAfterReboot,type Ports} from './service.ts';import * as remote from './ssh-service.ts';
let ledger:Ledger|undefined;
try{
 const [mode,dbPath,planId,settingsPath]=process.argv.slice(2);if(!['--execute-approved','--verify-after-reboot'].includes(mode)||!dbPath||!planId||!settingsPath||process.argv.length!==6)throw Error('Usage: node --env-file=.env live.ts MODE DB_PATH PLAN_ID SETTINGS_JSON');
 if(!process.env.PVE_URL||!process.env.PVE_TOKEN_ID||!process.env.PVE_TOKEN_SECRET)throw Error('Set Proxmox URL and token credentials');
 await access(dbPath);ledger=new Ledger(dbPath);const {plan}=ledger.get(planId);ledger.requireApproval(plan);
 const bootstrap=JSON.parse(await readFile(settingsPath,'utf8'));await access(bootstrap.guest.identityFile);await access(bootstrap.guest.knownHostsFile);
 const publicKey=(await readFile(bootstrap.publicKeyFile,'utf8')).trim();const reserved=(ledger.db.prepare('SELECT plan FROM plans').all() as {plan:string}[]).map(r=>JSON.parse(r.plan) as Plan);
 const settings:Settings={guest:bootstrap.guest,publicKey,runnerId:bootstrap.runnerId,reserveMemoryMiB:bootstrap.reserveMemoryMiB,reserveDiskGiB:bootstrap.reserveDiskGiB,reservedMemoryMiB:reserved.reduce((n,p)=>n+p.memoryMiB,0),reservedDiskGiB:reserved.reduce((n,p)=>n+p.diskGiB,0)};
 const ca=process.env.PVE_CA_FILE?await readFile(process.env.PVE_CA_FILE,'utf8'):undefined;
 const lab=new ProxmoxLab(new Proxmox({origin:process.env.PVE_URL,tokenId:process.env.PVE_TOKEN_ID,tokenSecret:process.env.PVE_TOKEN_SECRET,ca}),plan.node,settings);
 let ready;
 if(mode==='--execute-approved'){
  await mkdir('data/jobs',{recursive:true});await writeFile(`data/jobs/${plan.id}.bootstrap.json`,JSON.stringify({planId:plan.id,...settings},null,2)+'\n',{flag:'wx',mode:0o600});
  ready=await execute(plan,ledger,lab,new Journal(`data/jobs/${plan.id}.jsonl`),{polls:60});
 }else ready=await lab.ready(plan);
 if(!ready.address||!ready.hostIdentityVerified||!ready.sshConnected||!ready.cloudInitComplete)throw Error('Verified guest readiness required');
 const address=ready.address,alias=`rtfm-${plan.id}`;
 const ports:Ports={bootId:()=>remote.bootId(address,alias,settings.guest),install:password=>remote.install(address,alias,settings.guest,password),tunnel:()=>remote.tunnel(address,alias,settings.guest)};
 const result=mode==='--execute-approved'?await provisionService(plan.id,ports):await verifyAfterReboot(plan.id,ports);
 console.log(JSON.stringify({...result,access:{guestAddress:address,hostKeyAlias:alias,redisBind:'127.0.0.1:6379',transport:'Verified SSH tunnel; no public Redis listener'}},null,2));
}catch(error){console.error((error as Error).message);process.exitCode=1;}finally{ledger?.close();}
