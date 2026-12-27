import {mkdir,open,readFile,stat,writeFile} from 'node:fs/promises';import {join} from 'node:path';import {randomBytes} from 'node:crypto';import {health,type Endpoint} from './health.ts';
export type Ports={install(password:string):Promise<void>;bootId():Promise<string>;tunnel():Promise<{endpoint:Endpoint;close():Promise<void>}>};
export async function provisionService(planId:string,ports:Ports,dir='data/services'){
 if(!/^[a-f0-9-]{36}$/.test(planId))throw Error('Invalid plan ID');await mkdir(dir,{recursive:true,mode:0o700});
 const credentialReference=join(dir,planId+'.credential'),reportPath=join(dir,planId+'.json');const password=randomBytes(32).toString('hex');const f=await open(credentialReference,'wx',0o600);try{await f.writeFile(password+'\n');await f.sync();}finally{await f.close();}
 let phase='credential-created';const report:any={planId,recipe:'redis-v1',status:'partial',credentialReference};const save=()=>writeFile(reportPath,JSON.stringify({...report,phase},null,2)+'\n',{mode:0o600});await save();
 try{report.initialBootId=await ports.bootId();phase='install-intent';await save();await ports.install(password);phase='recipe-complete';await save();const channel=await ports.tunnel();try{report.health=await health(channel.endpoint,password);}finally{await channel.close();}phase='verified';report.status='ready';report.access='Redis on guest loopback via verified SSH tunnel; temporary health tunnel now closed';await save();return report;
 }catch{report.status='partial';report.error='Service not verified; inspect guest and retained report before retrying';await save();throw Error(report.error+'; report: '+reportPath);}
}
export async function verifyAfterReboot(planId:string,ports:Ports,dir='data/services'){
 if(!/^[a-f0-9-]{36}$/.test(planId))throw Error('Invalid plan ID');const path=join(dir,planId+'.json'),report=JSON.parse(await readFile(path,'utf8'));
 if(report.planId!==planId||report.status!=='ready'||!report.initialBootId)throw Error('Initial service verification required');const info=await stat(report.credentialReference);if((info.mode&0o077)!==0)throw Error('Credential permissions too broad');const password=(await readFile(report.credentialReference,'utf8')).trim();
 const currentBootId=await ports.bootId();if(currentBootId===report.initialBootId)throw Error('Guest boot ID unchanged; reboot not established');const channel=await ports.tunnel();let result;try{result=await health(channel.endpoint,password);}finally{await channel.close();}
 const evidence={planId,initialBootId:report.initialBootId,currentBootId,health:result,meaning:'Authenticated service check after observed guest boot identity changed'};await writeFile(join(dir,planId+'.reboot.json'),JSON.stringify(evidence,null,2)+'\n',{mode:0o600});return evidence;
}
