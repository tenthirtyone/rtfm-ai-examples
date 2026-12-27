import {createServer} from 'node:http';
import {chmod,lstat,unlink} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Queue,type Work} from './store.ts';
import {config,approved,execute,type Config} from './executor.ts';
export async function serve(c:Config,run:(item:Work)=>Promise<{state:string;result:string}>=item=>execute(c,item),authorize:(id:string)=>Promise<Work['kind']>=id=>approved(c,id),interval=3000){
 process.umask(0o077);const store=new Queue(join(c.stateDir,'queue.sqlite')),socket=join(c.stateDir,'control.sock');store.start();
 // The runner.sh flock must already be held. Only remove a stale socket, never a file.
 try{if(!(await lstat(socket)).isSocket())throw Error('Control path is not a socket');await unlink(socket);}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;}
 let active:Promise<void>|undefined,closing=false;
 const tick=()=>{if(active||closing||store.paused())return;const item=store.next();if(!item)return;store.set(item.id,'executing');active=(async()=>{try{const r=await run(item);store.set(item.id,['complete','running','in_progress','needs_attention'].includes(r.state)?r.state:'needs_attention',r.result);}catch{store.set(item.id,'needs_attention','Execution interrupted; inspect original request journal');}finally{active=undefined;}})();};
 const server=createServer(async(req,res)=>{
  res.setHeader('Content-Type','application/json');
  try{
   if(req.method==='GET'&&req.url==='/status'){res.end(JSON.stringify({...store.status(),executing:!!active}));return;}
   if(req.method!=='POST'||!['/enqueue','/pause','/resume','/reconcile'].includes(req.url??''))throw Error('Unknown command');
   let body='';for await(const chunk of req){body+=chunk;if(body.length>8192)throw Error('Request too large');}
   const value=JSON.parse(body||'{}');
   if(req.url==='/pause')store.pause();
   else if(req.url==='/resume')store.resume(value);
   else{if(Object.keys(value).join(',')!=='id')throw Error('Only request ID accepted');const kind=await authorize(value.id);if(req.url==='/enqueue')store.enqueue(value.id,kind);else store.retry(value.id);}
   res.end(JSON.stringify(store.status()));
  }catch{res.statusCode=400;res.end(JSON.stringify({error:'Command rejected; check approval, paused state and reviewed evidence'}));}
 });
 await new Promise<void>((resolveReady,reject)=>{server.once('error',reject);server.listen(socket,()=>resolveReady());});await chmod(socket,0o600);
 const timer=setInterval(tick,interval);
 return {socket,store,async close(){closing=true;store.pause();clearInterval(timer);await new Promise<void>(r=>server.close(()=>r()));await active;store.close();}};
}
async function main(){if(process.argv.length!==3)throw Error('Use runner.sh CONFIG_JSON');const c=await config(process.argv[2]);const running=await serve(c);console.log('Harness control socket ready; execution paused');let stopping=false;const stop=async()=>{if(stopping)return;stopping=true;await running.close();};process.on('SIGTERM',stop);process.on('SIGINT',stop);}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(()=>{console.error('Runner failed; inspect private state and service configuration');process.exitCode=1;});
