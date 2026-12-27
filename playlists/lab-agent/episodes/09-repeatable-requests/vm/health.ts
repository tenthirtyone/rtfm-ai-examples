import {execFile} from 'node:child_process';import {randomUUID} from 'node:crypto';import {isIP} from 'node:net';
export type Endpoint={host:string;port:number;username:string};
export async function command(endpoint:Endpoint,password:string|undefined,args:string[],binary=process.env.REDIS_CLI??'redis-cli'){
 if(!isIP(endpoint.host)||!Number.isInteger(endpoint.port)||endpoint.port<1||endpoint.port>65535||endpoint.username!=='rtfm')throw Error('Invalid Redis health endpoint');
 const argv=['--no-auth-warning','--raw','-e','-h',endpoint.host,'-p',String(endpoint.port),...(password?['--user',endpoint.username]:[]),...args];
 const env={...process.env};delete env.REDISCLI_AUTH;if(password)env.REDISCLI_AUTH=password;
 return await new Promise<string>((resolve,reject)=>execFile(binary,argv,{env,timeout:5000,maxBuffer:64000},(error,stdout)=>{if(error)reject(Error('Redis command failed (connection, authentication or command error)'));else resolve(stdout.replace(/\r?\n$/,''));}));
}
export async function health(endpoint:Endpoint,password:string,binary?:string){
 if(!/^[a-f0-9]{64}$/.test(password))throw Error('Expected generated credential format');
 const key='rtfm:health:'+randomUUID(),value=randomUUID();let created=false;
 try{
  if(await command(endpoint,password,['PING'],binary)!=='PONG')throw Error('PING did not return PONG');
  if(await command(endpoint,password,['SET',key,value,'NX','EX','60'],binary)!=='OK')throw Error('Disposable SET failed');created=true;
  if(await command(endpoint,password,['GET',key],binary)!==value)throw Error('Disposable value mismatch');
  if(await command(endpoint,password,['DEL',key],binary)!=='1')throw Error('Disposable delete failed');created=false;
  if(await command(endpoint,password,['EXISTS',key],binary)!=='0')throw Error('Disposable key still exists');
  return {endpoint:`redis://${endpoint.host}:${endpoint.port}`,username:endpoint.username,ping:'PONG',writeReadDelete:'verified',keyPrefix:'rtfm:health:',credential:'not included'};
 }finally{if(created)await command(endpoint,password,['DEL',key],binary).catch(()=>{});}
}
