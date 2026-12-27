import {mkdir,writeFile} from 'node:fs/promises';import {health,command} from './health.ts';import {localServer} from './local.ts';
const server=await localServer();try{
 const initial=await health(server.endpoint,server.password,server.cli);
 let unauthenticatedRejected=false,wrongCredentialRejected=false,adminCommandRejected=false;
 try{await command(server.endpoint,undefined,['PING'],server.cli);}catch{unauthenticatedRejected=true;}
 try{await command(server.endpoint,'bad',['PING'],server.cli);}catch{wrongCredentialRejected=true;}
 try{await command(server.endpoint,server.password,['CONFIG','GET','port'],server.cli);}catch{adminCommandRejected=true;}
 if(!unauthenticatedRejected||!wrongCredentialRejected||!adminCommandRejected)throw Error('Authentication/ACL rejection expected');
 await server.stop();let stoppedRejected=false;try{await health(server.endpoint,server.password,server.cli);}catch{stoppedRejected=true;}if(!stoppedRejected)throw Error('Stopped service cannot pass');
 await server.start();const afterRestart=await health(server.endpoint,server.password,server.cli);
 const result={kind:'actual disposable Redis process on loopback; not a guest VM or guest reboot',capturedAt:new Date().toISOString(),version:server.version,initial,unauthenticatedRejected,wrongCredentialRejected,adminCommandRejected,stoppedRejected,afterRestart,secretHandling:'Ephemeral credential and temporary config deleted; no password in this capture'};
 await mkdir(new URL('recordings/',import.meta.url),{recursive:true});await writeFile(new URL('recordings/local-service.json',import.meta.url),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
}finally{await server.close();}
