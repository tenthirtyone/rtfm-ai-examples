import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {execFile} from 'node:child_process';import {promisify} from 'node:util';import {fixture} from './tls-fixture.ts';
test('CLI approval and lost-response recovery persist across separate HTTPS client processes',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'rtfm-lifecycle-cli-'));let submitted=0,complete=false;const task='UPID:pve:00001234:00005678:12345678:qmshutdown:9200:demo@pve:';
 const server=await fixture({handler:async(req,res)=>{let body='';for await(const chunk of req)body+=chunk;const path=req.url!;let data:any;
 if(path.endsWith('/cluster/resources?type=vm'))data=[{vmid:9200,node:'pve',type:'qemu'}];
 else if(path.endsWith('/config'))data={name:'demo',description:'owned',scsi0:'local-lvm:vm-9200-disk-0,size=16G',digest:'a'.repeat(40)};
 else if(path.endsWith('/status/current'))data={status:complete?'stopped':'running'};
 else if(path.endsWith('/snapshot'))data=[{name:'current'}];
 else if(path.endsWith('/status/shutdown')){assert.equal(new URLSearchParams(body).get('forceStop'),'0');submitted++;req.socket.destroy();return;}
 else if(path.includes('/tasks/'))data=complete?{status:'stopped',exitstatus:'OK'}:{status:'running'};
 else{res.writeHead(404);res.end();return;}res.setHeader('content-type','application/json');res.end(JSON.stringify({data}));}});
 try{const db=join(dir,'lifecycle.sqlite'),policy=join(dir,'policy.json'),action=join(dir,'action.json'),planFile=join(dir,'plan.json'),ca=join(dir,'ca.pem'),review=join(dir,'review.json');await writeFile(policy,JSON.stringify({protectedVmIds:[9100,9300],managed:[{node:'pve',vmid:9200,owner:'owned',disposable:true}],maxDiskGiB:64}));await writeFile(action,JSON.stringify({kind:'stop',node:'pve',vmid:9200}));await writeFile(ca,server.ca);
 const env={...process.env,PROXMOX_ORIGIN:server.origin,PROXMOX_TOKEN_ID:'demo@pve!inventory',PROXMOX_TOKEN_SECRET:'fixture-secret',PROXMOX_CA_FILE:ca},execute=promisify(execFile),cli=new URL('cli.ts',import.meta.url).pathname;
 async function call(args:string[],expected=0){try{const result=await execute(process.execPath,[cli,...args],{env,cwd:dir,timeout:10000});assert.equal(expected,0);return JSON.parse(result.stdout);}catch(error){const e=error as any;if(e.code!==expected)throw error;return e.stdout?JSON.parse(e.stdout):null;}}
 const plan=await call(['propose',db,policy,action,planFile]);assert.equal(submitted,0);const exact=await readFile(planFile,'utf8');await writeFile(planFile,JSON.stringify({...plan,impact:['changed']}));await call(['approve',db,planFile],1);assert.equal(submitted,0);await writeFile(planFile,exact);await call(['approve',db,planFile]);
 const failed=await call(['execute',db,policy,plan.id],2);assert.equal(failed.state,'needs_attention');assert.equal(submitted,1);const before=await call(['inspect',db,plan.id]);assert.equal(before.worker,null);assert.equal(before.targetClaim.operation,plan.id);
 await writeFile(review,JSON.stringify({operationId:plan.id,task,reviewedBy:'fixture-controller',basis:'Synthetic original task matched to shutdown request in this owned HTTPS fixture'}));assert.equal((await call(['recover-task',db,policy,review])).state,'running');assert.equal(submitted,1);complete=true;assert.equal((await call(['execute',db,policy,plan.id])).state,'complete');assert.equal((await call(['inspect',db,plan.id])).targetClaim,null);assert.equal(submitted,1);
 }finally{await server.close();await rm(dir,{recursive:true,force:true});}
});
