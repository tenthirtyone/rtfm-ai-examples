import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,stat,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {serve} from './service.ts';
import {call} from './cli.ts';
import {Queue} from './store.ts';
import {Requests} from '../09-repeatable-requests/requests.ts';
import {localCluster} from '../09-repeatable-requests/local.ts';
const review={previousRunnerStopped:true,reconciled:true,reviewedBy:'local-test',basis:'Owned local test runner only; known fixture state reviewed'};
const delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function wait(check:()=>Promise<boolean>){for(let n=0;n<100;n++){if(await check())return;await delay(30);}throw Error('Condition not observed');}
function config(dir:string){return {stateDir:dir,plansDb:join(dir,'plans.sqlite'),bootstrap:join(dir,'bootstrap.json'),postgresTarget:join(dir,'target.json')};}
test('private socket, exact command contract, pause, restart and single execution',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'rtfm-runner-'));let count=0;let service:Awaited<ReturnType<typeof serve>>|undefined;
 try{
  service=await serve(config(dir),async()=>{count++;await delay(30);return {state:'complete',result:'Synthetic service state observed'};},async id=>{if(id!=='approved')throw Error();return 'redis-vm';},10);
  assert.equal((await stat(service.socket)).mode&0o777,0o600);
  await assert.rejects(call(service.socket,'enqueue',{id:'not-approved'}));await assert.rejects(call(service.socket,'enqueue',{id:'approved',command:'anything'}));
  await call(service.socket,'enqueue',{id:'approved'});await delay(40);assert.equal(count,0);
  await assert.rejects(call(service.socket,'resume',{...review,reconciled:false}));await call(service.socket,'resume',review);
  await wait(async()=>(await call(service!.socket,'status')).work[0].state==='complete');assert.equal(count,1);
  await call(service.socket,'enqueue',{id:'approved'});await delay(30);assert.equal(count,1);
  await service.close();service=await serve(config(dir),async()=>{count++;throw Error('Must not run');},async()=> 'redis-vm',10);
  const restored=await call(service.socket,'status');assert.equal(restored.paused,true);assert.equal(restored.work[0].state,'complete');assert.equal(count,1);
 }finally{await service?.close();await rm(dir,{recursive:true,force:true});}
});
test('interrupted execution remains attention after reopening; review cannot silently requeue it',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'rtfm-runner-'));
 try{let q=new Queue(join(dir,'queue.sqlite'));q.enqueue('interrupted','redis-vm');q.set('interrupted','executing');q.close();q=new Queue(join(dir,'queue.sqlite'));q.start();assert.equal(q.status().work[0].state,'needs_attention');q.resume(review);assert.equal(q.next(),undefined);assert.throws(()=>q.retry('interrupted'),/Pause/);q.pause();q.retry('interrupted');assert.equal(q.next()!.id,'interrupted');q.close();}finally{await rm(dir,{recursive:true,force:true});}
});
test('flock launcher excludes a second process and releases after graceful termination',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'rtfm-runner-lock-')),path=join(dir,'config.json');await writeFile(path,JSON.stringify(config(dir)));
 const launch=()=>spawn('/bin/sh',['runner.sh',path],{cwd:import.meta.dirname,env:{...process.env,NODE_BIN:process.execPath},stdio:['ignore','pipe','pipe']});let child:ReturnType<typeof launch>|undefined;
 try{child=launch();await wait(async()=>{try{return (await call(join(dir,'control.sock'),'status')).paused;}catch{return false;}});const second=launch();const [code]=await once(second,'close');assert.notEqual(code,0);const backupAttempt=spawn('/bin/sh',['snapshot.sh','backup',dir,dir,join(dir,'must-not-exist')],{cwd:import.meta.dirname,env:{...process.env,NODE_BIN:process.execPath},stdio:'ignore'});const [backupCode]=await once(backupAttempt,'close');assert.notEqual(backupCode,0);await assert.rejects(stat(join(dir,'must-not-exist')));const done=once(child,'close');child.kill('SIGTERM');await done;child=undefined;
 }finally{if(child){const done=once(child,'close');child.kill('SIGTERM');await done;}await rm(dir,{recursive:true,force:true});}
});
test('service runs approved PostgreSQL request through original CLI and retains real health evidence',async()=>{
 const cluster=await localCluster(),dir=join(cluster.dir,'runner');const {mkdir}=await import('node:fs/promises');await mkdir(dir,{mode:0o700});let service:Awaited<ReturnType<typeof serve>>|undefined;
 try{const c=config(dir),credentialFile=join(dir,'provisioner.credential');await writeFile(credentialFile,cluster.target.password,{mode:0o600});await writeFile(c.postgresTarget,JSON.stringify({...cluster.target,password:undefined,credentialFile}));const registry=new Requests(join(dir,'requests.sqlite'));const spec={id:'service-postgres',kind:'postgres-database' as const,target:cluster.target.id,name:'service_notes',role:'service_app'};registry.register(spec);registry.approve(spec);registry.close();
  service=await serve(c,undefined,undefined,10);await call(service.socket,'enqueue',{id:spec.id});await call(service.socket,'resume',review);
  await wait(async()=>(await call(service!.socket,'status')).work[0].state==='complete');const verified=new Requests(join(dir,'requests.sqlite'));const r=verified.get(spec.id);assert.equal(r.state,'complete');assert.equal((r.receipt as any).details.applicationSelectOne,'verified');assert.equal(verified.db.prepare("SELECT count(*) AS n FROM events WHERE state='intent'").get()!.n,1);verified.close();assert.ok(!JSON.stringify(await call(service.socket,'status')).includes(cluster.target.password));
 }finally{await service?.close();await cluster.close();}
});
