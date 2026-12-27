import {proposal} from './planner.ts';
try{
 const input=process.argv.slice(2).join(' ');if(!input.trim()||!process.env.OPENAI_API_KEY||!process.env.OPENAI_MODEL)throw Error('Set OPENAI_API_KEY and OPENAI_MODEL; supply a request string');
 const schema={type:'object',properties:{service:{type:'string',enum:['redis']},name:{type:['string','null']},cores:{type:['integer','null']},memoryMiB:{type:['integer','null']},diskGiB:{type:['integer','null']}},required:['service','name','cores','memoryMiB','diskGiB'],additionalProperties:false};
 const response=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{authorization:`Bearer ${process.env.OPENAI_API_KEY}`,'content-type':'application/json'},body:JSON.stringify({model:process.env.OPENAI_MODEL,store:false,max_output_tokens:2048,instructions:'Extract a Redis VM proposal. Leave unspecified fields null. Do not invent names or sizes. This lesson only supports Redis; refuse unrelated requests. You cannot approve or execute a plan.',input,text:{format:{type:'json_schema',name:'redis_proposal',strict:true,schema}}}),signal:AbortSignal.timeout(60000)});
 if(!response.ok)throw Error(`OpenAI HTTP ${response.status}`);const result:any=await response.json();if(result.status!=='completed'||!Array.isArray(result.output))throw Error('Incomplete model response');
 const content=result.output.filter((x:any)=>x.type==='message').flatMap((x:any)=>x.content??[]);if(content.some((x:any)=>x.type==='refusal'))throw Error('Model refused the proposal');const text=content.filter((x:any)=>x.type==='output_text').map((x:any)=>x.text).join('');
 console.log(JSON.stringify(proposal(JSON.parse(text)),null,2));
}catch(error){console.error((error as Error).message);process.exitCode=1;}
