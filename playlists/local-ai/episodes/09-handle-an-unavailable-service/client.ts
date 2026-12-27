export function endpoint(value=process.env.OLLAMA_URL??'http://127.0.0.1:11434') {
 const u=new URL(value);
 if(u.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(u.hostname)||u.username||u.password||u.pathname!=='/'||u.search||u.hash) throw Error('Use a loopback HTTP origin');
 return u.origin;
}
export async function answer(prompt:string,url=endpoint(),timeoutMs=120_000,transport:typeof fetch=fetch) {
 if(!prompt.trim()) throw Error('Supply a nonempty prompt');
 const signal=AbortSignal.timeout(timeoutMs);
 let response:Response;
 try {
  response=await transport(url+'/api/generate',{method:'POST',headers:{'content-type':'application/json'},signal,body:JSON.stringify({model:'qwen3:8b',prompt,stream:false,think:false,options:{temperature:0,seed:7,num_ctx:512,num_predict:32,num_gpu:0}})});
 } catch {
  if(signal.aborted) throw Error(`Local model timed out after ${timeoutMs}ms; no answer accepted`);
  throw Error(`Local model unavailable at ${url}; start the service and retry`);
 }
 if(response.status===404) throw Error('Model qwen3:8b was not found; check the installed model list');
 if(!response.ok) throw Error(`Local model HTTP ${response.status}; no answer accepted`);
 let result:any;
 try { result=await response.json(); } catch {
  if(signal.aborted) throw Error(`Local model timed out after ${timeoutMs}ms; no answer accepted`);
  throw Error('Local model response was interrupted or invalid JSON; no answer accepted');
 }
 if(!result||result.error||result.done!==true||result.done_reason!=='stop'||typeof result.response!=='string'||!result.response.trim()) throw Error('Local model returned an incomplete or empty answer; no answer accepted');
 return result;
}
