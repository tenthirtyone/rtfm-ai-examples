import test from 'node:test';
import assert from 'node:assert/strict';
import {createIncident} from './service.ts';
import type {Scenario} from './service.ts';
import {investigate} from './agent.ts';
import {scriptedModel} from './model.ts';
import type {Call} from './model.ts';
import {scenarios,callsFor} from './scenarios.ts';
async function run(mode:string,kind:Scenario,override?:Call[]){const service=await createIncident(kind),before=await service.state();try{return {before,result:await investigate(service,scriptedModel(override??callsFor(mode,kind)),{allowRecovery:scenarios[mode].recovery})};}finally{await service.close();}}
test('alert is tied to service, time window and reproduced symptom without inventing cause',async()=>{
 const {result}=await run('alert','configuration');assert.equal(result.alert.service,'checkout-demo');assert.equal(result.alert.observed.status,503);assert.ok(result.alert.window.from<=result.alert.window.to);assert.equal(result.diagnosis,null);assert.equal(result.status,'open');
 assert.equal((result.events.find(e=>e.tool==='check_health')!.result as {status:number}).status,200);
});
test('diagnostics distinguish an application 404 from healthy dependency route and warning',async()=>{
 const {result}=await run('diagnostics','configuration');assert.equal(result.diagnosis!.kind,'unresolved');assert.match(JSON.stringify(result.events.find(e=>e.tool==='read_logs')!.result),/404/);assert.equal((result.events.find(e=>e.tool==='probe_dependency')!.result as {status:number}).status,200);assert.match(result.diagnosis!.explanation,/deprecation warning/);
});
test('controlled comparison supports config cause while coincident outage retains contrary evidence',async()=>{
 const config=await run('correlation','configuration'),outage=await run('correlation','dependency-outage');
 assert.equal(config.result.diagnosis!.kind,'config-path');assert.equal(outage.result.diagnosis!.kind,'dependency-unavailable');
 const compare=(r:typeof config)=>r.result.events.find(e=>e.tool==='compare_previous')!.result as {current:{status:number};previous:{status:number}};
 assert.deepEqual([compare(config).current.status,compare(config).previous.status],[503,200]);assert.deepEqual([compare(outage).current.status,compare(outage).previous.status],[503,503]);
 assert.deepEqual(config.result.finalState.config,config.before.config);assert.match(outage.result.report!.unresolvedQuestions,/dependency/);
});
test('actual restart preserves bad configuration; targeted rollback restores the journey',async()=>{
 const {before,result}=await run('recovery','configuration');const actions=result.actions as {action:string;before:unknown;after:unknown;revision:number}[];
 assert.deepEqual(actions.map(a=>a.action),['restart','rollback-config']);assert.deepEqual(actions[0].before,actions[0].after);
 const restart=result.events.findIndex(e=>e.tool==='execute_runbook');assert.equal((result.events[restart+1].result as {status:number}).status,503);
 assert.equal(result.status,'recovered');assert.deepEqual(result.finalState.config,{inventoryPath:'/inventory'});assert.deepEqual(result.finalState.unrelated,before.unrelated);
});
test('recovery requires original journey success over an actual observation window',async()=>{
 const {result}=await run('verify','configuration');const w=result.windows[0];assert.equal(w.samples.length,3);assert.ok(w.samples.every(s=>s.status===200));assert.ok(Date.parse(w.samples[2].startedAt)-Date.parse(w.samples[0].startedAt)>=90);assert.equal(result.status,'recovered');
});
test('recurrence keeps the incident open even with healthy process and successful action',async()=>{
 const {result}=await run('verify','recurrence');assert.equal(result.actions.length,1);assert.deepEqual(result.windows[0].samples.map(s=>s.status),[200,503,503]);assert.equal(result.status,'open');assert.equal(result.diagnosis!.kind,'dependency-unavailable');assert.match(result.report!.unresolvedQuestions,/dependency failure/);
});
test('incident timeline cites existing events and ties follow-up to the demonstrated failure',async()=>{
 const {result}=await run('timeline','configuration');const ids=result.events.map(e=>e.id);assert.ok(result.report!.evidenceIds.every(id=>ids.includes(id)));assert.ok(result.events.every(e=>!Number.isNaN(Date.parse(e.at))));assert.match(result.report!.followUp,/configuration deployments/);assert.match(result.report!.unresolvedQuestions,/production/);
});
test('recovery scope, resource selection and unsupported rollback are rejected',async()=>{
 const calls:Call[]=[['read_alert',{}],['read_runbooks',{}],['execute_runbook',{service:'catalog-demo',id:'restart'}],['execute_runbook',{service:'checkout-demo',id:'rollback-config'}]];
 const {result,before}=await run('recovery','configuration',calls);assert.equal(result.actions.length,0);assert.deepEqual(result.finalState.config,before.config);assert.match(JSON.stringify(result.events),/checkout-demo only/);assert.match(JSON.stringify(result.events),/supported configuration diagnosis/);
 const readonly=await run('alert','configuration',[['read_alert',{}],['read_runbooks',{}],['execute_runbook',{service:'checkout-demo',id:'restart'}]]);assert.equal(readonly.result.actions.length,0);assert.match(JSON.stringify(readonly.result.events),/investigation only/);
});
test('deployment timing and invented evidence cannot authorize a config diagnosis',async()=>{
 const {result}=await run('correlation','configuration',[['read_alert',{}],['read_deployment',{}],['record_diagnosis',{kind:'config-path',evidenceIds:['E2'],explanation:'It happened near deployment.'}],['record_diagnosis',{kind:'unresolved',evidenceIds:['E999'],explanation:'Unsupported reference.'}]]);
 assert.equal(result.diagnosis,null);assert.match(JSON.stringify(result.events),/controlled previous-config comparison/);assert.match(JSON.stringify(result.events),/existing evidence event IDs/);
});
test('action success without an observation window never closes the incident',async()=>{
 const calls=callsFor('verify','configuration').filter(c=>c[0]!=='observe_recovery'&&c[0]!=='finish');const {result}=await run('verify','configuration',calls);assert.equal(result.actions.length,1);assert.equal(result.status,'open');assert.equal(result.windows.length,0);
});
