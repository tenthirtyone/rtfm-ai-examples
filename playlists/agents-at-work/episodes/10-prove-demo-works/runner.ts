import {execFile} from 'node:child_process';import {mkdtemp,copyFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {randomUUID} from 'node:crypto';
export type Mode='working'|'broken'|'hang';
export async function runDemo(id:string,remainingMs:number,mode:Mode='working'){
 if(id!=='local-deadline'||!['working','broken','hang'].includes(mode))throw Error('Unknown allowlisted demo');
 if(!Number.isFinite(remainingMs)||remainingMs<1)throw Error('No execution time remaining');
 const dir=await mkdtemp(join(tmpdir(),'rtfm-video-demo-')),runId=randomUUID(),startedAt=new Date().toISOString();
 try{await copyFile(new URL('./demos/deadline.ts',import.meta.url),join(dir,'deadline.ts'));
  const execution=await new Promise<{exitCode:number|null;signal:string|null;stdout:string;stderr:string;error:boolean}>(resolve=>execFile(process.execPath,['deadline.ts',mode],{cwd:dir,timeout:Math.min(2500,remainingMs),killSignal:'SIGKILL',maxBuffer:16384,env:{PATH:process.env.PATH??''}},(error,stdout,stderr)=>resolve({exitCode:error?typeof error.code==='number'?error.code:null:0,signal:error?.signal??null,stdout,stderr,error:!!error})));
  let observed:any=null;try{observed=JSON.parse(execution.stdout);}catch{}
  const verified=!execution.error&&execution.exitCode===0&&observed?.normal?.status===200&&observed.normal.body==='ready'&&observed.slow?.outcome==='aborted'&&observed.slow.name==='TimeoutError'&&observed.observedRequests?.includes('/fast')&&observed.observedRequests?.includes('/slow');
  return {id,runId,startedAt,finishedAt:new Date().toISOString(),command:`node demos/deadline.ts ${mode}`,status:verified?'verified':'failed',checks:{processSucceeded:execution.exitCode===0&&!execution.error,normalResponse:observed?.normal?.body==='ready'&&observed?.normal?.status===200,slowRequestAborted:observed?.slow?.outcome==='aborted'&&observed?.slow?.name==='TimeoutError',bothRequestsObserved:observed?.observedRequests?.includes('/fast')&&observed?.observedRequests?.includes('/slow')||false},observed,execution};
 }finally{await rm(dir,{recursive:true,force:true});}
}
