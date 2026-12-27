import {access,readFile,mkdir,writeFile} from 'node:fs/promises';import {Ledger,type Plan} from './planner.ts';import {Proxmox} from './api.ts';import {ProxmoxLab,type Settings} from './proxmox.ts';import {execute,Journal} from './workflow.ts';
let ledger:Ledger|undefined;
try{
 const [flag,dbPath,planId,settingsPath]=process.argv.slice(2);if(flag!=='--execute-approved'||!dbPath||!planId||!settingsPath||process.argv.length!==6)throw Error('Usage: node --env-file=.env live.ts --execute-approved DB_PATH PLAN_ID SETTINGS_JSON');
 if(!process.env.PVE_URL||!process.env.PVE_TOKEN_ID||!process.env.PVE_TOKEN_SECRET)throw Error('Set PVE_URL, PVE_TOKEN_ID and PVE_TOKEN_SECRET');
 await access(dbPath);ledger=new Ledger(dbPath);const {plan}=ledger.get(planId);ledger.requireApproval(plan);
 const bootstrap=JSON.parse(await readFile(settingsPath,'utf8'));
 await access(bootstrap.guest.identityFile);await access(bootstrap.guest.knownHostsFile);
 const publicKey=(await readFile(bootstrap.publicKeyFile,'utf8')).trim();
 const reserved=(ledger.db.prepare('SELECT plan FROM plans').all() as {plan:string}[]).map(r=>JSON.parse(r.plan) as Plan);
 const settings:Settings={guest:bootstrap.guest,publicKey,runnerId:bootstrap.runnerId,reserveMemoryMiB:bootstrap.reserveMemoryMiB,reserveDiskGiB:bootstrap.reserveDiskGiB,reservedMemoryMiB:reserved.reduce((n,p)=>n+p.memoryMiB,0),reservedDiskGiB:reserved.reduce((n,p)=>n+p.diskGiB,0)};
 const ca=process.env.PVE_CA_FILE?await readFile(process.env.PVE_CA_FILE,'utf8'):undefined;
 const api=new Proxmox({origin:process.env.PVE_URL,tokenId:process.env.PVE_TOKEN_ID,tokenSecret:process.env.PVE_TOKEN_SECRET,ca,timeoutMs:10000});
 const lab=new ProxmoxLab(api,plan.node,settings);await mkdir('data/jobs',{recursive:true});
 const journal=new Journal(`data/jobs/${plan.id}.jsonl`);
 await writeFile(`data/jobs/${plan.id}.bootstrap.json`,JSON.stringify({planId:plan.id,...settings},null,2)+'\n',{flag:'wx',mode:0o600});
 console.log('Executing approved plan:',plan.id,'Bootstrap identity:',settings.guest.user,'Host alias:','rtfm-'+plan.id);
 console.log('Task/readiness evidence will be retained in',journal.path);
 const ready=await execute(plan,ledger,lab,journal,{polls:60});console.log(JSON.stringify(ready,null,2));
}catch(error){console.error((error as Error).message);process.exitCode=1;}finally{ledger?.close();}
