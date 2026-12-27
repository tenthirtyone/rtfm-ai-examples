import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import type {AddressInfo} from 'node:net';
const [configFile,dependency]=process.argv.slice(2);
const config=JSON.parse(await readFile(configFile,'utf8'));
const logs:{at:string;level:string;message:string;detail?:unknown}[]=[{at:new Date().toISOString(),level:'warning',message:'The legacy metrics label is deprecated; removal is scheduled in a later release.'}];
const server=createServer(async(request,response)=>{
 const reply=(status:number,value:unknown)=>{response.writeHead(status,{'Content-Type':'application/json'});response.end(JSON.stringify(value));};
 if(request.url==='/health')return reply(200,{process:'running',rssBytes:process.memoryUsage().rss});
 if(request.url==='/diagnostics')return reply(200,{config,logs});
 if(request.url!=='/checkout')return reply(404,{error:'Unknown route'});
 try{
  const upstream=await fetch(dependency+config.inventoryPath,{signal:AbortSignal.timeout(2000)});
  const body=await upstream.json();
  logs.push({at:new Date().toISOString(),level:upstream.ok?'info':'error',message:'Inventory response',detail:{path:config.inventoryPath,status:upstream.status}});
  return reply(upstream.ok?200:503,upstream.ok?{order:'accepted',inventory:body}:{error:'Checkout unavailable',dependencyStatus:upstream.status});
 }catch(error){logs.push({at:new Date().toISOString(),level:'error',message:'Inventory request failed',detail:String(error)});return reply(503,{error:'Checkout unavailable',dependencyStatus:null});}
});
server.listen(0,'127.0.0.1',()=>process.send?.({port:(server.address() as AddressInfo).port}));
process.on('SIGTERM',()=>server.close(()=>process.exit(0)));
