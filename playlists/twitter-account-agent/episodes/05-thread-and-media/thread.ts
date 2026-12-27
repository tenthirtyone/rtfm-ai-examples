import {readFile,open,rename,mkdir,unlink} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import type {Api,Upload,Post} from './client.ts';
export type Plan={id:string;accountId:string;username:string;source:{id:string;version:number;reference:string};media:{file:string;sha256:string;original:string;meaning:string};segments:{text:string;evidence:string}[]};
export type Segment={status:'attempting'|'uncertain'|'accepted-unverified'|'verified';attemptedAt:string;id?:string;post?:Post};
export type State={plan:Plan;media:{status:'attempting'|'uncertain'|'ready';receipt?:Upload;uploadedAt:string};segments:Segment[];events:{at:string;detail:string}[]};
export async function read(path:string):Promise<State|undefined>{try{return JSON.parse(await readFile(path,'utf8'));}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return undefined;throw e;}}
async function save(path:string,state:State){const tmp=path+'.'+randomUUID()+'.tmp',f=await open(tmp,'wx',0o600);try{await f.writeFile(JSON.stringify(state,null,2)+'\n');await f.sync();}finally{await f.close();}await rename(tmp,path);}
function event(s:State,detail:string){s.events.push({at:new Date().toISOString(),detail});}
export async function prepare(planPath:string){const plan:Plan=JSON.parse(await readFile(planPath,'utf8'));if(!plan.id||!plan.accountId||!plan.username||!plan.source?.reference||!Number.isInteger(plan.source.version)||plan.source.version<1||plan.segments.length<2||plan.segments.length>5||plan.segments.some(s=>!s.evidence||!s.text||s.text.length>280||!/^[\x20-\x7e\n]+$/.test(s.text)||/https?:\/\//i.test(s.text)))throw Error('Invalid short ASCII thread plan');const bytes=await readFile(resolve(dirname(planPath),plan.media.file));if(bytes.length>5_000_000||bytes.length<24||bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||bytes.subarray(12,16).toString()!=='IHDR')throw Error('Expected PNG below 5 MB');const sha256=createHash('sha256').update(bytes).digest('hex');if(sha256!==plan.media.sha256)throw Error('Selected media differs from reviewed source');return {plan,bytes,mediaEvidence:{sha256,bytes:bytes.length,width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20),source:plan.media.original,meaning:plan.media.meaning}};}
export async function advance(planPath:string,statePath:string,api:Api,authorization:string,candidates:Record<string,string>={},limit=5){
 const prepared=await prepare(planPath),{plan,bytes}=prepared;if(authorization!==plan.id)throw Error('Authorization must name the reviewed thread');
 await mkdir(dirname(statePath),{recursive:true});const lock=await open(statePath+'.lock','wx',0o600);
 try{
  let state=await read(statePath);if(state&&JSON.stringify(state.plan)!==JSON.stringify(plan))throw Error('Thread plan changed after publication started');
  const who=await api.me();if(who.id!==plan.accountId||who.username.toLowerCase()!==plan.username.toLowerCase())throw Error('Connected account mismatch');
  if(!state){state={plan:structuredClone(plan),media:{status:'attempting',uploadedAt:new Date().toISOString()},segments:[],events:[]};event(state,'Media intent saved before upload');await save(statePath,state);
   try{state.media.receipt=await api.upload(bytes);state.media.status='ready';event(state,'Media receipt saved with reviewed source fingerprint');}catch{state.media.status='uncertain';event(state,'Media outcome unresolved; no post attempted');}await save(statePath,state);
  }
  if(state.media.status!=='ready'||!state.media.receipt)return {state,prepared:prepared.mediaEvidence,complete:false};
  let created=0;
  for(let i=0;i<plan.segments.length;i++){
   const parent=i?state.segments[i-1]?.id:undefined;let s=state.segments[i];
   if(i&&state.segments[i-1]?.status!=='verified')break;
   if(!s){
    if(created>=limit)break;
    if(i===0&&Date.now()>=Date.parse(state.media.uploadedAt)+state.media.receipt.expires_after_secs*1000){event(state,'Media expired before root post; stop for review');await save(statePath,state);break;}
    s={status:'attempting',attemptedAt:new Date().toISOString()};state.segments.push(s);event(state,`Segment ${i+1} intent recorded`);await save(statePath,state);
    try{s.id=(await api.create(plan.segments[i].text,parent,i===0?state.media.receipt.id:undefined)).id;s.status='accepted-unverified';}catch{s.status='uncertain';event(state,`Segment ${i+1} response uncertain; later segments blocked`);}created++;await save(statePath,state);
   }
   const id=s.id??candidates[String(i)];if(!id){event(state,`Segment ${i+1} needs independently found candidate ID`);await save(statePath,state);break;}
   if(s.id&&candidates[String(i)]&&s.id!==candidates[String(i)])throw Error('Candidate conflicts with saved segment identity');
   let post:Post;try{post=await api.get(id);}catch{event(state,`Segment ${i+1} lookup unresolved`);s.status='accepted-unverified';await save(statePath,state);break;}
   const reply=post.referenced_tweets?.filter(r=>r.type==='replied_to').map(r=>r.id)??[],media=post.attachments?.media_keys??[],createdAt=Date.parse(post.created_at),attempt=Date.parse(s.attemptedAt);
   const matches=post.id===id&&post.author_id===plan.accountId&&post.text===plan.segments[i].text&&Number.isFinite(createdAt)&&createdAt>=attempt-1000&&createdAt<=attempt+300000&&createdAt<=Date.now()+1000&&JSON.stringify(reply)===JSON.stringify(parent?[parent]:[])&&post.conversation_id===(i?state.segments[0].id:id)&&JSON.stringify(media)===JSON.stringify(i===0?[state.media.receipt.media_key]:[]);
   if(!matches){s.status='accepted-unverified';event(state,`Segment ${i+1} text, author, time, parent, conversation or media mismatch`);await save(statePath,state);break;}
   s.id=id;s.post=post;s.status='verified';event(state,`Segment ${i+1} verified`);await save(statePath,state);
  }
  return {state,prepared:prepared.mediaEvidence,complete:state.segments.length===plan.segments.length&&state.segments.every(s=>s.status==='verified')};
 }finally{await lock.close();await unlink(statePath+'.lock');}
}
