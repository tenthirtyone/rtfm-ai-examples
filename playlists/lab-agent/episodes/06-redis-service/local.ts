import {mkdtemp,writeFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {randomBytes} from 'node:crypto';import {spawn,execFileSync} from 'node:child_process';import {createServer} from 'node:net';import {setTimeout as delay} from 'node:timers/promises';import {command,type Endpoint} from './health.ts';
export async function localServer(credential?:string){
 if(credential!==undefined&&!/^[a-f0-9]{64}$/.test(credential))throw Error('Invalid test credential');
 const binary=process.env.REDIS_SERVER??'redis-server',cli=process.env.REDIS_CLI??'redis-cli';
 const version=execFileSync(binary,['--version'],{encoding:'utf8'}).trim();
 const dir=await mkdtemp(join(tmpdir(),'rtfm-redis-')),password=credential??randomBytes(32).toString('hex');let child:ReturnType<typeof spawn>|undefined;
 const port=await new Promise<number>((resolve,reject)=>{const s=createServer();s.on('error',reject);s.listen(0,'127.0.0.1',()=>{const p=(s.address() as any).port;s.close(()=>resolve(p));});});
 const endpoint:Endpoint={host:'127.0.0.1',port,username:'rtfm'};
 const config=join(dir,'redis.conf');
 await writeFile(config,`bind 127.0.0.1\nport ${port}\nprotected-mode yes\ndaemonize no\nsave ""\nappendonly no\nuser default off\nuser rtfm on >${password} ~rtfm:* +ping +set +get +del +exists\n`,{mode:0o600});
 async function stop(){if(!child||child.exitCode!==null||child.signalCode!==null)return;const owned=child;const ended=new Promise<void>(resolve=>owned.once('close',()=>resolve()));owned.kill('SIGTERM');const timer=setTimeout(()=>owned.kill('SIGKILL'),2000);await ended;clearTimeout(timer);}
 async function start(){child=spawn(binary,[config],{stdio:'ignore'});let error:Error|undefined;child.on('error',e=>error=e);for(let n=0;n<50;n++){if(error)throw Error('Redis could not start');if(child.exitCode!==null)throw Error('Redis exited before readiness');try{if(await command(endpoint,password,['PING'],cli)==='PONG')return;}catch{}await delay(50);}throw Error('Redis readiness timeout');}
 try{await start();return {endpoint,password,version,cli,stop,start,close:async()=>{await stop();await rm(dir,{recursive:true,force:true});}};}catch(error){await stop();await rm(dir,{recursive:true,force:true});throw error;}
}
