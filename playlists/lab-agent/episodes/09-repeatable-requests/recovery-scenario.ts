import {mkdtemp,rm,writeFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {spawn} from 'node:child_process';import {Requests} from './requests.ts';import {Fixture} from './fixture.ts';import {inspectExecutor} from './executor-recovery.ts';
function child(file:string,args:string[]){return new Promise<{code:number|null;signal:string|null;output:string}>((resolve,reject)=>{const p=spawn(process.execPath,[new URL(file,import.meta.url).pathname,...args],{stdio:['ignore','pipe','pipe']});let output='';p.stdout.on('data',c=>output+=c);p.stderr.resume();p.on('error',reject);p.on('close',(code,signal)=>resolve({code,signal,output}));});}
export async function recoveryScenario(){
 const dir=await mkdtemp(join(tmpdir(),'rtfm-executor-recovery-')),db=join(dir,'requests.sqlite'),external=join(dir,'fixture.sqlite'),id='crashed-request';
 try{
  const store=new Requests(db),fixture=new Fixture(external),spec={id,kind:'redis-vm' as const,target:'demo-pve',name:'demo-redis'};store.register(spec,{start:9200,end:9210,occupied:[]});store.approve(spec);store.close();fixture.close();
  const interrupted=await child('crash-worker.ts',[db,external,id]);if(interrupted.signal!=='SIGKILL')throw Error('Expected owned worker SIGKILL');
  const reopened=new Requests(db);let before;try{before=inspectExecutor(reopened,id);}finally{reopened.close();}if(!before.executor||before.request.state!=='intent')throw Error('Expected retained executor and intent');
  const blocked=await child('worker.ts',[db,external,id]);if(blocked.code!==0||JSON.parse(blocked.output).status!=='busy')throw Error('Claim did not block another worker');
  const reviewPath=join(dir,'review.json');await writeFile(reviewPath,JSON.stringify({requestId:id,expectedToken:before.executor.token,previousWorkerStopped:true,reviewedBy:'owned-scenario-controller',basis:'Waited for owned worker close event with SIGKILL; reviewed persisted intent and fixture resource before release'}));
  const release=await child('executor-cli.ts',['release-reviewed',db,reviewPath]);if(release.code!==0)throw Error('Reviewed release failed');
  const resumed=await child('worker.ts',[db,external,id]),replayed=await child('worker.ts',[db,external,id]);if(resumed.code!==0||replayed.code!==0)throw Error('Recovery worker failed');
  const check=new Fixture(external);let submissions;try{submissions=check.db.prepare('SELECT * FROM submissions').all();}finally{check.close();}if(submissions.length!==1||submissions[0].count!==1)throw Error('Unexpected submission count');
  return {source:'Actual worker SIGKILL, separate-process reviewed release and recovery; external VM is a persistent fixture',interrupted:{code:interrupted.code,signal:interrupted.signal},before,blocked:JSON.parse(blocked.output),afterRelease:JSON.parse(release.output),resumed:JSON.parse(resumed.output),replayed:JSON.parse(replayed.output),submissions};
 }finally{await rm(dir,{recursive:true,force:true});}
}
