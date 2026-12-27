import {createServer} from 'node:http';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {localServer} from '../08-durable-jobs/local-redis.ts';
// Local acceptance fixture only: no connection to an SSH server or a guest VM.
export async function sshFixture(bin:string){
 let redis:Awaited<ReturnType<typeof localServer>>|undefined,installs=0;
 const server=createServer(async(req,res)=>{try{
  if(req.url==='/install'&&req.method==='POST'){let password='';for await(const c of req)password+=c;if(redis)throw Error('Duplicate recipe submission');redis=await localServer(password);installs++;res.end('installed');}
  else if(req.url==='/endpoint'&&redis)res.end(JSON.stringify(redis.endpoint));
  else if(req.url==='/recipe'&&redis)res.end('ready');
  else{res.statusCode=409;res.end('not ready');}
 }catch{res.statusCode=500;res.end('fixture failed');}});
 await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const origin=`http://127.0.0.1:${(server.address() as any).port}`;
 const script=`#!${process.execPath}
import {createServer,createConnection} from 'node:net';
const origin=${JSON.stringify(origin)},args=process.argv.slice(2),command=args.at(-1);
if(args.includes('-N')){
 const endpoint=await (await fetch(origin+'/endpoint')).json();
 const port=Number(args[args.indexOf('-L')+1].split(':')[1]);
 const sockets=new Set();const server=createServer(client=>{const remote=createConnection(endpoint.port,endpoint.host);sockets.add(client);sockets.add(remote);client.on('error',()=>remote.destroy());remote.on('error',()=>client.destroy());client.on('close',()=>{sockets.delete(client);remote.destroy();});remote.on('close',()=>{sockets.delete(remote);client.destroy();});client.pipe(remote).pipe(client);});
 server.listen(port,'127.0.0.1');process.on('SIGTERM',()=>{for(const s of sockets)s.destroy();server.close();});
}else if(command==='cloud-init status --wait')console.log('status: done');
else if(command.includes('IFS= read -r credential')){let input='';for await(const c of process.stdin)input+=c;const response=await fetch(origin+'/install',{method:'POST',body:input.split('\\n')[0]});if(!response.ok)process.exitCode=1;else console.log('RTFM_RECIPE_OK');}
else if(command.includes('recipe-version')){if(!(await fetch(origin+'/recipe')).ok)process.exitCode=1;}
else process.exitCode=1;
`;
 await writeFile(join(bin,'ssh'),script,{mode:0o700});
 return {get installs(){return installs;},get redis(){return redis;},async close(){await redis?.close();await new Promise<void>(r=>server.close(()=>r()));}};
}
