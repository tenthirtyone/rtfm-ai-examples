import {readFile,access} from 'node:fs/promises';
import {Jobs} from './jobs.ts';import {Proxmox} from './api.ts';import {ProxmoxRecovery} from './proxmox-recovery.ts';import {recoverTask} from './recovery.ts';
const [command,dbPath,reviewPath,...extra]=process.argv.slice(2);
try{
 if(command!=='--record-reviewed-task'||!dbPath||!reviewPath||extra.length)throw Error('Usage: node --env-file=.env recover-cli.ts --record-reviewed-task JOBS_DB REVIEW_JSON');
 await access(dbPath);const review=JSON.parse(await readFile(reviewPath,'utf8'));
 const api=new Proxmox({origin:process.env.PROXMOX_ORIGIN??'',tokenId:process.env.PROXMOX_TOKEN_ID??'',tokenSecret:process.env.PROXMOX_TOKEN_SECRET??'',ca:process.env.PROXMOX_CA_FILE?await readFile(process.env.PROXMOX_CA_FILE,'utf8'):undefined});
 const unverified=async()=>({complete:false,evidence:{reason:'This CLI only reconciles clone/start task receipts; resize additionally requires the full provisioning adapter'}});
 const reader=new ProxmoxRecovery(api,{configuration:unverified,service:unverified});
 const jobs=new Jobs(dbPath);try{const result=await recoverTask(jobs,review,reader);console.log(JSON.stringify({job:result.plan.id,status:result.status,step:review.stage},null,2));}finally{jobs.close();}
}catch{console.error('Recovery was not recorded. Check the review, job state, API access and ownership/task evidence. No VM operation was submitted.');process.exitCode=1;}
