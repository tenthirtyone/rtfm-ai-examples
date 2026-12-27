import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm,mkdir,writeFile,readFile,stat} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {Jobs,advance} from './jobs.ts';import {Proxmox} from './api.ts';import {ProxmoxLab,type Settings} from './proxmox.ts';import {DurableProxmox} from './durable-proxmox.ts';import {recoverTask} from './recovery.ts';import {fixture} from './tls-fixture.ts';import {Ledger,type Plan} from './planner.ts';import {execFile} from 'node:child_process';import {promisify} from 'node:util';
const provision:Plan={id:'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',service:'redis',node:'pve',storage:'local-lvm',bridge:'vmbr0',templateId:9000,vmid:9200,name:'demo',cores:2,memoryMiB:2048,diskGiB:16,network:'dhcp',defaultsUsed:[],inventoryAt:'2026-12-24T12:00:00Z',inventorySource:'fictional test'};
const plan={id:provision.id,node:provision.node,vmid:provision.vmid,name:provision.name,provision};
const settings:Settings={guest:{user:'lab',identityFile:'/tmp/fixture-key',knownHostsFile:'/tmp/fixture-hosts'},publicKey:'ssh-ed25519 AAAAtest fixture',runnerId:9100,reserveMemoryMiB:12288,reserveDiskGiB:16,reservedMemoryMiB:2048,reservedDiskGiB:16};
const handle=(type:string,id:number)=>`UPID:pve:00001234:00005678:12345678:${type}:${id}:demo@pve:`;
async function setup(lostClone=false){
 const dir=await mkdtemp(join(tmpdir(),'rtfm-durable-api-'));let jobs=new Jobs(join(dir,'jobs.sqlite'));jobs.create(plan);
 const writes:string[]=[],done=new Set<string>();const state={guest:null as any,bootReady:false,installed:false,installCalls:0,failInstall:false};
 const server=await fixture({handler:async(req,res)=>{let body='';for await(const chunk of req)body+=chunk;const values=Object.fromEntries(new URLSearchParams(body)),path=req.url!.replace('/api2/json','');let data:any;
 if(req.method!=='GET')writes.push(`${req.method} ${path}`);
 if(path==='/cluster/resources?type=vm')data=[{vmid:9000,node:'pve',type:'qemu'},{vmid:9100,node:'pve',type:'qemu'},...(state.guest?[{vmid:9200,node:'pve',type:'qemu',name:'demo'}]:[])];
 else if(path.endsWith('/9000/config'))data={template:1,scsi0:'local-lvm:base,size=8G',ide2:'local-lvm:cloudinit'};
 else if(path==='/nodes/pve/status')data={memory:{free:32*1024**3}};
 else if(path.includes('/storage/'))data={active:1,avail:100*1024**3};
 else if(path.endsWith('/network'))data=[{iface:'vmbr0',active:1}];
 else if(path.endsWith('/clone')){state.guest={name:values.name,description:values.description,scsi0:'local-lvm:disk,size=8G'};if(lostClone){req.socket.destroy();return;}data=handle('qmclone',9000);}
 else if(path.includes('/tasks/')){const task=decodeURIComponent(path.split('/tasks/')[1].split('/status')[0]);data=done.has(task)?{status:'stopped',exitstatus:'OK'}:{status:'running'};}
 else if(path.endsWith('/config')){if(req.method==='PUT'){Object.assign(state.guest,values);data=null;}else data=state.guest;}
 else if(path.endsWith('/resize')){state.guest.scsi0='local-lvm:disk,size='+values.size;data=handle('resize',9200);}
 else if(path.endsWith('/status/start'))data=handle('qmstart',9200);
 else if(path.endsWith('/status/current'))data={status:'running'};
 else if(path.endsWith('/agent/network-get-interfaces'))data={result:[{name:'eth0','ip-addresses':[{'ip-address':'192.0.2.25'}]}]};
 else{res.writeHead(404);res.end();return;}res.setHeader('content-type','application/json');res.end(JSON.stringify({data}));}});
 const lab=new ProxmoxLab(new Proxmox({...server,tokenId:'demo@pve!inventory',tokenSecret:'fixture-secret'}),'pve',settings,async()=>({hostIdentityVerified:true,sshConnected:state.bootReady,cloudInitComplete:state.bootReady}));
 const adapter=new DurableProxmox(lab,{async install(){state.installCalls++;if(!state.failInstall)state.installed=true;throw Error('Synthetic SSH response interruption');},async verify(){return {complete:state.installed,evidence:{source:'synthetic service proof',installed:state.installed}};}});
 return {dir,server,state,writes,done,adapter,get jobs(){return jobs;},reopen(){jobs.close();jobs=new Jobs(join(dir,'jobs.sqlite'));},close:async()=>{jobs.close();await server.close();await rm(dir,{recursive:true,force:true});}};
}
test('lost clone response, reopened journal, resize task and boot wait never duplicate writes',async()=>{const f=await setup(true);try{
 assert.equal((await advance(f.jobs,plan.id,f.adapter)).status,'needs_attention');f.reopen();assert.equal((await advance(f.jobs,plan.id,f.adapter)).status,'needs_attention');assert.equal(f.writes.length,1);
 await recoverTask(f.jobs,{job:plan.id,stage:'clone',task:handle('qmclone',9000),reviewedBy:'fixture-operator',basis:'Synthetic clone log and destination mapping reviewed'},f.adapter);
 assert.equal((await advance(f.jobs,plan.id,f.adapter)).status,'running');f.done.add(handle('qmclone',9000));assert.equal((await advance(f.jobs,plan.id,f.adapter)).status,'running');assert.equal(f.jobs.step(plan.id,'resize').task,handle('resize',9200));
 f.reopen();f.done.add(handle('resize',9200));await advance(f.jobs,plan.id,f.adapter);f.done.add(handle('qmstart',9200));await advance(f.jobs,plan.id,f.adapter);
 assert.equal(f.jobs.step(plan.id,'guest-install').state,'queued');assert.equal(f.state.installCalls,0);await advance(f.jobs,plan.id,f.adapter);assert.equal(f.state.installCalls,0);
 f.state.bootReady=true;assert.equal((await advance(f.jobs,plan.id,f.adapter)).status,'complete');assert.equal(f.state.installCalls,1);f.reopen();assert.equal((await advance(f.jobs,plan.id,f.adapter)).status,'complete');assert.equal(f.state.installCalls,1);
 assert.deepEqual(f.writes,['POST /nodes/pve/qemu/9000/clone','PUT /nodes/pve/qemu/9200/config','PUT /nodes/pve/qemu/9200/resize','POST /nodes/pve/qemu/9200/status/start']);
 }finally{await f.close();}});
