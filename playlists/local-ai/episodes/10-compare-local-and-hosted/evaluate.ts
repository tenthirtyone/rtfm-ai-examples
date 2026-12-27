import {build,validate,type Case} from './classify.ts';
export type Provider='local'|'hosted';
export type Config={localModel:string;hostedModel:string;trials:number};
export type Entry={provider:Provider;caseId:string;trial:number;request:ReturnType<typeof build>|ReturnType<typeof hostedRequest>};
export type Run=Entry&{text?:string;complete?:boolean;latencyMs:number;error?:string;raw?:unknown;usage?:unknown;runtime?:unknown};
export function hostedRequest(prompt:string,model:string){return {model,input:prompt,store:false,max_output_tokens:2048,text:{format:{type:'json_schema',name:'note_classification',strict:true,schema:build({id:'schema',text:'schema'},'structured','',model).format}}};}
export function plan(cases:Case[],guide:string,config:Config){
 if(!cases.length||new Set(cases.map(c=>c.id)).size!==cases.length)throw Error('Cases need distinct IDs');
 if(!config.localModel.trim()||!config.hostedModel.trim()||!Number.isInteger(config.trials)||config.trials<2)throw Error('Specify both models and at least two trials');
 const entries:Entry[]=[];
 for(let trial=0;trial<config.trials;trial++)for(const [index,note] of cases.entries()){
  const local=build(note,'context',guide,config.localModel);local.options.seed=7+trial;
  const order:Provider[]=(trial+index)%2?['hosted','local']:['local','hosted'];
  for(const provider of order)entries.push({provider,caseId:note.id,trial,request:provider==='local'?local:hostedRequest(local.prompt,config.hostedModel)});
 }
 return entries;
}
export function median(values:number[]){const v=[...values].sort((a,b)=>a-b),i=Math.floor(v.length/2);return !v.length?null:v.length%2?v[i]:(v[i-1]+v[i])/2;}
export function summarize(cases:Case[],guide:string,config:Config,runs:Run[]){
 const expected=plan(cases,guide,config),seen=new Set<string>();
 for(const run of runs){const key=`${run.provider}/${run.caseId}/${run.trial}`;if(seen.has(key))throw Error('Duplicate result');seen.add(key);const entry=expected.find(e=>e.provider===run.provider&&e.caseId===run.caseId&&e.trial===run.trial);if(!entry||JSON.stringify(entry.request)!==JSON.stringify(run.request))throw Error('Request does not match evaluation plan');if(!Number.isFinite(run.latencyMs)||run.latencyMs<0)throw Error('Invalid latency');}
 const providers=(['local','hosted'] as const).map(provider=>{
  const rows=expected.filter(e=>e.provider===provider).map(entry=>{
   const run=runs.find(r=>r.provider===provider&&r.caseId===entry.caseId&&r.trial===entry.trial),note=cases.find(c=>c.id===entry.caseId)!;
   if(!run)return {caseId:entry.caseId,trial:entry.trial,state:'unmeasured',expected:note.expected,actual:null,correct:false,valid:false,latencyMs:null,error:null};
   let result,error=run.error;
   try{if(!error){if(!run.complete||typeof run.text!=='string')throw Error('Incomplete answer');result=validate(run.text,run.caseId,'context');}}catch(e){error=(e as Error).message;}
   return {caseId:entry.caseId,trial:entry.trial,state:error?'failed':'measured',expected:note.expected,actual:result?.category??null,correct:!error&&result?.category===note.expected,valid:!error&&Boolean(result),latencyMs:run.latencyMs,error:error??null};
  });
  const attempted=rows.filter(r=>r.state!=='unmeasured'),correct=rows.filter(r=>r.correct).length;
  return {provider,planned:rows.length,attempted:attempted.length,missing:rows.length-attempted.length,valid:rows.filter(r=>r.valid).length,correct,accuracy:attempted.length===rows.length?correct/rows.length:null,medianAttemptLatencyMs:median(attempted.map(r=>r.latencyMs!)),rows};
 });
 return {comparisonComplete:providers.every(p=>p.missing===0),providers,cost:{local:'Not measured: electricity, hardware amortization and operations',hosted:'Not priced: use recorded usage with the current price for the exact model'},interpretation:'Same application inputs and scoring, different runtimes and decoding settings. Small authored demonstration set; no general winner.'};
}
