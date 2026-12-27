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

export type Call = [string,Record<string,unknown>];
// Authored test/demo decisions, never presented as a captured model trace.
export function scriptedModel(calls:Call[]):Model {
 let index=0;
 return async()=>{
  const next=calls[index++];
  const output:Item[]=next?[{type:'function_call',name:next[0],arguments:JSON.stringify(next[1]),call_id:`scripted-${index}`}]:[];
  return {status:'completed',output};
 };
}
