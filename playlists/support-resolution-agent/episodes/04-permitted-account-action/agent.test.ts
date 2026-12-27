import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {startService} from './service.ts';
import type {Fixtures} from './service.ts';
import {investigate} from './agent.ts';
import {scriptedModel} from './model.ts';
import {callsFor,caseArgs,scenarios} from './scenarios.ts';
import type {Call} from './model.ts';
const fixtures:Fixtures=JSON.parse(await readFile(new URL('./fixtures/support.json',import.meta.url),'utf8'));
async function run(mode:string,id:string,override?:Call[]){
 const service=await startService(fixtures),before=service.snapshot();
 try{const report=await investigate(fixtures,fixtures.tickets.find(t=>t.id===id)!,service.base,scriptedModel(override??callsFor(mode,id)),{allowRepair:scenarios[mode].repair});return {report,before,after:service.snapshot()};}finally{await service.close();}
}
test('documented question, possible duplicate and ambiguous ticket take distinct paths',async()=>{
 const documented=await run('triage','question'),duplicate=await run('triage','duplicate'),ambiguous=await run('triage','ambiguous');
 assert.equal(documented.report.record!.disposition,'draft');assert.match(documented.report.record!.draft,/Open Projects, choose Export/);
 assert.equal(duplicate.report.record!.owner,'engineering');assert.deepEqual(duplicate.report.record!.possibleDuplicates,['CASE-204']);assert.match(duplicate.report.record!.draft,/no resolution time/);
 assert.equal(ambiguous.report.record!.disposition,'needs-information');assert.match(ambiguous.report.record!.question,/Which workspace/);assert.deepEqual(ambiguous.before,ambiguous.after);
});
test('account observation separates entitlement evidence from customer billing suspicion',async()=>{
 const {report,before,after}=await run('inspect','membership');const record=report.record!;
 assert.match(record.customerReport,/billing is broken/);assert.match(record.diagnosis,/active entitlement and missing membership/);assert.equal((record.accountObservation as {entitled:boolean}).entitled,true);assert.deepEqual(before,after);
});
test('membership mutation affects only intended account and is not prematurely resolved',async()=>{
 const {report,before,after}=await run('repair','membership');
 assert.equal(report.record!.disposition,'action-completed');assert.match(report.record!.draft,/not yet been verified/);
 assert.deepEqual(after.accounts.find(a=>a.id==='alex')!.memberships,['team-blue']);
 assert.deepEqual(after.accounts.filter(a=>a.id!=='alex'),before.accounts.filter(a=>a.id!=='alex'));
 assert.equal(after.receipts.length,1);assert.equal(after.receipts[0].ticketId,'membership');
});
test('successful mutation with failed symptom check escalates to the evidenced owner',async()=>{
 const {report}=await run('verify','still-blocked');const record=report.record!;
 assert.equal(record.actions.length,1);assert.equal(record.disposition,'escalate');assert.equal(record.owner,'identity-team');
 assert.deepEqual(record.accessChecks.map(c=>(c as {reason:string}).reason),['missing-membership','sso-blocked']);assert.match(record.draft,/access is still not verified/);
});
test('verified outcome records action and fresh original journey success',async()=>{
 const {report}=await run('complete','membership');const record=report.record!;
 assert.equal(record.disposition,'resolved');assert.match(record.draft,/access check now succeeds/);
 const final=record.accessChecks.at(-1) as {allowed:boolean;revision:number};assert.equal(final.allowed,true);assert.equal(final.revision,(record.actions[0] as {revision:number}).revision);
});
test('missing entitlement cannot be repaired; unrelated state stays unchanged',async()=>{
 const calls=callsFor('complete','no-entitlement');calls.splice(calls.length-1,0,['repair_membership',{}]);
 const {report,before,after}=await run('complete','no-entitlement',calls);assert.equal(report.record!.disposition,'escalate');assert.deepEqual(before,after);assert.match(JSON.stringify(report.trace),/Inspect an entitled account/);
});
test('a mutation receipt alone cannot become resolution evidence',async()=>{
 const calls=callsFor('repair','membership');calls[calls.length-1][1].disposition='resolved';
 const {report}=await run('repair','membership',calls);assert.equal(report.record,null);assert.match(JSON.stringify(report.trace),/current successful original journey/);
});
test('invented citations and unsupported identity escalation are rejected',async()=>{
 const missing=await run('triage','question',[['read_ticket',{}],['save_case',caseArgs({disposition:'draft',evidenceIds:['made-up']})]]);
 assert.equal(missing.report.record,null);assert.match(JSON.stringify(missing.report.trace),/unobserved evidence/);
 const owner=await run('triage','ambiguous',[['read_ticket',{}],['save_case',caseArgs({disposition:'escalate',owner:'identity-team'})]]);
 assert.equal(owner.report.record,null);assert.match(JSON.stringify(owner.report.trace),/Inspect identity service evidence/);
});
test('service rejects arbitrary workspace targets and repeats existing action receipt',async()=>{
 const service=await startService(fixtures);
 try{
  const post=(workspaceId:string)=>fetch(service.base+'/tickets/membership/membership',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({workspaceId})});
  assert.equal((await post('team-gold')).status,400);
  const first=await(await post('team-blue')).json(),second=await(await post('team-blue')).json();
  assert.equal(first.id,second.id);assert.equal(second.repeated,true);assert.equal(service.snapshot().receipts.length,1);
  const forbidden=await fetch(service.base+'/tickets/no-entitlement/membership',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"workspaceId":"team-blue"}'});assert.equal(forbidden.status,403);
 }finally{await service.close();}
});
test('investigation scope and call budget do not silently mutate accounts',async()=>{
 const calls=callsFor('complete','membership');const {report,before,after}=await run('inspect','membership',calls);
 assert.deepEqual(before,after);assert.match(JSON.stringify(report.trace),/investigation only/);
 const service=await startService(fixtures);try{
  const limited=await investigate(fixtures,fixtures.tickets[3],service.base,scriptedModel(calls),{allowRepair:true,maxCalls:2});assert.equal(limited.stop,'call-budget');assert.equal(limited.record,null);assert.equal(service.snapshot().receipts.length,0);
 }finally{await service.close();}
});
