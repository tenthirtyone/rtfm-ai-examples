import type {Call} from './model.ts';
export const apiMigration:Call[]=[
 ['replace_app',{before:"import {renderRows}",after:"import {createFormatter}"}],
 ['replace_app',{before:'return renderRows(rows);',after:'return createFormatter().format(rows);'}]
];
export const compatibilityMigration:Call=['replace_app',{before:'createFormatter().format(rows)',after:"createFormatter({nullValue: ''}).format(rows)"}];
// Authored decisions, not recorded model output.
export function callsFor(mode:string):Call[]{
 const calls:Call[]=[['inspect_dependencies',{}],['list_candidates',{}],['read_file',{path:'app.ts'}]];
 if(mode==='defer')return [...calls,['inspect_candidate',{version:'3.0.0'}],['read_guide',{version:'3.0.0'}],['select_upgrade',{version:'3.0.0',reason:'Consider the new major only if its runtime fits the supported project.'}],['inspect_candidate',{version:'2.0.0'}],['finish',{conclusion:'Formatter 3 requires Node 26, outside the supported Node 24 runtime. No package or code changes were made. Formatter 2 remains compatible.',nextStep:'Defer version 3 until a separately authorized runtime migration is verified, or choose version 2 within the current scope.'}]];
 calls.push(['inspect_candidate',{version:'2.0.0'}],['select_upgrade',{version:'2.0.0',reason:'The app directly imports formatter; version 2 supports Node 24. The transitive labels proposal does not serve the report-compatibility objective.'}]);
 if(mode==='select')return [...calls,['finish',{conclusion:'Selected formatter 1.0.0 to 2.0.0 as the direct in-scope upgrade. Labels remains a transitive dependency; no unrelated upgrade is selected.',nextStep:'Read the migration guide against app.ts before changing the lockfile.'}]];
 calls.push(['read_guide',{version:'2.0.0'}],['read_file',{path:'compatibility.test.mjs'}],['save_plan',{rules:['API-1','NULL-1'],notes:'API-1 maps to the named import and renderRows call in app.ts. NULL-1 maps to the empty-field assertion in compatibility.test.mjs. WEB-1 is irrelevant: this application has no widget or CSS.'}]);
 if(mode==='plan')return [...calls,['finish',{conclusion:'The migration plan cites the actual import/call site and null-field contract, leaving the unrelated browser note out.',nextStep:'Capture the version-only build failure, then migrate the API and test output compatibility.'}]];
 if(!['upgrade','compatibility','handoff'].includes(mode))throw Error('Unknown scenario');
 calls.push(['run_check',{name:'build'}],['run_check',{name:'compatibility'}],['upgrade',{}],['run_check',{name:'build'}],...apiMigration,['run_check',{name:'build'}],['run_check',{name:'smoke'}]);
 if(mode==='upgrade')return [...calls,['finish',{conclusion:'The version-only build failed on the removed export. The API migration builds and passes the ordinary-row smoke test. Null-field compatibility is not yet verified.',nextStep:'Run the focused null-note case before accepting the upgrade.'}]];
 calls.push(['run_check',{name:'compatibility'}],compatibilityMigration,['run_check',{name:'compatibility'}]);
 if(mode==='handoff')calls.push(['verify_clean',{}]);
 calls.push(['finish',{conclusion:mode==='handoff'?'The migrated version 2 reproduces from its lockfile with all checks passing. Labels, compiler and tests remain unchanged; a clean original-version rollback also passes.':'The default NULL marker broke the downstream empty-field contract despite a green build and smoke test. Explicit nullValue configuration restores compatibility.',nextStep:mode==='handoff'?'Review the focused package, lockfile and app diff before explicitly committing or publishing.':'Reinstall from the lockfile in a clean workspace and review the diff before publishing.'}]);
 return calls;
}
