import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {examples,runExample,links,patch,audit,docPaths,codePaths,snapshot} from './harness.ts';
export type Item={type?:string;[key:string]:unknown};
export type Model=(input:Item[],tools:unknown[])=>Promise<{status:string;output:Item[]}>;
const obj=(properties:Record<string,unknown>)=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false}),str={type:'string'};
export const tools=[
 {name:'read_change',description:'Read the authored code-change fixture and simulated external availability evidence.',parameters:obj({})},
 {name:'read_file',description:'Read an allowed fixture source or documentation file.',parameters:obj({path:str})},
 {name:'find_drift',description:'Map the obsolete fixture CLI option to documentation and implementation line references.',parameters:obj({})},
 {name:'list_examples',description:'Extract runnable fixture commands and documented expected JSON.',parameters:obj({})},
 {name:'run_example',description:'Run one named example in a fresh copy with no setup, developer config, or documented setup.',parameters:obj({id:str,setup:{type:'string',enum:['none','developer','documented']}})},
 {name:'check_references',description:'Check local paths/exported symbols, distinguishing unverified external availability.',parameters:obj({})},
 {name:'replace_documentation',description:'Make one exact replacement in docs/usage.md or docs/setup.md. Application code cannot change.',parameters:obj({path:str,before:str,after:str})},
 {name:'verify_all',description:'Run all documented examples from fresh workspaces using documented setup, check references and unchanged code.',parameters:obj({})},
 {name:'finish',description:'Save an evidence-backed conclusion and next step. Verification is calculated independently.',parameters:obj({conclusion:str,nextStep:str})}
].map(t=>({type:'function',strict:true,...t}));
type Verification={passed:boolean;docs:Record<string,string>;examples:Awaited<ReturnType<typeof runExample>>[];references:Awaited<ReturnType<typeof links>>;codeUnchanged:boolean};
export async function investigate(dir:string,model:Model,options:{allowEdits?:boolean;maxCalls?:number}={}){
 const maxCalls=options.maxCalls??24;if(!Number.isInteger(maxCalls)||maxCalls<1)throw Error('Invalid tool budget');
 const originalCode=await snapshot(dir,codePaths),runs:Awaited<ReturnType<typeof runExample>>[]=[],trace:{name:string;arguments:unknown;result:unknown}[]=[];
 let finished=false,conclusion='',nextStep='',stop='model-finished',calls=0;
 let verification:Verification|null=null;
 const input:Item[]=[{role:'user',content:JSON.stringify({allowEdits:options.allowEdits===true,task:'Investigate documentation drift against the fixture implementation. Read the change and relevant code. Distinguish stale options from missing setup by running examples in fresh workspaces. Inspect related links and exported symbols; external availability is separate from repository correctness. If edits are permitted, correct only supported documentation claims and setup steps, preserve unrelated prose, and verify all affected examples. Do not change application code or expected results to hide failures. Finish with evidence and remaining uncertainty.'})}];
 async function execute(name:string,raw:unknown):Promise<unknown>{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Arguments must be an object');
  const a=raw as Record<string,unknown>,spec=tools.find(t=>t.name===name);if(!spec)throw Error('Unknown tool');
  const keys=Object.keys(spec.parameters.properties);if(Object.keys(a).length!==keys.length||keys.some(k=>!(k in a)))throw Error('Unexpected arguments');
  if(name==='read_change')return JSON.parse(await readFile(new URL('./fixtures/change.json',import.meta.url),'utf8'));
  if(name==='read_file'){
   if(typeof a.path!=='string'||![...docPaths,...codePaths].includes(a.path))throw Error('Unknown fixture file');return await readFile(join(dir,a.path),'utf8');
  }
  if(name==='find_drift')return await audit(dir);
  if(name==='list_examples')return await examples(dir);
  if(name==='check_references')return await links(dir);
  if(name==='run_example'){
   if(typeof a.id!=='string'||!['none','developer','documented'].includes(String(a.setup)))throw Error('Invalid example selection');
   const result=await runExample(dir,a.id,a.setup as 'none'|'developer'|'documented');runs.push(result);return result;
  }
  if(name==='replace_documentation'){
   if(!options.allowEdits)throw Error('This scenario is read-only');
   if(typeof a.path!=='string'||!docPaths.includes(a.path)||typeof a.before!=='string'||!a.before||typeof a.after!=='string'||a.after.length>4000)throw Error('Only bounded documentation replacements are permitted');
   const path=join(dir,a.path),before=await readFile(path,'utf8');if(before.split(a.before).length!==2)throw Error('Replacement must match exactly once');
   const expectedBefore=(await examples(dir)).map(e=>[e.id,e.expected]);
   const after=before.replace(a.before,a.after);await writeFile(path,after);
   const expectedAfter=(await examples(dir)).map(e=>[e.id,e.expected]);
   if(JSON.stringify(expectedBefore)!==JSON.stringify(expectedAfter)){await writeFile(path,before);throw Error('Do not remove examples or change expected results');}
   verification=null;return {patch:await patch(dir)};
  }
  if(name==='verify_all'){
   const results=[];for(const example of await examples(dir)){const result=await runExample(dir,example.id,'documented');results.push(result);runs.push(result);}
   const references=await links(dir),codeUnchanged=JSON.stringify(originalCode)===JSON.stringify(await snapshot(dir,codePaths));
   verification={passed:results.length===3&&results.every(r=>r.matchesExpected)&&references.filter(r=>r.kind!=='external').every(r=>r.ok)&&codeUnchanged,docs:await snapshot(dir,docPaths),examples:results,references,codeUnchanged};return verification;
  }
  if(typeof a.conclusion!=='string'||!a.conclusion.trim()||typeof a.nextStep!=='string'||!a.nextStep.trim())throw Error('Provide conclusion and next step');
  conclusion=a.conclusion;nextStep=a.nextStep;finished=true;return {saved:true};
 }
 loop:for(let turn=0;turn<=maxCalls;turn++){
  const response=await model(input,tools);if(response.status!=='completed'){stop='incomplete-response';break;}
  if(response.output.some(i=>i.type==='message'&&Array.isArray(i.content)&&i.content.some(c=>c.type==='refusal'))){stop='refusal';break;}
  input.push(...response.output);const requested=response.output.filter(i=>i.type==='function_call');if(!requested.length)break;
  for(const call of requested){
   if(calls>=maxCalls){stop='call-budget';break loop;}calls++;
   let args:unknown,result:unknown;try{args=JSON.parse(String(call.arguments));result=await execute(String(call.name),args);}catch(e){result={error:(e as Error).message};}
   trace.push({name:String(call.name),arguments:args??null,result});input.push({type:'function_call_output',call_id:call.call_id,output:JSON.stringify(result)});
   if(finished){stop='report-written';break loop;}
  }
  if(calls>=maxCalls){stop='call-budget';break;}
 }
 const checked=verification as Verification|null;
 return {stop,calls,conclusion,nextStep,verified:checked?.passed??false,verification:checked,runs,trace,patch:await patch(dir),codeUnchanged:JSON.stringify(originalCode)===JSON.stringify(await snapshot(dir,codePaths))};
}
