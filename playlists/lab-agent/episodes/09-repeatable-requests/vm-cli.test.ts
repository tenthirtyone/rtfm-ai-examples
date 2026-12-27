import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,writeFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {execFile} from 'node:child_process';import {promisify} from 'node:util';import {Ledger,type Plan} from './vm/planner.ts';import {fixture} from './vm/tls-fixture.ts';
test('VM CLI registers an approved plan and resumes one clone across processes',async()=>{const dir=await mkdtemp(join(tmpdir(),'rtfm-vm-cli-'));let guest:any=null,clones=0;
 const server=await fixture({handler:async(req,res)=>{let text='';for await(const c of req)text+=c;const body=Object.fromEntries(new URLSearchParams(text)),path=req.url!;let data:any;
 if(path.endsWith('/cluster/resources?type=vm'))data=[{vmid:9000,node:'pve',type:'qemu'},{vmid:9100,node:'pve',type:'qemu'},...(guest?[{vmid:9200,node:'pve',type:'qemu',name:'demo'}]:[])];
 else if(path.endsWith('/9000/config'))data={template:1,scsi0:'local-lvm:base,size=8G',ide2:'local-lvm:cloudinit'};
 else if(path.endsWith('/nodes/pve/status'))data={memory:{free:64*1024**3}};
 else if(path.includes('/storage/'))data={active:1,avail:200*1024**3};
 else if(path.endsWith('/network'))data=[{iface:'vmbr0',active:1}];
 else if(path.endsWith('/clone')){clones++;guest={name:body.name,description:body.description,scsi0:'local-lvm:disk,size=8G'};data='UPID:pve:00001234:00005678:12345678:qmclone:9000:demo@pve:';}
 else if(path.endsWith('/9200/config'))data=guest;
 else if(path.includes('/tasks/'))data={status:'running'};
 else{res.writeHead(404);res.end();return;}res.setHeader('content-type','application/json');res.end(JSON.stringify({data}));}});
 try{const p:Plan={id:'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',service:'redis',node:'pve',storage:'local-lvm',bridge:'vmbr0',templateId:9000,vmid:9200,name:'demo',cores:2,memoryMiB:2048,diskGiB:16,network:'dhcp',defaultsUsed:[],inventoryAt:'2026-12-24T12:00:00Z',inventorySource:'fictional HTTPS fixture'};const ledgerFile=join(dir,'plans.sqlite'),registry=join(dir,'requests.sqlite'),bootstrap=join(dir,'bootstrap.json'),ca=join(dir,'ca.pem');const ledger=new Ledger(ledgerFile);try{ledger.db.prepare('INSERT INTO plans VALUES(?,?,?,?,?)').run(p.id,p.vmid,p.name,JSON.stringify(p),JSON.stringify(p));}finally{ledger.close();}
 const identityFile=join(dir,'key'),knownHostsFile=join(dir,'known-hosts'),publicKeyFile=join(dir,'key.pub');await writeFile(identityFile,'fixture');await writeFile(knownHostsFile,'fixture');await writeFile(publicKeyFile,'ssh-ed25519 AAAAtest fixture');await writeFile(ca,server.ca);await writeFile(bootstrap,JSON.stringify({runnerId:9100,reserveMemoryMiB:12288,reserveDiskGiB:16,publicKeyFile,guest:{user:'lab',identityFile,knownHostsFile}}));
 const env={...process.env,PROXMOX_ORIGIN:server.origin,PROXMOX_TOKEN_ID:'demo@pve!inventory',PROXMOX_TOKEN_SECRET:'fixture-secret',PROXMOX_CA_FILE:ca},execute=promisify(execFile),cli=new URL('vm-cli.ts',import.meta.url).pathname;
 const call=async(mode:string)=>JSON.parse((await execute(process.execPath,[cli,mode,registry,ledgerFile,p.id,...(mode==='register-approved'?[]:[bootstrap])],{cwd:dir,env,timeout:10000})).stdout);
 assert.equal((await call('register-approved')).approved,true);assert.equal((await call('run-approved')).status,'running');assert.equal((await call('run-approved')).status,'running');assert.equal(clones,1);
 const changed=new Ledger(ledgerFile);try{const next={...p,memoryMiB:4096};changed.db.prepare('UPDATE plans SET plan=?,approved_plan=? WHERE id=?').run(JSON.stringify(next),JSON.stringify(next),p.id);}finally{changed.close();}
 await assert.rejects(call('run-approved'));assert.equal(clones,1);
 }finally{await server.close();await rm(dir,{recursive:true,force:true});}
});
