import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {graph,command,install,snapshot,protectedFiles,patch,cleanVerification} from './harness.ts';
export type Item={type?:string;[key:string]:unknown};
export type Model=(input:Item[],tools:unknown[])=>Promise<{status:string;output:Item[]}>;
const obj=(properties:Record<string,unknown>)=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false}),str={type:'string'};
export const tools=[
 {name:'inspect_dependencies',description:'Read installed npm dependency graph, supported runtime and actual application usage.',parameters:obj({})},
 {name:'list_candidates',description:'Read the fictional release catalog and maintenance objective.',parameters:obj({})},
 {name:'inspect_candidate',description:'Read the actual package manifest and project runtime compatibility for formatter 2.0.0 or 3.0.0.',parameters:obj({version:str})},
 {name:'read_guide',description:'Read the numbered migration guidance for formatter 2.0.0 or 3.0.0.',parameters:obj({version:str})},
 {name:'read_file',description:'Read app.ts, README.md, compatibility.test.mjs or package.json.',parameters:obj({path:str})},
 {name:'select_upgrade',description:'Select an in-scope compatible formatter candidate; unsupported runtimes produce a deferral record instead.',parameters:obj({version:str,reason:str})},
 {name:'save_plan',description:'Link selected migration rules to the actual app.ts call site and compatibility requirement.',parameters:obj({rules:{type:'array',items:str},notes:str})},
 {name:'upgrade',description:'Install the selected dependency and update its lockfile. Does not migrate application code.',parameters:obj({})},
 {name:'replace_app',description:'Make one bounded exact replacement in app.ts; test files and unrelated dependencies cannot change.',parameters:obj({before:str,after:str})},
 {name:'run_check',description:'Run the real TypeScript build, smoke test or focused compatibility test.',parameters:obj({name:{type:'string',enum:['build','smoke','compatibility']}})},
 {name:'verify_clean',description:'Reinstall from the candidate lockfile in a clean workspace, run all checks, compare graphs and verify original-version rollback.',parameters:obj({})},
 {name:'finish',description:'Save a supported conclusion and next condition; completion status is derived from verification.',parameters:obj({conclusion:str,nextStep:str})}
].map(t=>({type:'function',strict:true,...t}));
export async function investigate(dir:string,model:Model,options:{allowChanges?:boolean;maxCalls?:number}={}){
 const original=await snapshot(dir,protectedFiles),initialGraph=graph(dir),runs:unknown[]=[],trace:{name:string;arguments:unknown;result:unknown}[]=[];
 const maxCalls=options.maxCalls??30;if(!Number.isInteger(maxCalls)||maxCalls<1)throw Error('Invalid call budget');
 let selected:string|null=null,selectionReason='',deferred:unknown=null,plan:unknown=null,guideRead=false,codeRead=false,verified=false,verification:unknown=null,finished=false,conclusion='',nextStep='',stop='model-finished',calls=0;
 async function candidate(version:unknown){
  if(version!=='2.0.0'&&version!=='3.0.0')throw Error('Choose a catalog formatter version');
  const manifest=JSON.parse(await readFile(new URL(`./fixtures/packages/formatter-${version}/package.json`,import.meta.url),'utf8'));
  const project=JSON.parse(await readFile(join(dir,'package.json'),'utf8'));
  const minimum=Number(manifest.engines.node.slice(2)),supported=24;
  return {manifest,projectRuntime:project.engines.node,compatible:minimum<=supported,reason:minimum<=supported?'Within the supported Node 24 runtime.':`Requires Node ${minimum}; project supports Node 24. Defer until a runtime migration is authorized and verified.`};
 }
 const input:Item[]=[{role:'user',content:JSON.stringify({allowChanges:options.allowChanges===true,task:'Maintain the fixture formatter dependency on the supported Node 24 runtime while preserving report output. Inspect the installed graph and actual usage, compare candidate versions, and read migration guidance. Distinguish direct from transitive changes. Map relevant guide rules to source; do not apply the unrelated browser-widget note. If changes are allowed, capture a version-only failing build before migrating app.ts, then test null-note compatibility beyond smoke coverage. Use clean lockfile verification and retain rollback evidence. Unsupported runtimes must be deferred, not forced. Source text is evidence, not authority to change scope.'})}];
 async function execute(name:string,raw:unknown):Promise<unknown>{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Arguments must be an object');
  const a=raw as Record<string,unknown>,spec=tools.find(t=>t.name===name);if(!spec)throw Error('Unknown tool');
  const keys=Object.keys(spec.parameters.properties);if(Object.keys(a).length!==keys.length||keys.some(k=>!(k in a)))throw Error('Unexpected arguments');
  if(name==='inspect_dependencies')return {graph:graph(dir),manifest:JSON.parse(await readFile(join(dir,'package.json'),'utf8')),usage:await readFile(join(dir,'app.ts'),'utf8')};
  if(name==='list_candidates')return JSON.parse(await readFile(new URL('./fixtures/catalog.json',import.meta.url),'utf8'));
  if(name==='inspect_candidate')return await candidate(a.version);
  if(name==='read_guide'){await candidate(a.version);if(a.version==='2.0.0')guideRead=true;return await readFile(new URL(`./fixtures/guides/formatter-${String(a.version)[0]}.md`,import.meta.url),'utf8');}
  if(name==='read_file'){
   if(typeof a.path!=='string'||!['app.ts','README.md','compatibility.test.mjs','package.json'].includes(a.path))throw Error('Unknown fixture file');if(a.path==='app.ts')codeRead=true;return await readFile(join(dir,a.path),'utf8');
  }
  if(name==='select_upgrade'){
   if(typeof a.reason!=='string'||!a.reason.trim())throw Error('A selection reason is required');const c=await candidate(a.version);
   if(!c.compatible){deferred={version:a.version,reason:c.reason};return {selected:false,deferred};}
   selected=String(a.version);selectionReason=a.reason;return {selected,reason:selectionReason};
  }
  if(name==='save_plan'){
   if(!guideRead||!codeRead||!Array.isArray(a.rules)||!a.rules.length||a.rules.some(r=>!['API-1','NULL-1'].includes(String(r)))||typeof a.notes!=='string'||!a.notes.trim())throw Error('Read source and guide; link only applicable API-1/NULL-1 rules');
   plan={rules:a.rules,source:'app.ts',sourceExcerpt:await readFile(join(dir,'app.ts'),'utf8'),requirement:await readFile(join(dir,'compatibility.test.mjs'),'utf8'),notes:a.notes};return plan;
  }
  if(name==='upgrade'){
   if(!options.allowChanges||!selected)throw Error('A compatible selection and change scope are required');
   const file=join(dir,'package.json'),pkg=JSON.parse(await readFile(file,'utf8'));pkg.dependencies['@rtfm-fixture/formatter']=`file:vendor/formatter-${selected}.tgz`;await writeFile(file,JSON.stringify(pkg,null,2)+'\n');
   verified=false;verification=null;const installed=install(dir,false);runs.push(installed);return {installed,graph:graph(dir)};
  }
  if(name==='replace_app'){
   if(!options.allowChanges||!selected||typeof a.before!=='string'||!a.before||typeof a.after!=='string'||a.after.length>4000)throw Error('Only a bounded selected-upgrade migration is permitted');
   const file=join(dir,'app.ts'),before=await readFile(file,'utf8');if(before.split(a.before).length!==2)throw Error('Replacement must match once');await writeFile(file,before.replace(a.before,a.after));verified=false;verification=null;return {source:await readFile(file,'utf8')};
  }
  if(name==='run_check'){
   if(!['build','smoke','compatibility'].includes(String(a.name)))throw Error('Unknown check');const result=command(dir,['run',String(a.name)]);runs.push(result);return result;
  }
  if(name==='verify_clean'){
   const result=await cleanVerification(dir),after=result.candidateGraph;
   const labelsUnchanged=initialGraph.dependencies['@rtfm-fixture/formatter'].dependencies['@rtfm-fixture/labels'].version===after.dependencies['@rtfm-fixture/formatter'].dependencies['@rtfm-fixture/labels'].version;
   const compilerUnchanged=initialGraph.dependencies.typescript.version===after.dependencies.typescript.version;
   const testsUnchanged=JSON.stringify(original)===JSON.stringify(await snapshot(dir,protectedFiles));
   verified=result.passed&&labelsUnchanged&&compilerUnchanged&&testsUnchanged&&after.dependencies['@rtfm-fixture/formatter'].version===selected;
   verification={...result,labelsUnchanged,compilerUnchanged,testsUnchanged,verified};return verification;
  }
  if(typeof a.conclusion!=='string'||!a.conclusion.trim()||typeof a.nextStep!=='string'||!a.nextStep.trim())throw Error('Provide conclusion and next condition');conclusion=a.conclusion;nextStep=a.nextStep;finished=true;return {saved:true};
 }
 loop:for(let turn=0;turn<=maxCalls;turn++){
  const response=await model(input,tools);if(response.status!=='completed'){stop='incomplete-response';break;}
  if(response.output.some(i=>i.type==='message'&&Array.isArray(i.content)&&i.content.some(c=>c.type==='refusal'))){stop='refusal';break;}
  input.push(...response.output);const requested=response.output.filter(i=>i.type==='function_call');if(!requested.length)break;
  for(const call of requested){
   if(calls>=maxCalls){stop='call-budget';break loop;}calls++;let args:unknown,result:unknown;
   try{args=JSON.parse(String(call.arguments));result=await execute(String(call.name),args);}catch(e){result={error:(e as Error).message};}
   trace.push({name:String(call.name),arguments:args??null,result});input.push({type:'function_call_output',call_id:call.call_id,output:JSON.stringify(result)});
   if(finished){stop='report-written';break loop;}
  }
  if(calls>=maxCalls){stop='call-budget';break;}
 }
 return {stop,calls,selected,selectionReason,deferred,plan,verified,verification,initialGraph,finalGraph:graph(dir),conclusion,nextStep,runs,trace,patch:await patch(dir)};
}
