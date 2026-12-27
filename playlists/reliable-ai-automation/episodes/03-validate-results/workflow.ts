import { mkdir,readFile,writeFile,rename,readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { RequestFailure } from './errors.ts';
export { RequestFailure } from './errors.ts';
import { validate,type Ticket,type Classification } from './classifier.ts';
export function route(c:Classification):string {return c.category==='billing'?'accounts':c.category==='bug'?'engineering':'support';}
export async function retry<T>(operation:()=>Promise<T>,log:(s:string)=>void,maxAttempts=3):Promise<T> {
 for(let attempt=1;attempt<=maxAttempts;attempt++) {
  log(`ATTEMPT  ${attempt}`);
  try{return await operation();}
  catch(e) {
   const transient=e instanceof RequestFailure&&[429,502,503,504].includes(e.status);
   if(!transient||attempt===maxAttempts)throw e;
   log(`RETRY  transient status ${(e as RequestFailure).status}`);
   await new Promise(resolve=>setTimeout(resolve,25*2**(attempt-1)));
  }
 }
 throw Error('Unreachable retry state');
}
type State={ticket:Ticket;classification?:Classification;stage:'received'|'classified'|'awaiting_review'|'complete';approved:boolean};
export async function processTicket(ticket:Ticket,dir:string,options:{classify:(t:Ticket)=>Promise<Classification>;approve?:boolean;crashAfterDelivery?:boolean;log?:(s:string)=>void}) {
 if(!/^T\d+$/.test(ticket.id))throw Error('Invalid ticket ID');
 await mkdir(dir,{recursive:true});await mkdir(join(dir,'outbox'),{recursive:true});
 const file=join(dir,ticket.id+'.json'),log=options.log??console.log,runId=randomUUID();let state:State;
 try{state=JSON.parse(await readFile(file,'utf8'));if(JSON.stringify(state.ticket)!==JSON.stringify(ticket))throw Error('Ticket ID reused with different content');}
 catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;state={ticket,stage:'received',approved:false};}
 async function save(){await writeFile(file+'.tmp',JSON.stringify(state,null,2)+'\n');await rename(file+'.tmp',file);}
 async function event(message:string){log(`${ticket.id}  ${message}`);const {appendFile}=await import('node:fs/promises');await appendFile(join(dir,'events.jsonl'),JSON.stringify({runId,ticket:ticket.id,event:message})+'\n');}
 if(state.stage==='complete'){await event('ALREADY COMPLETE / no new action');return state;}
 await save();await event('START '+state.stage);
 if(!state.classification){state.classification=validate(await options.classify(ticket));state.stage='classified';await save();await event('CLASSIFIED '+state.classification.category);}
 else await event('REUSE saved classification');
 if(options.approve){state.approved=true;await save();await event('APPROVED by explicit caller selection');}
 if(state.classification.needsReview&&!state.approved){state.stage='awaiting_review';await save();await event('PAUSED / needs review');return state;}
 const destination=route(state.classification);const action={ticket:ticket.id,destination,summary:state.classification.summary};
 // This is a local outbox entry, not a sent email or external ticket update.
 try{await writeFile(join(dir,'outbox',ticket.id+'.json'),JSON.stringify(action,null,2)+'\n',{flag:'wx'});await event('OUTBOX CREATED '+destination);}
 catch(e){if((e as NodeJS.ErrnoException).code!=='EEXIST')throw e;const existing=JSON.parse(await readFile(join(dir,'outbox',ticket.id+'.json'),'utf8'));if(JSON.stringify(existing)!==JSON.stringify(action))throw Error('Conflicting existing outbox action');await event('OUTBOX EXISTS / no duplicate');}
 if(options.crashAfterDelivery){await event('SIMULATED STOP before completion checkpoint');throw Error('SIMULATED_CRASH');}
 state.stage='complete';await save();await event('COMPLETE');return state;
}
export async function outboxCount(dir:string){try{return (await readdir(join(dir,'outbox'))).length;}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return 0;throw e;}}
export async function batch<T>(items:T[],limit:number,worker:(item:T)=>Promise<void>) {
 if(!Number.isInteger(limit)||limit<1)throw Error('Invalid concurrency');
 let cursor=0,active=0,peak=0;const outcomes:{index:number;status:'complete'|'failed';error?:string}[]=[];
 await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{
  while(cursor<items.length){const index=cursor++;active++;peak=Math.max(peak,active);
   try{await worker(items[index]);outcomes.push({index,status:'complete'});}catch(e){outcomes.push({index,status:'failed',error:(e as Error).message});}finally{active--;}
  }
 }));return {peak,outcomes:outcomes.sort((a,b)=>a.index-b.index)};
}
