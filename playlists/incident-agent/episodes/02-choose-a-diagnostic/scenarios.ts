import type {Call} from './model.ts';
import type {Scenario} from './service.ts';
export const scenarios:Record<string,{cases:Scenario[];recovery:boolean}>={
 alert:{cases:['configuration'],recovery:false},
 diagnostics:{cases:['configuration'],recovery:false},
 correlation:{cases:['configuration','dependency-outage'],recovery:false},
 recovery:{cases:['configuration'],recovery:true},
 verify:{cases:['configuration','recurrence'],recovery:true},
 timeline:{cases:['configuration','dependency-outage'],recovery:true}
};
// Authored decisions use stable event IDs from the sequence below, not a captured model trace.
export function callsFor(mode:string,scenario:Scenario):Call[]{
 const calls:Call[]=[['read_alert',{}],['check_journey',{}],['check_health',{}]];
 if(mode==='alert')return [...calls,['finish',{conclusion:'checkout-demo returns 503 for the original checkout journey while the process health endpoint responds. The alert suggestion is not an established cause.',unresolvedQuestions:'The cause has not been investigated.',followUp:'Inspect request logs and dependency responses before taking recovery action.',evidenceIds:['E1','E2','E3']}]];
 calls.push(['read_logs',{}],['probe_dependency',{}]);
 if(mode==='diagnostics')return [...calls,['record_diagnosis',{kind:'unresolved',evidenceIds:['E2','E4','E5'],explanation:'Checkout logs show a 404 for the configured inventory route while the known-good dependency route returns 200. The deprecation warning is unrelated evidence, not a demonstrated cause.'}],['finish',{conclusion:'The next useful test is the changed inventory route, not a generic process restart.',unresolvedQuestions:'The deployment association needs a controlled comparison.',followUp:'Compare current and previous paths against the same dependency.',evidenceIds:['E2','E4','E5']}]];
 calls.push(['read_deployment',{}],['compare_previous',{}]);
 const outage=scenario==='dependency-outage';
 calls.push(['record_diagnosis',{kind:outage?'dependency-unavailable':'config-path',evidenceIds:outage?['E5','E7']:['E2','E6','E7'],explanation:outage?'Both configurations fail while the known-good dependency route returns 503. Timing alone does not establish the deployment as the cause; the underlying dependency failure is unresolved.':'The current route fails, but the previous route succeeds against the same dependency in a separate worker. This supports the configuration-path cause in this controlled fixture.'}]);
 if(mode==='correlation'||outage)return [...calls,['finish',{conclusion:outage?'The prior configuration does not restore checkout; blaming the latest deployment is unsupported.':'The controlled comparison supports the path change as the checkout failure condition.',unresolvedQuestions:outage?'Why the dependency is unavailable remains unknown.':'Broader production conditions are outside this fixture.',followUp:outage?'Investigate inventory availability with its owner; do not roll back solely from deployment timing.':'Add a deployment check that calls the configured inventory route and original checkout journey.',evidenceIds:['E5','E6','E7','E8']}]];
 calls.push(['read_runbooks',{}]);
 if(mode==='recovery')calls.push(['execute_runbook',{service:'checkout-demo',id:'restart'}],['check_journey',{}]);
 calls.push(['execute_runbook',{service:'checkout-demo',id:'rollback-config'}],['check_health',{}],['observe_recovery',{}]);
 if(scenario==='recurrence'){
  calls.push(['probe_dependency',{}]);
  const id=`E${calls.length}`;
  calls.push(['record_diagnosis',{kind:'dependency-unavailable',evidenceIds:[id],explanation:'The rollback fixed the configured path, but the dependency became unavailable during observation. The incident remains open.'}]);
 }
 const last=`E${calls.length}`;
 calls.push(['finish',{conclusion:scenario==='recurrence'?'The process is alive but checkout recurred during the observation window; recovery is not verified.':'The targeted rollback restores the original checkout journey across all three observed samples.',unresolvedQuestions:scenario==='recurrence'?'The dependency failure needs separate investigation.':'This short local observation does not establish a production reliability target.',followUp:'Gate configuration deployments with a checkout-path check and observe dependency failures separately from worker liveness.',evidenceIds:['E1','E7',last]}]);
 return calls;
}
