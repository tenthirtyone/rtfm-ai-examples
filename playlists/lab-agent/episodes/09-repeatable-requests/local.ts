import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {execFileSync} from 'node:child_process';import {createServer} from 'node:net';import {randomBytes} from 'node:crypto';import postgres from 'postgres';import type {Target} from './database.ts';
export async function localCluster(provisionPassword?:string){
 if(provisionPassword!==undefined&&!/^[a-f0-9]{64}$/.test(provisionPassword))throw Error('Invalid test credential');
 const bin=process.env.PG_BIN??'/usr/lib/postgresql/16/bin',dir=await mkdtemp(join(tmpdir(),'rtfm-postgres-')),data=join(dir,'cluster'),socket=join(dir,'socket');let started=false;
 const port=await new Promise<number>((resolve,reject)=>{const s=createServer();s.on('error',reject);s.listen(0,'127.0.0.1',()=>{const p=(s.address() as any).port;s.close(()=>resolve(p));});});
 const stop=async()=>{if(started){execFileSync(join(bin,'pg_ctl'),['-D',data,'-m','fast','-w','stop'],{stdio:'ignore'});started=false;}};
 try{
  await mkdir(socket);execFileSync(join(bin,'initdb'),['-D',data,'-U','fixture_admin','--auth-local=trust','--auth-host=scram-sha-256','--no-locale'],{stdio:'ignore'});
  await writeFile(join(data,'postgresql.auto.conf'),`listen_addresses = '127.0.0.1'\nport = ${port}\nunix_socket_directories = '${socket}'\npassword_encryption = 'scram-sha-256'\nlog_statement = 'none'\n`);
  execFileSync(join(bin,'pg_ctl'),['-D',data,'-l',join(dir,'server.log'),'-w','start'],{stdio:'ignore'});started=true;
  const admin=postgres({host:socket,port,username:'fixture_admin',database:'postgres',max:1,onnotice:()=>{}}),password=provisionPassword??randomBytes(32).toString('hex');
  let version:string;
  try{await admin.unsafe(`CREATE ROLE rtfm_provisioner LOGIN PASSWORD '${password}' NOSUPERUSER CREATEDB CREATEROLE`);const [row]=await admin`SHOW server_version`;version=row.server_version;}finally{await admin.end({timeout:2});}
  const target:Target={id:'owned-local-postgres',host:'127.0.0.1',port,provisioner:'rtfm_provisioner',password};
  return {target,dir,version,stop,close:async()=>{await stop();await rm(dir,{recursive:true,force:true});}};
 }catch(error){await stop();await rm(dir,{recursive:true,force:true});throw error;}
}
