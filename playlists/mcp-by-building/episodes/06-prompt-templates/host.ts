import { readFile,writeFile,mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { connect } from './client.ts';
export async function ask(question:string) {
  const {client}=await connect(7);
  try {
    const discovered=await client.listTools();
    const allowed=discovered.tools.filter(t=>['get_setting','get_environment'].includes(t.name));
    console.log('DISCOVERED  '+allowed.map(t=>t.name).join(', '));
    const tools=allowed.map(t=>({type:'function',name:t.name,description:t.description,parameters:t.inputSchema,strict:false}));
    const input:any[]=[{role:'user',content:question}];
    for(let round=0;round<4;round++) {
      const payload={model:'gpt-6.3-astra',instructions:'Use the provided tools to answer the project question. For the active environment, first read active_environment, then look up that returned environment. Never execute deployment commands. Keep the final answer below 40 words.',input,tools,parallel_tool_calls:false,store:false,include:['reasoning.encrypted_content']};
      const dir=new URL('./captures/api/',import.meta.url);const key=createHash('sha256').update(JSON.stringify(payload)).digest('hex');const file=new URL(key+'.json',dir);
      let body:any;
      try {body=JSON.parse(await readFile(file,'utf8')).response;}
      catch(e) {
        if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;
        if(!process.env.OPENAI_API_KEY)throw Error('Set OPENAI_API_KEY for a new model capture.');
        const response=await fetch('https://api.openai.com/v1/responses',{method:'POST',signal:AbortSignal.timeout(90_000),headers:{'Content-Type':'application/json',Authorization:`Bearer ${process.env.OPENAI_API_KEY}`},body:JSON.stringify(payload)});
        body=await response.json();if(!response.ok)throw Error(`API ${response.status}`);
        await mkdir(dir,{recursive:true});await writeFile(file,JSON.stringify({captured_at:new Date().toISOString(),request:payload,response:body},null,2)+'\n');
      }
      if(body.status!=='completed')throw Error('Model response incomplete');
      const output=body.output??[];const calls=output.filter((item:any)=>item.type==='function_call');
      if(!calls.length) {
        const content=output.filter((x:any)=>x.type==='message').flatMap((x:any)=>x.content);
        if(content.some((x:any)=>x.type==='refusal'))throw Error('Model refused');
        const text=content.filter((x:any)=>x.type==='output_text').map((x:any)=>x.text).join('\n');
        if(!text.trim())throw Error('Empty answer');console.log('ANSWER  '+text);return;
      }
      input.push(...output);
      for(const call of calls) {
        if(!allowed.some(t=>t.name===call.name))throw Error('Tool is not in the host allowlist');
        const args=JSON.parse(call.arguments);console.log(`MODEL REQUEST  ${call.name}(${JSON.stringify(args)})`);
        const result=await client.callTool({name:call.name,arguments:args});
        console.log('MCP RESULT  '+JSON.stringify(result.structuredContent??result.content));
        input.push({type:'function_call_output',call_id:call.call_id,output:JSON.stringify(result)});
      }
    }
    throw Error('Model round limit reached');
  } finally {await client.close();}
}
