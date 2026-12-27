import type {Call} from './model.ts';
const edit=(path:string,before:string,after:string):Call=>['replace_documentation',{path,before,after}];
export const optionEdits:Call[]=[
 edit('docs/usage.md','Use `--state open`. This prints all issues, including closed ones.','Use `--status open` to print only open issues.'),
 edit('docs/usage.md','node tools/list.ts --state open','node tools/list.ts --status open')
];
export const referenceEdits:Call[]=[
 edit('docs/usage.md','[parseState](../src/state.ts#parseState)','[filterIssues](../src/filter.ts#L2)'),
 edit('docs/usage.md','[setup](setup-old.md)','[setup](setup.md)')
];
export const setupEdit:Call=edit('docs/setup.md','The command expects a workspace configuration file.','Create the required workspace configuration before running any example:\n\n```sh\ncp workspace.example.json workspace.json\n```\n\nThe example configuration points to the included issues.json.');
// Authored fixture decisions; live mode makes its own tool selections.
export function callsFor(mode:string):Call[]{
 const calls:Call[]=[['read_change',{}],['read_file',{path:'tools/list.ts'}],['read_file',{path:'src/filter.ts'}],['find_drift',{}],['list_examples',{}]];
 if(mode==='inspect')return [...calls,['finish',{conclusion:'The open example documents --state, but tools/list.ts accepts --status. The closed example already uses the current option.',nextStep:'Execute both examples with setup present to verify the mismatch.'}]];
 if(mode==='reproduce')return [...calls,['run_example',{id:'open',setup:'developer'}],['run_example',{id:'closed',setup:'developer'}],['run_example',{id:'closed',setup:'none'}],['finish',{conclusion:'The obsolete open command fails with exit 2 even with configuration. The valid closed command succeeds with configuration and fails with exit 3 without it.',nextStep:'Fix the obsolete option and document the missing setup separately.'}]];
 if(mode==='references')return [...calls,['check_references',{}],...referenceEdits,['check_references',{}],['finish',{conclusion:'Local setup and exported-function references now resolve. The simulated external timeout remains unavailable, not a proven broken repository link.',nextStep:'Verify CLI examples and setup separately before claiming the entire guide is reproducible.'}]];
 if(mode==='setup')return [...calls,['run_example',{id:'setup-check',setup:'developer'}],['run_example',{id:'setup-check',setup:'documented'}],setupEdit,['run_example',{id:'setup-check',setup:'documented'}],['finish',{conclusion:'The developer configuration masked a missing setup instruction. The amended copy step reproduces the expected result in a fresh workspace.',nextStep:'Fix and verify other stale examples independently.'}]];
 if(!['repair','handoff'].includes(mode))throw Error('Unknown scenario');
 calls.push(['run_example',{id:'open',setup:'developer'}],...optionEdits,['run_example',{id:'open',setup:'developer'}],['run_example',{id:'closed',setup:'developer'}]);
 if(mode==='repair')return [...calls,['finish',{conclusion:'The corrected option and explanation match the observed filtered output. The closed example remains unchanged and passing.',nextStep:'Setup and reference problems remain; do not claim whole-guide verification yet.'}]];
 calls.push(['check_references',{}],...referenceEdits,['run_example',{id:'setup-check',setup:'documented'}],setupEdit,['verify_all',{}],['finish',{conclusion:'All three examples reproduce their documented results from fresh workspaces using only documented setup. Local references resolve and application code is unchanged. External availability is not verified.',nextStep:'Review the documentation-only patch and before/after evidence before any publication.'}]);
 return calls;
}
