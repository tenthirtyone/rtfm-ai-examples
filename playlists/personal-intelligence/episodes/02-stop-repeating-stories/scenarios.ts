import {readFile} from 'node:fs/promises';
import type {Day} from './agent.ts';
import type {Call} from './model.ts';
export async function fixtures():Promise<Day[]>{return JSON.parse(await readFile(new URL('./fixtures/days.json',import.meta.url),'utf8'));}
export function scenario(days:Day[],name:string):Day[]{
 if(name==='duplicates')return [days[0],days[0],days[1]];
 if(name==='brief')return [days[0]];
 if(name==='freshness')return days.slice(0,2);
 if(name==='timeline')return days;
 if(name==='resolved'||name==='unresolved'){
  const day=structuredClone(days[1]);day.watchlist=['Lantern'];day.sources=day.sources.filter(s=>s.topic==='Lantern');
  const conflicting=day.sources.find(s=>s.id==='news-b')!;
  conflicting.claims[0].value='February 17';conflicting.claims[0].quote='CSV export will launch February 17.';conflicting.text=conflicting.claims[0].quote;
  if(name==='unresolved')day.sources.find(s=>s.id==='announcement')!.available=false;
  return [day];
 }
 throw Error('Choose duplicates, brief, freshness, resolved, unresolved, or timeline');
}
// Deterministic authored decisions for fixture demonstrations; no model is called here.
export function callsFor(day:Day):Call[]{
 const calls:Call[]=[['read_previous',{}],['read_project',{}]];
 for(const topic of day.watchlist){
  calls.push(['search_feed',{topic}]);
  const sources=day.sources.filter(s=>s.topic===topic);
  // Read the secondary candidate first, then follow its original-source pointer.
  const first=sources.find(s=>s.originalId), original=sources.find(s=>s.id===first?.originalId);
  const ordered=[first,original,...sources].filter((s,i,a)=>s&&a.findIndex(v=>v?.id===s.id)===i);
  for(const source of ordered)if(source)calls.push(['fetch_source',{id:source.id}]);
  const fields=[...new Set(sources.filter(s=>s.available).flatMap(s=>s.claims.map(c=>`${s.storyId}/${c.field}`)))];
  for(const key of fields){
   const [storyId,field]=key.split('/'),evidence=sources.filter(s=>s.available&&s.storyId===storyId&&s.claims.some(c=>c.field===field));
   const values=[...new Set(evidence.filter(s=>s.primary).map(s=>s.claims.find(c=>c.field===field)!.value))];
   calls.push(['save_observation',{storyId,field,sourceIds:evidence.map(s=>s.id),resolvedValue:values.length===1?values[0]:null,
    implication:field==='release-date'?'The dashboard integration schedule depends on this date.':field==='format'?'CSV matches the dashboard importer requirement.':field==='rollout'?'The team can now try the export instead of only planning for it.':'Do not plan work around an unconfirmed feature.',
    nextStep:values.length===1?'Confirm the integration in the project test environment.':'Obtain a current primary announcement before committing to a date or capability.'}]);
  }
 }
 const keys=calls.filter(c=>c[0]==='save_observation').map(c=>`${c[1].storyId}/${c[1].field}`);
 calls.push(['write_brief',{priority:keys}]);return calls;
}
