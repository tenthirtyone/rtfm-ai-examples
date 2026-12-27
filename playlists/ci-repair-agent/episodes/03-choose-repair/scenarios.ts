import type {Call} from './model.ts';
import {buggy,partial,correct} from './harness.ts';
export function callsFor(mode:string):Call[]{
 const calls:Call[]=[['read_ci_log',{}],['read_diff',{}],['read_file',{path:'targets.ts'}],['read_file',{path:'targets.test.ts'}]];
 if(mode==='inspect')return [...calls,['finish',{hypothesis:'The implementation does not trim entries; this is a candidate explanation for the whitespace assertion. The legacy warning has no demonstrated connection.',nextStep:'Run the targeted regression before proposing a patch.'}]];
 calls.push(['run_tests',{scope:'regression'}]);
 if(mode==='reproduce'||mode==='unreproduced')return [...calls,['finish',{hypothesis:mode==='unreproduced'?'The logged failure does not reproduce in this local fixture version; the environment or revision mismatch remains unresolved.':'The baseline whitespace assertion fails locally, matching the fixture CI log.',nextStep:mode==='unreproduced'?'Compare the CI revision and runtime before changing code.':'Inspect the parser contract and add trimming without retaining empty targets.'}]];
 if(!['repair','verify','recover','handoff'].includes(mode))throw Error('Unknown scenario');
 calls.push(['replace_text',{path:'targets.ts',before:buggy,after:mode==='recover'?partial:correct}]);
 if(mode==='recover')calls.push(['verify_repair',{}],['read_file',{path:'targets.test.ts'}],['replace_text',{path:'targets.ts',before:partial,after:correct}]);
 calls.push(['read_diff',{}],['verify_repair',{}],['finish',{hypothesis:'Whitespace trimming followed by empty-entry filtering satisfies the original regression and neighboring tests. Verification results are recorded separately from this explanation.',nextStep:'Review the exact patch and run the same checks in the designated demo repository before publishing.'}]);
 return calls;
}
