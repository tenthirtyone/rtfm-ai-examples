import {spawn,execFile} from 'node:child_process';import {readFile} from 'node:fs/promises';import {createServer,createConnection} from 'node:net';import {setTimeout as delay} from 'node:timers/promises';import {sshArgs,type SshSettings} from './ssh.ts';
function base(address:string,alias:string,settings:SshSettings){return sshArgs(address,alias,settings).slice(0,-1);}
export async function bootId(address:string,alias:string,settings:SshSettings){return await new Promise<string>((resolve,reject)=>execFile('ssh',[...base(address,alias,settings),'cat /proc/sys/kernel/random/boot_id'],{timeout:10000,maxBuffer:64000},(error,stdout)=>{const value=stdout.trim();if(error||!value.match(/^[a-f0-9-]{36}$/))reject(Error('Cannot verify guest boot identity'));else resolve(value);}));}
export async function install(address:string,alias:string,settings:SshSettings,password:string){
 if(!/^[a-f0-9]{64}$/.test(password))throw Error('Invalid generated credential');const recipe=await readFile(new URL('recipes/redis-v1.sh',import.meta.url),'utf8');
 const wrapper="sudo -n /bin/bash -c 'IFS= read -r credential; recipe=$(cat); printf \"%s\\n\" \"$credential\" | /bin/bash -c \"$recipe\"'";
 return await new Promise<void>((resolve,reject)=>{const child=spawn('ssh',[...base(address,alias,settings),wrapper],{stdio:['pipe','pipe','ignore']});let output='';const timer=setTimeout(()=>child.kill('SIGTERM'),300000);child.stdout.on('data',chunk=>{output+=chunk;if(output.length>64000)child.kill('SIGTERM');});child.stdin.on('error',()=>{});child.on('error',()=>{clearTimeout(timer);reject(Error('Guest recipe transport failed; inspect partial state'));});child.on('close',code=>{clearTimeout(timer);if(code===0&&output.includes('RTFM_RECIPE_OK'))resolve();else reject(Error('Guest recipe failed or outcome uncertain; inspect partial state'));});child.stdin.end(password+'\n'+recipe);});
}
export async function tunnel(address:string,alias:string,settings:SshSettings){
 const port=await new Promise<number>((resolve,reject)=>{const s=createServer();s.on('error',reject);s.listen(0,'127.0.0.1',()=>{const p=(s.address() as any).port;s.close(()=>resolve(p));});});
 const args=base(address,alias,settings),destination=args.pop()!;
 const child=spawn('ssh',[...args,'-o','ExitOnForwardFailure=yes','-N','-L',`127.0.0.1:${port}:127.0.0.1:6379`,destination],{stdio:'ignore'});let failed=false;child.on('error',()=>{failed=true;});
 const close=async()=>{if(child.exitCode!==null||child.signalCode!==null)return;const ended=new Promise<void>(r=>child.once('close',()=>r()));child.kill('SIGTERM');const timer=setTimeout(()=>child.kill('SIGKILL'),1000);await ended;clearTimeout(timer);};
 for(let n=0;n<40;n++){
  if(failed||child.exitCode!==null){await close();throw Error('Verified SSH tunnel failed');}
  const connected=await new Promise<boolean>(resolve=>{const socket=createConnection({host:'127.0.0.1',port});socket.setTimeout(100);socket.once('connect',()=>{socket.destroy();resolve(true);});socket.once('error',()=>{socket.destroy();resolve(false);});socket.once('timeout',()=>{socket.destroy();resolve(false);});});
  if(connected)return {endpoint:{host:'127.0.0.1',port,username:'rtfm'},close};await delay(100);
 }
 await close();throw Error('SSH tunnel readiness timed out');
}
// Verify fixed recipe artifacts without printing the credential-bearing config.
export async function recipeInstalled(address:string,alias:string,settings:SshSettings){
 const command="sudo -n /bin/bash -c 'test \"$(cat /etc/rtfm-redis/recipe-version)\" = redis-v1 && systemctl is-active --quiet rtfm-redis && systemctl is-enabled --quiet rtfm-redis'";
 await new Promise<void>((resolve,reject)=>execFile('ssh',[...base(address,alias,settings),command],{timeout:10000,maxBuffer:64000},error=>error?reject(Error('Recipe and service state not verified')):resolve()));
}
