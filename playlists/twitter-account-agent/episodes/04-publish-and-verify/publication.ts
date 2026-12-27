import {readFile,writeFile,rename,mkdir,open,unlink} from 'node:fs/promises';
import {dirname} from 'node:path';
import {randomUUID} from 'node:crypto';
import type {Api,Post} from './client.ts';
export type Item={id:string;accountId:string;username:string;text:string;sourceId:string;sourceVersion:number;sourceReference:string;dueAt:string};
export type RecordState={item:Item;status:'attempting'|'uncertain'|'accepted-unverified'|'verified';attemptedAt:string;postId?:string;post?:Post;url?:string;events:{at:string;action:string;detail:string}[]};
export function validate(item:Item){
 if(!item||['id','accountId','username','text','sourceId','sourceReference','dueAt'].some(k=>typeof item[k as keyof Item]!=='string'||!(item[k as keyof Item] as string).trim())||!Number.isInteger(item.sourceVersion)||item.sourceVersion<1||!Number.isFinite(Date.parse(item.dueAt)))throw Error('Invalid queued publication item');
 // This lesson deliberately supports short ASCII text without URL transformation.
 if(!/^[\x20-\x7e\n]+$/.test(item.text)||item.text.length>280||/https?:\/\//i.test(item.text))throw Error('This lesson supports at most 280 ASCII characters without URLs; URL/media handling needs a separate verification contract');
}
export async function readState(path:string):Promise<RecordState|undefined>{try{return JSON.parse(await readFile(path,'utf8'));}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return undefined;throw e;}}
async function save(path:string,state:RecordState){const temporary=path+'.'+randomUUID()+'.tmp';const handle=await open(temporary,'wx',0o600);try{await handle.writeFile(JSON.stringify(state,null,2)+'\n');await handle.sync();}finally{await handle.close();}await rename(temporary,path);}
async function lock<T>(path:string,fn:()=>Promise<T>){await mkdir(dirname(path),{recursive:true});const file=await open(path+'.lock','wx',0o600);try{return await fn();}finally{await file.close();await unlink(path+'.lock');}}
function event(state:RecordState,action:string,detail:string){state.events.push({at:new Date().toISOString(),action,detail});}
export async function publish(path:string,item:Item,api:Api,authorizedItemId:string){return lock(path,async()=>{
 validate(item);if(authorizedItemId!==item.id)throw Error('Explicit authorization must name this queued item');
 let state=await readState(path);
 if(state){if(JSON.stringify(state.item)!==JSON.stringify(item))throw Error('Saved publication belongs to different item content');return state;}
 if(Date.now()<Date.parse(item.dueAt))throw Error('Queued item is not due');
 const identity=await api.me();if(identity.id!==item.accountId||identity.username.toLowerCase()!==item.username.toLowerCase())throw Error('Connected account mismatch');
 state={item:structuredClone(item),status:'attempting',attemptedAt:new Date().toISOString(),events:[]};event(state,'attempt','Identity verified; recording intent before POST');await save(path,state);
 try{const receipt=await api.create(item.text);state.postId=receipt.id;state.status='accepted-unverified';event(state,'receipt','Post ID received; lookup still required');}
 catch{state.status='uncertain';event(state,'uncertain','Publish response did not establish an outcome; do not retry automatically');}
 await save(path,state);return state;
 });}
export async function verify(path:string,api:Api,candidateId?:string){return lock(path,async()=>{
 const state=await readState(path);if(!state)throw Error('No publication attempt to verify');
 if(state.status==='verified'){if(candidateId&&candidateId!==state.postId)throw Error('Already verified against a different post');return state;}
 const id=state.postId??candidateId;if(!id)throw Error('No returned ID; provide an independently found candidate ID for reconciliation');
 if(state.postId&&candidateId&&candidateId!==state.postId)throw Error('Candidate conflicts with returned ID');
 let post:Post;try{post=await api.get(id);}catch{event(state,'lookup-unresolved','Post lookup failed; publication remains unresolved');await save(path,state);return state;}
 const created=Date.parse(post.created_at),attempt=Date.parse(state.attemptedAt);
 if(post.id!==id||post.author_id!==state.item.accountId||post.text!==state.item.text||!Number.isFinite(created)||created<attempt-1000||created>attempt+300_000||created>Date.now()+1000){event(state,'lookup-mismatch','ID, author, exact text or attempt time does not match');await save(path,state);return state;}
 state.status='verified';state.postId=id;state.post=post;state.url=`https://x.com/${state.item.username}/status/${id}`;event(state,'verified',candidateId?'Operator-supplied candidate matches account, text and attempt window':'Returned post matches account, text and attempt window');await save(path,state);return state;
 });}