test('failed installation retains guest and requires repaired service evidence',async()=>{const f=await setup();try{for(const type of ['qmclone','resize','qmstart'])f.done.add(handle(type,type==='qmclone'?9000:9200));f.state.bootReady=true;f.state.failInstall=true;assert.equal((await advance(f.jobs,plan.id,f.adapter)).status,'needs_attention');f.reopen();await advance(f.jobs,plan.id,f.adapter);assert.equal(f.state.installCalls,1);assert.equal(f.writes.length,4);f.state.installed=true;assert.equal((await advance(f.jobs,plan.id,f.adapter)).status,'complete');assert.equal(f.state.installCalls,1);}finally{await f.close();}});
test('successful resize task cannot hide a disk-size mismatch',async()=>{const f=await setup();try{f.done.add(handle('qmclone',9000));await advance(f.jobs,plan.id,f.adapter);f.done.add(handle('resize',9200));f.state.guest.scsi0='local-lvm:disk,size=8G';assert.equal((await advance(f.jobs,plan.id,f.adapter)).status,'needs_attention');assert.ok(!f.writes.some(w=>w.endsWith('/status/start')));}finally{await f.close();}});

test('live CLI persists approved plan and observes the same task on the next process',async()=>{const f=await setup();try{const cwd=join(f.dir,'cli');await mkdir(cwd);const ledgerPath=join(cwd,'plans.sqlite'),bootstrap=join(cwd,'bootstrap.json'),ca=join(cwd,'ca.pem');const ledger=new Ledger(ledgerPath);try{ledger.db.prepare('INSERT INTO plans(id,vmid,name,plan,approved_plan) VALUES(?,?,?,?,?)').run(plan.id,provision.vmid,provision.name,JSON.stringify(provision),JSON.stringify(provision));}finally{ledger.close();}
 const publicKeyFile=join(cwd,'key.pub'),identityFile=join(cwd,'key'),knownHostsFile=join(cwd,'known-hosts');for(const file of [identityFile,knownHostsFile])await writeFile(file,'fixture only');await writeFile(publicKeyFile,settings.publicKey);await writeFile(ca,f.server.ca);await writeFile(bootstrap,JSON.stringify({runnerId:settings.runnerId,reserveMemoryMiB:settings.reserveMemoryMiB,reserveDiskGiB:settings.reserveDiskGiB,publicKeyFile,guest:{user:'lab',identityFile,knownHostsFile}}));
 const env={...process.env,PROXMOX_ORIGIN:f.server.origin,PROXMOX_TOKEN_ID:'demo@pve!inventory',PROXMOX_TOKEN_SECRET:'fixture-secret',PROXMOX_CA_FILE:ca},cli=new URL('live.ts',import.meta.url).pathname,run=promisify(execFile);
 const first=await run(process.execPath,[cli,'--begin-approved',ledgerPath,plan.id,bootstrap],{cwd,env,timeout:10000});assert.equal(JSON.parse(first.stdout).status,'running');const second=await run(process.execPath,[cli,'--resume-approved',ledgerPath,plan.id],{cwd,env,timeout:10000});assert.equal(JSON.parse(second.stdout).status,'running');assert.equal(f.writes.length,1);const credential=await readFile(join(cwd,'data',plan.id+'.credential'),'utf8');assert.match(credential.trim(),/^[a-f0-9]{64}$/);assert.ok(!first.stdout.includes(credential.trim()));assert.equal((await stat(join(cwd,'data',plan.id+'.credential'))).mode&0o077,0);
 }finally{await f.close();}});
