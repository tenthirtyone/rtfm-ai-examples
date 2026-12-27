export type Identity={id:string;username:string;name:string};
export type Transport=typeof fetch;
export function accountClient(token:string,transport:Transport=fetch){
 if(!token.trim())throw Error('Set a user-context X_ACCESS_TOKEN');
 return {
  async me():Promise<Identity>{
   let response:Response;try{response=await transport('https://api.x.com/2/users/me',{headers:{authorization:`Bearer ${token}`},signal:AbortSignal.timeout(15_000)});}catch{throw Error('X identity request failed; transport details omitted to protect credentials');}
   if(!response.ok)throw Error(`X identity request returned HTTP ${response.status}`);
   let body:unknown;try{body=await response.json();}catch{throw Error('Invalid X identity response');}
   const data=(body as {data?:Identity})?.data;
   if(!data||['id','username','name'].some(k=>typeof data[k as keyof Identity]!=='string'||!data[k as keyof Identity]))throw Error('Incomplete X identity response');
   return {id:data.id,username:data.username,name:data.name};
  }
 };
}
export function fixtureTransport(identity:Identity={id:'fixture-account-1',username:'rtfm_ai',name:'RTFM AI fixture'},status=200):Transport{
 return (async(url,options)=>{
  if(String(url)!=='https://api.x.com/2/users/me'||!new Headers(options?.headers).get('authorization')?.startsWith('Bearer '))throw Error('Fixture request contract failed');
  return new Response(JSON.stringify(status===200?{data:identity}:{error:'fixture error'}),{status,headers:{'content-type':'application/json'}});
 }) as Transport;
}
