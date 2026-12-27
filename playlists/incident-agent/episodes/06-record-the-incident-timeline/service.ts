import {createServer} from 'node:http';
import type {AddressInfo} from 'node:net';
import {fork} from 'node:child_process';
import type {ChildProcess} from 'node:child_process';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
export type Scenario='configuration'|'dependency-outage'|'recurrence';
export async function createIncident(scenario:Scenario){
 const fixture=JSON.parse(await readFile(new URL('./fixtures/runbooks.json',import.meta.url),'utf8'));
 const directory=await mkdtemp(join(tmpdir(),'rtfm-incident-'));
 const configFile=join(directory,'checkout.json'),otherFile=join(directory,'catalog.json');
 await writeFile(configFile,JSON.stringify(fixture.currentConfig));await writeFile(otherFile,JSON.stringify(fixture.unrelatedService));
 let available=scenario!=='dependency-outage',revision=0,requests=0;
 const dependency=createServer((request,response)=>{
  requests++;const status=!available?503:request.url==='/inventory'?200:404;
  response.writeHead(status,{'Content-Type':'application/json'});response.end(JSON.stringify(status===200?{stock:12}:{error:status===503?'Inventory offline':'No such inventory route'}));
 });
 await new Promise<void>(resolve=>dependency.listen(0,'127.0.0.1',resolve));
 const dependencyUrl=`http://127.0.0.1:${(dependency.address() as AddressInfo).port}`;
 async function start(file:string){
  const env={...process.env};delete env.OPENAI_API_KEY;delete env.NODE_TEST_CONTEXT;
  const child=fork(new URL('./worker.ts',import.meta.url),[file,dependencyUrl],{execArgv:[],env,stdio:['ignore','ignore','pipe','ipc']});
  let stderr='';child.stderr?.on('data',chunk=>stderr+=chunk);
  const port=await new Promise<number>((resolve,reject)=>{
   const timer=setTimeout(()=>{child.kill();reject(Error('Worker startup timed out'));},5000);
   child.once('message',message=>{clearTimeout(timer);resolve((message as {port:number}).port);});
   child.once('error',error=>{clearTimeout(timer);reject(error);});
   child.once('exit',code=>{clearTimeout(timer);reject(Error(`Worker exited ${code}: ${stderr}`));});
  });
  return {child,url:`http://127.0.0.1:${port}`};
 }
 async function stop(child:ChildProcess){
  if(child.exitCode!==null)return;
  await new Promise<void>(resolve=>{child.once('exit',()=>resolve());child.kill('SIGTERM');});
 }
 async function get(url:string){const startedAt=new Date().toISOString(),response=await fetch(url,{signal:AbortSignal.timeout(3000)});return {startedAt,finishedAt:new Date().toISOString(),status:response.status,body:await response.json()};}
 const deployedAt=new Date().toISOString();
 let worker:Awaited<ReturnType<typeof start>>;
 try{worker=await start(configFile);}catch(error){await new Promise<void>(resolve=>dependency.close(()=>resolve()));await rm(directory,{recursive:true,force:true});throw error;}
 const initial=await get(worker.url+'/checkout');
 const deployment={id:'fixture-deploy-2',at:deployedAt,service:'checkout-demo',before:fixture.previousConfig,after:fixture.currentConfig,provenance:'Controlled fixture deployment metadata; timing alone is not causation'};
 const alert={service:'checkout-demo',window:{from:initial.startedAt,to:initial.finishedAt},symptom:'Checkout requests fail',suggestion:'Recent deployment or resource saturation may be involved',observed:initial};
 return {
  alert,deployment,runbooks:fixture.runbooks,
  revision:()=>revision,
  state:async()=>({revision,config:JSON.parse(await readFile(configFile,'utf8')),unrelated:JSON.parse(await readFile(otherFile,'utf8')),dependencyRequests:requests}),
  health:()=>get(worker.url+'/health'),
  logs:()=>get(worker.url+'/diagnostics'),
  journey:async()=>({...await get(worker.url+'/checkout'),revision}),
  dependency:()=>get(dependencyUrl+'/inventory'),
  comparePrevious:async()=>{
   const current=await get(worker.url+'/checkout'),probeFile=join(directory,'probe.json');await writeFile(probeFile,JSON.stringify(fixture.previousConfig));
   const probe=await start(probeFile);
   try{return {revision,current,previous:await get(probe.url+'/checkout'),scope:'Separate worker against the same dependency; active configuration is unchanged'};}finally{await stop(probe.child);}
  },
  recover:async(id:string)=>{
   if(!['restart','rollback-config'].includes(id))throw Error('Unknown runbook');
   const before=JSON.parse(await readFile(configFile,'utf8'));
   await stop(worker.child);
   if(id==='rollback-config')await writeFile(configFile,JSON.stringify(fixture.previousConfig));
   worker=await start(configFile);revision++;
   return {action:id,service:'checkout-demo',revision,before,after:JSON.parse(await readFile(configFile,'utf8')),health:await get(worker.url+'/health')};
  },
  observe:async()=>{
   const samples=[];
   for(let i=0;i<3;i++){
    if(i>0)await delay(50);
    // Explicit recurring-failure fixture: upstream becomes unavailable after one successful sample.
    if(scenario==='recurrence'&&revision>0&&i===1)available=false;
    samples.push({...await get(worker.url+'/checkout'),revision});
   }
   return {revision,requestedIntervalMs:50,samples,stable:samples.every(s=>s.status===200)};
  },
  close:async()=>{await stop(worker.child);await new Promise<void>(resolve=>dependency.close(()=>resolve()));await rm(directory,{recursive:true,force:true});}
 };
}
export type Incident=Awaited<ReturnType<typeof createIncident>>;
