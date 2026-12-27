import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {dirname} from 'node:path';
import type {Post} from './client.ts';
export type FixtureState={posts:Post[];createCalls:number;loseNextResponse:boolean};
export async function fixture(path:string,loseResponse=false){
 await mkdir(dirname(path),{recursive:true});try{await readFile(path);}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;await writeFile(path,JSON.stringify({posts:[],createCalls:0,loseNextResponse:loseResponse}));}
 const state=async()=>JSON.parse(await readFile(path,'utf8')) as FixtureState;
 const transport=(async(url,options)=>{
  const u=new URL(String(url));if(u.origin!=='https://api.x.com'||new Headers(options?.headers).get('authorization')!=='Bearer fixture-token')throw Error('Unexpected fixture request');
  const json=(data:unknown,status=200)=>new Response(JSON.stringify({data}),{status,headers:{'content-type':'application/json'}});
  if(u.pathname==='/2/users/me')return json({id:'fixture-account-1',username:'rtfm_ai'});
  const database=await state();
  if(u.pathname==='/2/tweets'&&options?.method==='POST'){
   const {text}=JSON.parse(String(options.body));const post={id:String(100000+database.posts.length),text,author_id:'fixture-account-1',created_at:new Date().toISOString()};database.posts.push(post);database.createCalls++;const lose=database.loseNextResponse;database.loseNextResponse=false;await writeFile(path,JSON.stringify(database));if(lose)throw Error('Fixture response lost after commit');return json({id:post.id,text},201);
  }
  const post=database.posts.find(p=>p.id===u.pathname.split('/').at(-1));return post?json(post):json(null,404);
 }) as typeof fetch;
 return {transport,state};
}
