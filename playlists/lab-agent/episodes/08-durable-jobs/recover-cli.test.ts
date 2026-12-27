import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,writeFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {execFile} from 'node:child_process';import {promisify} from 'node:util';import {Jobs} from './jobs.ts';import {fixture} from './tls-fixture.ts';
const exec=promisify(execFile);
test('CLI uses trusted HTTPS GETs and persists a reviewed receipt across processes',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'rtfm-recover-cli-')),db=join(dir,'jobs.sqlite'),reviewFile=join(dir,'review.json'),caFile=join(dir,'ca.pem');
 const requests:string[]=[];const task='UPID:pve:00001234:00005678:12345678:qmclone:9000:demo@pve:';
 const server=await fixture({handler(req,res){requests.push(`${req.method} ${req.url}`);assert.equal(req.headers.authorization,'PVEAPIToken=demo@pve!inventory=fixture-secret');assert.equal(req.method,'GET');res.setHeader('content-type','application/json');res.end(JSON.stringify({data:req.url?.endsWith('/config')?{description:'rtfm-plan:cli-job',name:'demo'}:{status:'running'}}));}});
 try{
  const jobs=new Jobs(db);jobs.create({id:'cli-job',node:'pve',vmid:9200,name:'demo'});jobs.set('cli-job','clone','intent');jobs.close();
  await writeFile(reviewFile,JSON.stringify({job:'cli-job',stage:'clone',task,reviewedBy:'fixture-operator',basis:'Synthetic reviewed clone receipt; not a real lab operation'}));await writeFile(caFile,server.ca);
  const env={...process.env,PROXMOX_ORIGIN:server.origin,PROXMOX_TOKEN_ID:'demo@pve!inventory',PROXMOX_TOKEN_SECRET:'fixture-secret',PROXMOX_CA_FILE:caFile};
  const args=[new URL('recover-cli.ts',import.meta.url).pathname,'--record-reviewed-task',db,reviewFile];
  const result=await exec(process.execPath,args,{env,timeout:10000});assert.equal(JSON.parse(result.stdout).status,'running');assert.equal(requests.length,2);assert.ok(!result.stdout.includes('fixture-secret'));
  const reopened=new Jobs(db);try{assert.equal(reopened.step('cli-job','clone').task,task);}finally{reopened.close();}
  await assert.rejects(exec(process.execPath,args,{env,timeout:10000}));assert.equal(requests.length,2,'repeated review rejected before API calls');
 }finally{await server.close();await rm(dir,{recursive:true,force:true});}
});
