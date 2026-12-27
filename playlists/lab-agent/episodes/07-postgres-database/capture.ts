import {mkdir,writeFile,readFile} from 'node:fs/promises';import {join} from 'node:path';import {localCluster} from './local.ts';import {createDatabase,connect} from './database.ts';
const local=await localCluster();try{
 const first=await createDatabase(local.target,'demo_notes','notes_app',join(local.dir,'receipts'));
 const second=await createDatabase(local.target,'demo_reports','reports_app',join(local.dir,'receipts'));
 let duplicateRejected=false,crossDatabaseRejected=false,wrongPasswordRejected=false,createDatabaseRejected=false;
 try{await createDatabase(local.target,'demo_notes','other_app',join(local.dir,'receipts'));}catch{duplicateRejected=true;}
 const password=(await readFile(first.credentialReference,'utf8')).trim();
 for(const mode of ['cross','wrong','createdb']){const c=connect(local.target,mode==='cross'?'demo_reports':'demo_notes','notes_app',mode==='wrong'?'wrong':password);try{if(mode==='createdb')await c.unsafe('CREATE DATABASE should_not_exist');else await c`SELECT 1`;}catch{if(mode==='cross')crossDatabaseRejected=true;if(mode==='wrong')wrongPasswordRejected=true;if(mode==='createdb')createDatabaseRejected=true;}finally{await c.end({timeout:2});}}
 if(!duplicateRejected||!crossDatabaseRejected||!wrongPasswordRejected||!createDatabaseRejected)throw Error('Expected privilege checks to fail');
 const sanitize=(r:any)=>({...r,credentialReference:'ephemeral credential removed with owned cluster'});
 const result={kind:'actual disposable PostgreSQL cluster; no Proxmox guest',capturedAt:new Date().toISOString(),version:local.version,first:sanitize(first),second:sanitize(second),sameServerReused:first.serverStarted.getTime()===second.serverStarted.getTime(),duplicateRejected,crossDatabaseRejected,wrongPasswordRejected,createDatabaseRejected,vmCreations:0};
 await mkdir(new URL('recordings/',import.meta.url),{recursive:true});await writeFile(new URL('recordings/databases.json',import.meta.url),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
}finally{await local.close();}
