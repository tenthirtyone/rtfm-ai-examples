import {mkdtemp,readFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {execFileSync} from 'node:child_process';import {createServer} from 'node:https';import type {RequestListener} from 'node:http';
export async function fixture(options:{wrongHostname?:boolean;handler?:RequestListener}={}){
 const dir=await mkdtemp(join(tmpdir(),'rtfm-pve-tls-'));
 try{
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',join(dir,'key.pem'),'-out',join(dir,'cert.pem'),'-days','1','-subj','/CN=rtfm-test-only','-addext',`subjectAltName=IP:${options.wrongHostname?'127.0.0.2':'127.0.0.1'}`],{stdio:'ignore'});
  const ca=await readFile(join(dir,'cert.pem'),'utf8'),key=await readFile(join(dir,'key.pem'),'utf8');let requests=0;
  const server=createServer({key,cert:ca},(req,res)=>{requests++;if(options.handler){options.handler(req,res);return;}
   res.setHeader('content-type','application/json');
   if(req.headers.authorization==='PVEAPIToken=demo@pve!restricted=fixture-secret'){res.writeHead(403);res.end(JSON.stringify({data:null}));return;}
   if(req.headers.authorization!=='PVEAPIToken=demo@pve!inventory=fixture-secret'){res.writeHead(401);res.end(JSON.stringify({data:null}));return;}
   if(req.method!=='GET'){res.writeHead(405);res.end();return;}
   const data=req.url==='/api2/json/nodes'?[{node:'demo-pve',status:'online',unneeded:'omitted'}]:req.url==='/api2/json/cluster/resources?type=vm'?[{vmid:101,node:'demo-pve',type:'qemu',name:'demo-runner',status:'running'}]:null;
   res.writeHead(data?200:404);res.end(JSON.stringify({data}));
  });
  await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  return {origin:`https://127.0.0.1:${(server.address() as any).port}`,ca,requests:()=>requests,close:async()=>{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));await rm(dir,{recursive:true,force:true});}};
 }catch(error){await rm(dir,{recursive:true,force:true});throw error;}
}
