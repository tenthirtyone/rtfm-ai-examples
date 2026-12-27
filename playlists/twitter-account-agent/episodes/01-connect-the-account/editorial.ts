import {readFile} from 'node:fs/promises';
import type {Identity} from './client.ts';
export type Account={provenance:string;expectedUsername:string;expectedId:string;declaredScopes:string[];permittedActions:string[];voice:{style:string;hooks:Record<string,string>;avoid:string[]};schedule:{timeZone:string;slots:string[];maxPerDay:number};note:string};
export type Source={id:string;version:number;title:string;status:string;reference:string;url:string;releaseAt:string;claims:{id:string;text:string;evidence:string}[]};
export type Candidate={id:string;sourceId:string;version:number;purpose:string;hook:string;claimIds:string[]};
export type Draft=Candidate&{text:string;link:string;evidence:{claimId:string;sourceReference:string;excerpt:string}[]};
export type Published={id:string;sourceId:string;version:number;purpose:string;claimIds:string[];text:string;publishedAt:string};
export type Material={provenance:string;sources:Source[];candidates:Candidate[];published:Published[];releaseChange:{sourceId:string;releaseAt:string}};
export async function load(){return {account:JSON.parse(await readFile(new URL('./fixtures/account.json',import.meta.url),'utf8')) as Account,material:JSON.parse(await readFile(new URL('./fixtures/material.json',import.meta.url),'utf8')) as Material};}
export function verifyIdentity(identity:Identity,account:Account,mode:'fixture'|'live'){
 if(identity.username.toLowerCase()!==account.expectedUsername.toLowerCase()||identity.id!==account.expectedId)throw Error('Connected account does not match configured username and stable account ID');
 return {mode,identity,identityRead:{status:'verified',evidence:'Successful GET /2/users/me'},configuredPreferences:account,capabilities:{postRead:{declared:account.declaredScopes.includes('tweet.read'),verified:false},postWrite:{declared:account.declaredScopes.includes('tweet.write'),verified:false},reason:'Scope names are operator-supplied metadata. Identity lookup does not verify posting access, plan entitlement, rate limits or endpoint-specific eligibility.'}};
}
export function draft(candidate:Candidate,sources:Source[],account:Account):Draft{
 const source=sources.find(s=>s.id===candidate.sourceId);if(!source||source.version!==candidate.version)throw Error('Unknown or stale source version');
 if(!account.permittedActions.includes('draft'))throw Error('Drafting is not configured as permitted');
 if(!['announcement','teaching','limitation'].includes(candidate.purpose))throw Error('Unknown editorial purpose');
 const hook=account.voice.hooks[candidate.hook];if(!hook)throw Error('Unknown configured voice hook');
 if(!candidate.claimIds.length||new Set(candidate.claimIds).size!==candidate.claimIds.length)throw Error('Choose distinct supported claims; generic announcements lack evidence');
 const claims=candidate.claimIds.map(id=>{const c=source.claims.find(c=>c.id===id);if(!c)throw Error(`Unsupported claim: ${id}`);return c;});
 if(!source.url.startsWith('https://github.com/tenthirtyone/rtfm-ai-examples/'))throw Error('Unexpected source link');
 return {...candidate,text:`${hook}\n\n${claims.map(c=>c.text).join(' ')}\n\n${source.url}`,link:source.url,evidence:claims.map(c=>({claimId:c.id,sourceReference:source.reference,excerpt:c.evidence}))};
}
export type QueueItem={draft:Draft;scheduledAt:string;status:'pending';sourceVersion:number;reason:string};
export function queue(drafts:Draft[],sources:Source[],published:Published[],account:Account,now:string){
 if(!account.permittedActions.includes('queue'))throw Error('Queueing is not permitted');
 const current=Date.parse(now);if(!Number.isFinite(current))throw Error('Invalid current time');
 const schedule=account.schedule;if(schedule.timeZone!=='UTC'||!Number.isInteger(schedule.maxPerDay)||schedule.maxPerDay<1||!schedule.slots.length||schedule.slots.some(s=>!/^([01]\d|2[0-3]):[0-5]\d$/.test(s)))throw Error('Example requires valid UTC slots and positive daily limit');
 const items:QueueItem[]=[],excluded:{id:string;reason:string}[]=[];
 const used=new Set(published.map(p=>`${p.sourceId}:${p.purpose}`)),usedClaims=new Set(published.map(p=>`${p.sourceId}:${[...p.claimIds].sort().join(',')}`));
 const dayCounts=new Map<string,number>();for(const p of published){const day=p.publishedAt.slice(0,10);dayCounts.set(day,(dayCounts.get(day)??0)+1);}
 const occupied=new Set(published.map(p=>p.publishedAt));
 for(const d of drafts){
  const source=sources.find(s=>s.id===d.sourceId),key=`${d.sourceId}:${d.purpose}`,claimKey=`${d.sourceId}:${[...d.claimIds].sort().join(',')}`;
  if(!source||source.version!==d.version){excluded.push({id:d.id,reason:'Source changed; draft requires review'});continue;}
  // Rebuild the text from the source and configured voice; never trust edited draft text.
  if(JSON.stringify(d)!==JSON.stringify(draft(d,sources,account))){excluded.push({id:d.id,reason:'Draft content or evidence changed; regenerate for review'});continue;}
  if(used.has(key)||usedClaims.has(claimKey)){excluded.push({id:d.id,reason:'Same source/purpose or claim set already queued or published'});continue;}
  const earliest=Math.max(current,Date.parse(source.releaseAt));if(!Number.isFinite(earliest))throw Error('Invalid release date');let selected:string|undefined;
  const start=new Date(earliest);start.setUTCHours(0,0,0,0);
  for(let day=0;day<30&&!selected;day++){
   const date=new Date(start.valueOf()+day*86400000).toISOString().slice(0,10);if((dayCounts.get(date)??0)>=schedule.maxPerDay)continue;
   for(const slot of [...new Set(schedule.slots)].sort()){const at=`${date}T${slot}:00.000Z`;if(Date.parse(at)>=earliest&&!occupied.has(at)){selected=at;break;}}
  }
  if(!selected){excluded.push({id:d.id,reason:'No slot within the 30-day planning horizon'});continue;}
  items.push({draft:d,scheduledAt:selected,status:'pending',sourceVersion:source.version,reason:'Distinct source-backed content; scheduled at or after current release time and within daily preferences'});used.add(key);usedClaims.add(claimKey);occupied.add(selected);dayCounts.set(selected.slice(0,10),(dayCounts.get(selected.slice(0,10))??0)+1);
 }
 return {items,excluded,now,timeZone:'UTC',execution:'Local editorial plan only; no scheduler installed and no publication attempted'};
}
