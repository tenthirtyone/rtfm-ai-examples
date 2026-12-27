import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,investigate} from './agent.ts';
import {scriptedModel} from './model.ts';
import {callsFor,fixtures,scenario} from './scenarios.ts';
const days=await fixtures();
async function run(name:string){let state=emptyState();const results=[];for(const day of scenario(days,name)){const result=await investigate(day,state,scriptedModel(callsFor(day)));state=result.state;results.push(result);}return results;}
test('replayed coverage creates no extra events; correction creates one changed date',async()=>{
 const [first,repeat,corrected]=await run('duplicates');
 assert.equal(first.run.observations.filter(o=>o.field==='release-date').length,1);
 assert.ok(repeat.run.observations.every(o=>o.change==='unchanged'));
 assert.equal(repeat.state.events.length,first.state.events.length);
 const updated=corrected.run.observations.filter(o=>o.change==='updated');
 assert.deepEqual(updated.map(o=>o.value),['February 10']);
 assert.equal(updated[0].firstSeen,days[0].date);
 assert.deepEqual(corrected.state.events.slice(0,first.state.events.length),first.state.events);
});
test('brief follows the original source and fills the project format detail',async()=>{
 const [result]=await run('brief');
 const fetches=result.trace.filter(t=>t.name==='fetch_source').map(t=>(t.arguments as {id:string}).id);
 assert.deepEqual(fetches.slice(0,2),['news-a','announcement']);
 assert.ok(fetches.includes('technical-note'));
 assert.match(result.run.brief!,/CSV matches the dashboard importer/);
 assert.match(result.run.brief!,/\[technical-note\]\(https:/);
 assert.match(result.run.brief!,/Implication \(inference\)/);
 assert.match(result.run.brief!,/Suggested follow-up/);
});
test('failed source stays missing and yesterday is not presented as freshly checked',async()=>{
 const [,today]=await run('freshness');
 assert.deepEqual(today.run.coverageGaps,['Northstar']);
 assert.equal(today.run.failures.length,1);
 assert.match(today.run.brief!,/not reverified today/);
 assert.match(today.run.brief!,/Source unavailable: social-rumor/);
 const changes=today.run.brief!.split('## Rechecked, unchanged')[0];
 assert.match(changes,/Current value: February 10/);
 assert.doesNotMatch(changes,/Current value: February 3|Current value: CSV|offline mode rumored/);
 assert.ok(today.state.events.some(e=>e.topic==='Northstar'));
});
test('primary evidence resolves disagreement; without it both alternatives remain',async()=>{
 const [resolved]=await run('resolved'),[unresolved]=await run('unresolved');
 const r=resolved.run.observations.find(o=>o.field==='release-date')!,u=unresolved.run.observations.find(o=>o.field==='release-date')!;
 assert.equal(r.value,'February 10');assert.ok(r.evidence.some(e=>e.id==='announcement'));
 assert.equal(u.value,null);assert.deepEqual(u.alternatives,['February 17','February 3']);
 assert.match(unresolved.run.brief!,/Unresolved: February 17 versus February 3/);
 assert.equal(u.status,'unresolved');
});
test('three-day timeline retains original, correction and separate follow-up',async()=>{
 const [first,second,third]=await run('timeline');
 assert.deepEqual(third.state.events.slice(0,first.state.events.length),first.state.events);
 const dates=third.state.events.filter(o=>o.field==='release-date');
 assert.deepEqual(dates.map(o=>o.value),['February 3','February 10']);
 assert.deepEqual(dates.map(o=>o.kind),['announcement','correction']);
 assert.ok(third.state.events.some(o=>o.field==='rollout'&&o.kind==='follow-up'));
 assert.match(third.run.brief!,/Current value: beta available/);
 assert.doesNotMatch(third.run.brief!,/Current value: February 3/);
 assert.equal(third.state.runs.length,3);assert.equal(second.state.runs.length,2);
});
test('unfetched evidence, unsupported resolutions and unknown tools cannot save claims',async()=>{
 const calls=callsFor(days[0]);const save=calls.find(c=>c[0]==='save_observation')!;
 const unfetched=await investigate(days[0],emptyState(),scriptedModel([['read_previous',{}],save]));
 assert.equal(unfetched.run.observations.length,0);
 const invalid=structuredClone(calls);invalid.find(c=>c[0]==='save_observation')![1].resolvedValue='invented';
 const result=await investigate(days[0],emptyState(),scriptedModel(invalid));
 assert.ok(result.trace.some(t=>JSON.stringify(t.result).includes('Resolution requires agreeing primary evidence')));
 assert.ok(result.run.observations.every(o=>o.value!=='invented'));
 const unknown=await investigate(days[0],emptyState(),scriptedModel([['send_email',{}]]));
 assert.deepEqual(unknown.trace[0].result,{error:'Unknown tool'});
});
test('budget stops work without claiming a final brief; prior state is unchanged',async()=>{
 const original=emptyState(),result=await investigate(days[0],original,scriptedModel(callsFor(days[0])),3);
 assert.equal(result.run.stop,'call-budget');assert.equal(result.run.brief,null);
 assert.deepEqual(original,emptyState());assert.equal(result.calls,3);
 assert.deepEqual(result.run.coverageGaps,['Lantern','Northstar']);
});
test('multiple primary claims cannot be settled by a majority of outlets',async()=>{
 const day=structuredClone(days[0]);const rival=structuredClone(day.sources.find(s=>s.id==='announcement')!);
 rival.id='other-primary';rival.claims[0].value='February 17';rival.claims[0].quote='release-date: February 17.';rival.text=rival.claims[0].quote;day.sources.push(rival);
 const result=await investigate(day,emptyState(),scriptedModel(callsFor(day)));
 assert.equal(result.run.observations.find(o=>o.field==='release-date')!.value,null);
});
test('malformed metadata cannot be cited; known conflicting evidence cannot be omitted',async()=>{
 const day=structuredClone(days[0]);day.sources.find(s=>s.id==='announcement')!.claims[0].quote='fabricated quote';
 const result=await investigate(day,emptyState(),scriptedModel(callsFor(day)));
 assert.ok(result.trace.some(t=>JSON.stringify(t.result).includes('Evidence quote is absent')));
 const calls=callsFor(days[0]);calls.find(c=>c[0]==='save_observation')![1].sourceIds=['announcement'];
 const omitted=await investigate(days[0],emptyState(),scriptedModel(calls));
 assert.ok(omitted.trace.some(t=>JSON.stringify(t.result).includes('Include all fetched evidence')));
});
