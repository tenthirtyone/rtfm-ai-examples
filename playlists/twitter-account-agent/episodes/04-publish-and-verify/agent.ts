import {publish,verify,readState,type Item as PublicationItem} from './publication.ts';
import type {Api} from './client.ts';
export type Item={type?:string;[key:string]:unknown};
export type Model=(input:Item[],tools:unknown[])=>Promise<{status:string;output:Item[]}>;
const tools=['inspect_record','publish_authorized_item','verify_post','finish'].map(name=>({type:'function',name,description:name.replaceAll('_',' '),parameters:{type:'object',properties:{},required:[],additionalProperties:false},strict:true}));
export async function run(model:Model,path:string,item:PublicationItem,api:Api,authorizedItemId:string,candidateId?:string){
 const input:Item[]=[{role:'developer',content:'Inspect the publication record, publish the externally authorized queued item if needed, then verify it. A publication response can be uncertain: never invent an ID or retry the write. Finish with the actual saved state; unresolved is a valid outcome. You cannot alter item content or authorization.'},{role:'user',content:JSON.stringify({item,candidateId:candidateId??null})}];
 const events:{tool:string;result:unknown}[]=[];let finished=false,inspected=false,verified=false;
 for(let count=0;count<10&&!finished;){
  const response=await model(input,tools);if(response.status!=='completed')break;input.push(...response.output);const calls=response.output.filter(i=>i.type==='function_call');if(!calls.length)break;
  for(const call of calls){if(count++>=10)break;let result:unknown;
   try{const args=JSON.parse(String(call.arguments));if(!args||typeof args!=='object'||Array.isArray(args)||Object.keys(args).length)throw Error('This tool accepts no arguments');
    if(call.name==='inspect_record'){inspected=true;result=await readState(path)??{status:'not-attempted'};}
    else if(call.name==='publish_authorized_item'){if(!inspected)throw Error('Inspect first');result=await publish(path,item,api,authorizedItemId);verified=false;}
    else if(call.name==='verify_post'){if(!inspected)throw Error('Inspect first');try{result=await verify(path,api,candidateId);}catch{result={state:await readState(path),note:'Verification unresolved; no candidate identity or lookup evidence available'};}verified=true;}
    else if(call.name==='finish'){if(!verified||!await readState(path))throw Error('Inspect and verify attempted publication first');finished=true;result=await readState(path);}
    else throw Error('Unknown tool');
   }catch(e){result={error:(e as Error).message};}
   events.push({tool:String(call.name),result});input.push({type:'function_call_output',call_id:call.call_id,output:JSON.stringify(result)});if(finished)break;
  }
 }
 return {finished,record:await readState(path),events};
}
