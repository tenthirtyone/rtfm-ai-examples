import type {Model,Item} from './agent.ts';
export const liveModel:Model=async(input,tools)=>{
 const key=process.env.OPENAI_API_KEY;
 if(!key)throw Error('Set OPENAI_API_KEY in .env for --live');
 const response=await fetch('https://api.openai.com/v1/responses',{
  method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},signal:AbortSignal.timeout(45_000),
  body:JSON.stringify({model:process.env.OPENAI_MODEL||'gpt-6.3-astra',input,tools,parallel_tool_calls:false})
 });
 if(!response.ok)throw Error(`OpenAI HTTP ${response.status}`);
 const result=await response.json();
 if(!Array.isArray(result.output))throw Error('Missing response output');
 return result;
};
// Authored calls for a deterministic offline demonstration, not recorded model output.
export const offlineCalls:[string,Record<string,unknown>][]=[
 ['inspect_prior',{}],['search_feed',{topic:'Lantern'}],['fetch_source',{id:'news-a'}],['fetch_source',{id:'announcement'}],
 ['save_finding',{storyId:'announcement',topic:'Lantern',summary:'CSV export is planned for February 10, corrected from February 3.',sourceIds:['news-a','announcement'],status:'primary-source'}],
 ['search_feed',{topic:'Northstar'}],['fetch_source',{id:'rumor'}],
 ['save_finding',{storyId:'rumor',topic:'Northstar',summary:'An unconfirmed post claims Northstar will release offline mode.',sourceIds:['rumor'],status:'uncorroborated'}]
];
export function scriptedModel(calls=offlineCalls):Model {
 let step=0;
 return async()=>{
  const next=calls[step++];
  const output:Item[]=next?[{type:'function_call',name:next[0],arguments:JSON.stringify(next[1]),call_id:`fixture-${step}`}]:[];
  return {status:'completed',output};
 };
}
