export type Post={id:string;text:string;author_id:string;created_at:string};
export type Api={me:()=>Promise<{id:string;username:string}>;create:(text:string)=>Promise<{id:string}>;get:(id:string)=>Promise<Post>};
export function xClient(token:string,transport:typeof fetch=fetch):Api{
 if(!token.trim())throw Error('Set a user-context X_ACCESS_TOKEN');
 async function request(path:string,body?:unknown){
  let response:Response;try{response=await transport(`https://api.x.com${path}`,{method:body?'POST':'GET',headers:{authorization:`Bearer ${token}`,...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15_000)});}catch{throw Error('X transport failed; outcome may be uncertain');}
  if(!response.ok)throw Error(`X HTTP ${response.status}`);
  try{return await response.json();}catch{throw Error('Malformed X response');}
 }
 return {
  async me(){const {data}=await request('/2/users/me');if(typeof data?.id!=='string'||typeof data?.username!=='string')throw Error('Invalid identity response');return {id:data.id,username:data.username};},
  async create(text){const {data}=await request('/2/tweets',{text});if(typeof data?.id!=='string'||!data.id)throw Error('Missing created post identity');return {id:data.id};},
  async get(id){if(!/^[0-9]+$/.test(id))throw Error('Invalid post ID');const {data}=await request(`/2/tweets/${id}?tweet.fields=author_id,created_at`);if(['id','text','author_id','created_at'].some(k=>typeof data?.[k]!=='string'))throw Error('Incomplete post lookup');return {id:data.id,text:data.text,author_id:data.author_id,created_at:data.created_at};}
 };
}
