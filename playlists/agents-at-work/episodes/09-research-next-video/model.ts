import type {Model,Topic} from './agent.ts';
export function scripted(topic:Topic):Model{let step=0;return async input=>{
 const previous=input.filter(i=>i.type==='function_call_output').map(i=>JSON.parse(i.output));let name:string,args:any;
 if(step++===0){name='search_channel';args={query:topic.query};}
 else if(topic.sourceId&&!previous.some(p=>p.id===topic.sourceId)){name='fetch_source';args={id:topic.sourceId};}
 else if(topic.demoId&&!previous.some(p=>p.id===topic.demoId)){name='inspect_demo';args={id:topic.demoId};}
 else{const matches=previous.find(p=>p.matches)?.matches??[],source=previous.find(p=>p.id===topic.sourceId),supported=source?.facts?.some((f:any)=>f.id===topic.claimId);name='write_brief';args={decision:topic.id==='covered'&&matches.length?'overlap':supported&&topic.demoId?'research-brief':'defer',title:topic.id==='extension'?'Stop a CLI Request from Waiting Forever':topic.question,angle:topic.id==='covered'?'Link the existing retry lesson instead of repeating it.':supported?'Show a local deadline separately from retry policy.':'The available source does not establish the requested guarantee; defer that claim.',sourceIds:source?.available?[source.id]:[],claimIds:supported?[topic.claimId]:[],overlapIds:matches.map((m:any)=>m.id),demoId:supported?topic.demoId:null,beats:supported?['Show a normal response.','Introduce a slow response and a deadline.','Explain that stopping the wait does not undo server work.']:[],next:'Connect client deadlines to the existing retry and duplicate-handling lessons.'};}
 return {status:'completed',output:[{type:'function_call',name,arguments:JSON.stringify(args),call_id:'authored-'+step}]};};}
export const liveModel:Model=async(input,tools,remainingMs)=>{
 if(!process.env.OPENAI_API_KEY||!process.env.OPENAI_MODEL)throw Error('Set OPENAI_API_KEY and an accessible tool-capable OPENAI_MODEL');
 const response=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+process.env.OPENAI_API_KEY,'Content-Type':'application/json'},signal:AbortSignal.timeout(Math.max(1,Math.min(45000,remainingMs))),body:JSON.stringify({model:process.env.OPENAI_MODEL,input,tools,parallel_tool_calls:false,store:false})});if(!response.ok)throw Error('OpenAI HTTP '+response.status);const value=await response.json();if(!Array.isArray(value.output))throw Error('Missing output');return value;
};
