import {createServer} from 'node:http';
const mode=process.argv[2]??'working';if(!['working','broken','hang'].includes(mode))throw Error('Use working, broken or hang');
if(mode==='hang'){setInterval(()=>{},1000);}else{
 const seen:string[]=[],timers=new Set<ReturnType<typeof setTimeout>>();
 const server=createServer((req,res)=>{seen.push(req.url!);if(req.url==='/fast'){res.end('ready');return;}const timer=setTimeout(()=>{timers.delete(timer);res.end('late');},300);timers.add(timer);});
 await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const origin=`http://127.0.0.1:${(server.address() as any).port}`;
 try{const fast=await fetch(origin+'/fast',{signal:AbortSignal.timeout(1000)});const normal={status:fast.status,body:await fast.text()};const start=performance.now();let slow;
  try{const r=await fetch(origin+'/slow',{signal:mode==='working'?AbortSignal.timeout(75):undefined});slow={outcome:'response',status:r.status,body:await r.text(),elapsedMs:Math.round(performance.now()-start)};}catch(e){slow={outcome:'aborted',name:(e as Error).name,elapsedMs:Math.round(performance.now()-start)};}
  console.log(JSON.stringify({node:process.version,mode,normal,slow,observedRequests:seen,scope:'Local client cancellation only; no claim about remote rollback'}));
 }finally{for(const t of timers)clearTimeout(t);server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));}
}
