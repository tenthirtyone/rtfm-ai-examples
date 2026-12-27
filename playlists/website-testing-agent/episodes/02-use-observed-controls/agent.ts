import {readFile} from 'node:fs/promises';
import {openJourney,type Observation,type Step} from './browser.ts';
import {type Config} from './store.ts';
export type Item={type?:string;[key:string]:unknown};
export type Model=(input:Item[],tools:unknown[])=>Promise<{status:string;output:Item[]}>;
export const checkpointPlan={goal:'Buy one notebook using the supplied fictional contact data',checkpoints:['Notebook available','Cart contains one notebook','Required contact fields completed','Checkout request accepted','Visible receipt matches one stored order for book-1'],success:'A click is not success: the visible receipt and stored transaction must agree.'};
const object=(properties:Record<string,unknown>={})=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
export const tools=[
 {type:'function',name:'observe',description:'Read current visible page and current control references.',parameters:object(),strict:true},
 {type:'function',name:'fill',description:'Fill a currently observed input using provided customer data.',parameters:object({ref:{type:'string'},value:{type:'string'}}),strict:true},
 {type:'function',name:'click',description:'Click a currently observed enabled button.',parameters:object({ref:{type:'string'}}),strict:true},
 {type:'function',name:'inspect_evidence',description:'Inspect screenshot, current page, checkout request/response, console and stored order state.',parameters:object(),strict:true},
 {type:'function',name:'finish',description:'Report after inspecting evidence. Success is computed from actual state.',parameters:object(),strict:true}
];
export async function run(config:Config,output:string,model?:Model,replay?:Step[]){
 const customer:Record<string,string>=JSON.parse(await readFile(new URL('./fixtures/customer.json',import.meta.url),'utf8'));
 const journey=await openJourney(config,output),events:{tool:string;args:unknown;result:unknown}[]=[];
 let inspected:Awaited<ReturnType<typeof journey.evidence>>|undefined,finished=false,stop='tool-budget',replayIndex=0;
 const input:Item[]=[{role:'developer',content:'Test only the supplied local demo checkout. Observe before acting. Use only current observed control refs and supplied customer values. Fill required fields before placing the order. After an error inspect evidence and finish; do not repair the app or change customer input to hide the defect. Distinguish page/request observations from unknown backend causes. Inspect evidence before finish.'},{role:'user',content:JSON.stringify({plan:checkpointPlan,customer})}];
 const authored:Model=async()=>{
  let name='observe',args:Record<string,unknown>={};
  const last=events.at(-1);
  if(last?.tool==='inspect_evidence')name='finish';
  else if(last&&last.result&&typeof last.result==='object'&&'controls' in last.result){
   const observation=last.result as Observation;
   if(replay){
    const step=replay[replayIndex];if(!step)name='inspect_evidence';else{const control=observation.controls.find(c=>c.name===step.name&&c.kind===(step.action==='fill'?'input':'button'));if(!control)throw Error(`Saved step unavailable: ${step.name}`);name=step.action;args={ref:control.ref,...(step.action==='fill'?{value:step.value}:{})};replayIndex++;}
   }else if(observation.text.includes('Order confirmed')||observation.text.includes('Postal code must')||observation.text.includes('Cart belongs')||observation.text.includes('Unavailable test inventory'))name='inspect_evidence';
   else{
    const missing=observation.controls.find(c=>c.kind==='input'&&c.required&&!c.value);
    if(missing){if(!(missing.name in customer))throw Error(`Missing test data for ${missing.name}`);name='fill';args={ref:missing.ref,value:customer[missing.name]};}
    else{const next=observation.controls.find(c=>c.name==='Place order'&&!c.disabled)??observation.controls.find(c=>c.name==='Add notebook'&&!c.disabled);if(next){name='click';args={ref:next.ref};}else name='inspect_evidence';}
   }
  }else if(last)name='inspect_evidence';
  return {status:'completed',output:[{type:'function_call',name,arguments:JSON.stringify(args),call_id:`authored-${events.length}`} ]};
 };
 try{
  for(let calls=0;calls<24&&!finished;){
   const response=await (model??authored)(input,tools);if(response.status!=='completed'){stop='model-incomplete';break;}input.push(...response.output);const requests=response.output.filter(x=>x.type==='function_call');if(!requests.length){stop='no-tool-call';break;}
   for(const request of requests){if(calls++>=24)break;let result:unknown,args:Record<string,unknown>={};const name=String(request.name);
    try{
     args=JSON.parse(String(request.arguments));const allowed=name==='fill'?['ref','value']:name==='click'?['ref']:[];
     if(!args||typeof args!=='object'||Array.isArray(args)||Object.keys(args).some(k=>!allowed.includes(k)))throw Error('Unexpected tool arguments');
     if(name==='observe')result=await journey.observe();
     else if(name==='click'||name==='fill'){if(name==='fill'&&!Object.values(customer).includes(String(args.value)))throw Error('Use supplied fixture values');inspected=undefined;result=await journey.act(name,String(args.ref),args.value as string|undefined);}
     else if(name==='inspect_evidence'){inspected=await journey.evidence();result=inspected;}
     else if(name==='finish'){if(!inspected)throw Error('Inspect evidence before finishing');finished=true;result={passed:inspected.passed};}
     else throw Error('Unknown tool');
    }catch(e){result={error:(e as Error).message};}
    events.push({tool:name,args,result});input.push({type:'function_call_output',call_id:request.call_id,output:JSON.stringify(result)});if(finished)break;
   }
  }
  const evidence=await journey.evidence();const failed=evidence.requests.find(r=>r.status>=400);
  const classification=evidence.passed?'passed':!config.stock?'blocked-test-data':failed?.status===409?'session-contamination':failed?'application-defect':'incomplete';
  return {mode:replay?'saved-step replay':model?'live model':'authored offline decisions',finished,stop:finished?'finished':stop,config,plan:checkpointPlan,customer,steps:journey.steps,evidence,classification,failedCheckpoint:evidence.passed?null:failed?'Checkout request accepted':'Journey not completed',observedFailure:failed??null,backendCause:'Not established by browser evidence; inspect application code separately.',events};
 }finally{await journey.close();}
}
