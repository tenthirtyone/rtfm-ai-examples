import {open,readFile} from 'node:fs/promises';import type {Plan} from './planner.ts';import {Ledger} from './planner.ts';
export type Task={status:'running'|'stopped';exitstatus?:string};
export type Readiness={running:boolean;address:string|null;addressSource:string|null;hostIdentityVerified:boolean;sshConnected:boolean;cloudInitComplete:boolean};
export type Lab={preflight(plan:Plan):Promise<void>;clone(plan:Plan):Promise<string>;configure(plan:Plan):Promise<string|null>;resize(plan:Plan):Promise<string|null>;start(plan:Plan):Promise<string>;task(handle:string):Promise<Task>;ready(plan:Plan):Promise<Readiness>};
export type Event={stage:string;state:string;detail?:unknown};
export class Journal{
 path:string;constructor(path:string){this.path=path;}
 async begin(plan:Plan){const f=await open(this.path,'wx',0o600);try{await f.writeFile(JSON.stringify({stage:'job',state:'started',detail:plan})+'\n');await f.sync();}finally{await f.close();}}
 async append(event:Event){const f=await open(this.path,'a',0o600);try{await f.writeFile(JSON.stringify(event)+'\n');await f.sync();}finally{await f.close();}}
 async events():Promise<Event[]>{return (await readFile(this.path,'utf8')).trim().split('\n').map(line=>JSON.parse(line));}
}
export async function waitTask(lab:Lab,handle:string,journal:Journal,stage:string,polls=30,delay=()=>new Promise<void>(r=>setTimeout(r,1000))){
 for(let n=0;n<polls;n++){
  const status=await lab.task(handle);await journal.append({stage,state:'observed',detail:{handle,...status}});
  if(status.status==='stopped'){if(status.exitstatus!=='OK')throw Error(`${stage} task failed: ${status.exitstatus??'missing exit status'}`);return;}
  if(status.status!=='running')throw Error('Unknown task state');await delay();
 }
 throw Error(`${stage} observation timed out; task outcome remains unknown`);
}
export async function execute(plan:Plan,ledger:Ledger,lab:Lab,journal:Journal,options:{polls?:number;delay?:()=>Promise<void>}={}){
 ledger.requireApproval(plan);await lab.preflight(plan);await journal.begin(plan);
 const polls=options.polls??30,delay=options.delay??(()=>new Promise<void>(r=>setTimeout(r,1000)));
 try{
  for(const stage of ['clone','configure','resize','start'] as const){
   await journal.append({stage,state:'write-intent'});
   let handle:string|null;
   try{handle=await lab[stage](plan);}catch{await journal.append({stage,state:'write-outcome-unknown'});throw Error(`${stage} request failed or response was lost; inspect before retrying`);}
   if(handle!==null&&(typeof handle!=='string'||!handle.startsWith('UPID:'))){await journal.append({stage,state:'write-outcome-unknown'});throw Error('Invalid task handle; inspect before retrying');}
   if((stage==='clone'||stage==='start')&&!handle)throw Error('Missing required task handle; outcome unknown');
   await journal.append({stage,state:handle?'accepted':'completed',detail:{handle}});
   if(handle)await waitTask(lab,handle,journal,stage,polls,delay);
   await journal.append({stage,state:'verified-complete'});
  }
  for(let n=0;n<polls;n++){
   const evidence=await lab.ready(plan);await journal.append({stage:'readiness',state:'observed',detail:evidence});
   if(evidence.running&&evidence.address&&evidence.addressSource&&evidence.hostIdentityVerified&&evidence.sshConnected&&evidence.cloudInitComplete){await journal.append({stage:'job',state:'ready',detail:evidence});return evidence;}
   await delay();
  }
  throw Error('Guest readiness not established within observation window');
 }catch(error){await journal.append({stage:'job',state:'needs-inspection',detail:{message:(error as Error).message}});throw error;}
}
