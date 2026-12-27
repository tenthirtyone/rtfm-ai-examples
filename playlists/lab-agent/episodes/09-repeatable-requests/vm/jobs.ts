import {DatabaseSync} from 'node:sqlite';import type {Plan as ProvisionPlan} from './planner.ts';
export const stages=['clone','configure','resize','start','guest-install'] as const;
export type Stage=typeof stages[number];export type Plan={id:string;node:string;vmid:number;name:string;provision?:ProvisionPlan};
export type Observation={state:'complete'|'running'|'needs_attention';task?:string;evidence:unknown;action?:string};
export type Adapter={prepare?(stage:Stage,plan:Plan):Promise<{evidence:unknown;action:string}|undefined>;submit(stage:Stage,plan:Plan):Promise<{task?:string}>;observe(stage:Stage,plan:Plan,task?:string):Promise<Observation>};
export class Jobs{
 db:DatabaseSync;
 constructor(path:string){this.db=new DatabaseSync(path);this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,plan TEXT NOT NULL); CREATE TABLE IF NOT EXISTS steps(job TEXT,stage TEXT,state TEXT NOT NULL,task TEXT,evidence TEXT,action TEXT,PRIMARY KEY(job,stage)); CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY,job TEXT,stage TEXT,state TEXT,detail TEXT);`);}
 close(){this.db.close();}
 create(plan:Plan){if(!/^[a-zA-Z0-9_-]+$/.test(plan.id)||!Number.isSafeInteger(plan.vmid)||plan.vmid<100||!plan.node||!plan.name)throw Error('Invalid resolved plan');this.db.exec('BEGIN IMMEDIATE');try{this.db.prepare('INSERT INTO jobs VALUES(?,?)').run(plan.id,JSON.stringify(plan));for(const stage of stages)this.db.prepare('INSERT INTO steps(job,stage,state) VALUES(?,?,?)').run(plan.id,stage,'queued');this.db.exec('COMMIT');}catch(error){this.db.exec('ROLLBACK');throw error;}}
 plan(id:string):Plan{const row=this.db.prepare('SELECT plan FROM jobs WHERE id=?').get(id) as {plan:string}|undefined;if(!row)throw Error('Job not found');return JSON.parse(row.plan);}
 step(id:string,stage:Stage){const r=this.db.prepare('SELECT * FROM steps WHERE job=? AND stage=?').get(id,stage) as any;if(!r)throw Error('Step not found');return r;}
 set(id:string,stage:Stage,state:string,task?:string,evidence?:unknown,action?:string){this.db.exec('BEGIN IMMEDIATE');try{this.db.prepare('UPDATE steps SET state=?,task=COALESCE(?,task),evidence=?,action=? WHERE job=? AND stage=?').run(state,task??null,evidence===undefined?null:JSON.stringify(evidence),action??null,id,stage);this.db.prepare('INSERT INTO events(job,stage,state,detail) VALUES(?,?,?,?)').run(id,stage,state,JSON.stringify({task,evidence,action}));this.db.exec('COMMIT');}catch(error){this.db.exec('ROLLBACK');throw error;}}
 summary(id:string){const plan=this.plan(id),steps=this.db.prepare('SELECT stage,state,task,evidence,action FROM steps WHERE job=? ORDER BY rowid').all(id);return {plan,steps,status:steps.every(s=>s.state==='complete')?'complete':steps.some(s=>s.state==='needs_attention')?'needs_attention':steps.some(s=>s.state==='running')?'running':'in_progress'};}
}
export async function advance(store:Jobs,id:string,adapter:Adapter){
 const plan=store.plan(id);
 for(const stage of stages){
  let step=store.step(id,stage);if(step.state==='complete')continue;
  if(step.state==='queued'){
   if(adapter.prepare){let wait;try{wait=await adapter.prepare(stage,plan);}catch{wait={evidence:{reason:'Readiness observation unavailable'},action:'Restore read access and resume; no submission attempted'};}if(wait){store.set(id,stage,'queued',undefined,wait.evidence,wait.action);break;}}
   store.set(id,stage,'intent',undefined,{node:plan.node,vmid:plan.vmid,ownerJob:plan.id});
   try{const receipt=await adapter.submit(stage,plan);store.set(id,stage,'submitted',receipt.task,{accepted:true});}catch{store.set(id,stage,'uncertain',undefined,{reason:'Submission failed or response unavailable'},'Inspect task and owned resource; do not resubmit');}
   step=store.step(id,stage);
  }
  let observation:Observation;
  try{observation=await adapter.observe(stage,plan,step.task??undefined);}catch{observation={state:'needs_attention',evidence:{reason:'Observation failed'},action:'Restore read access and observe this job again; do not resubmit'};}
  store.set(id,stage,observation.state,observation.task,observation.evidence,observation.action);
  if(observation.state!=='complete')break;
 }
 return store.summary(id);
}
