import {generate,type Request} from './client.ts';
import {type Entry,type Run} from './evaluate.ts';
export function outputText(raw:any){
 if(raw?.status!=='completed'||raw.error||!Array.isArray(raw.output))throw Error('Hosted response did not complete');
 const parts:string[]=[];
 for(const item of raw.output){if(item.type!=='message')continue;if(item.status!=='completed')throw Error('Hosted message did not complete');if(!Array.isArray(item.content))throw Error('Malformed hosted message');for(const c of item.content){if(c.type==='refusal')throw Error('Hosted model refused');if(c.type==='output_text'){if(typeof c.text!=='string')throw Error('Malformed output text');parts.push(c.text);}}}
 const text=parts.join('');if(!text.trim())throw Error('Hosted response has no answer');return text;
}
export async function execute(entry:Entry,transport:typeof fetch=fetch,key=process.env.OPENAI_API_KEY):Promise<Run>{
 const started=performance.now();let raw:unknown,usage:unknown;
 try{
  if(entry.provider==='local'){
   const output=await generate(entry.request as Request,()=>{},transport);raw=output;
   if(!output.complete)throw Error('Local response truncated');
   return {...entry,text:output.text,complete:true,raw,usage:output.server,latencyMs:performance.now()-started};
  }
  if(!key?.trim())throw Error('Set OPENAI_API_KEY for the hosted run');
  const response=await transport('https://api.openai.com/v1/responses',{method:'POST',headers:{authorization:`Bearer ${key}`,'content-type':'application/json'},body:JSON.stringify(entry.request),signal:AbortSignal.timeout(120_000)});
  if(!response.ok)throw Error(`Hosted API HTTP ${response.status}`);
  raw=await response.json();usage=(raw as any)?.usage;
  return {...entry,text:outputText(raw),complete:true,raw,usage,latencyMs:performance.now()-started};
 }catch(error){return {...entry,complete:false,raw,usage,error:(error as Error).message,latencyMs:performance.now()-started};}
}
