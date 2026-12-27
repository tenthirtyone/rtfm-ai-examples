import {readFile,stat,access} from 'node:fs/promises';import {Requests,run} from './requests.ts';import {PostgresRequests} from './postgres-requests.ts';
const [mode,db,value,targetPath,...extra]=process.argv.slice(2);let store:Requests|undefined;
try{
 if(!['register','approve','run'].includes(mode)||!db||!value||extra.length||(mode==='run'?!targetPath:!!targetPath))throw Error('Usage: postgres-cli.ts register|approve REQUESTS_DB REQUEST_JSON | run REQUESTS_DB REQUEST_ID TARGET_JSON');
 if(mode!=='register')await access(db);store=new Requests(db);
 if(mode==='register'||mode==='approve'){
  const spec=JSON.parse(await readFile(value,'utf8'));if(spec.kind!=='postgres-database')throw Error('This command accepts PostgreSQL requests');
  if(mode==='register')console.log(JSON.stringify(store.register(spec),null,2));else{store.approve(spec);console.log(JSON.stringify(store.get(spec.id),null,2));}
 }else{
  const target=JSON.parse(await readFile(targetPath,'utf8'));if(typeof target.credentialFile!=='string'||((await stat(target.credentialFile)).mode&0o077)!==0)throw Error('Private provisioning credential required');
  const password=(await readFile(target.credentialFile,'utf8')).trim();if(!password)throw Error('Empty provisioning credential');
  const result=await run(store,value,new PostgresRequests({id:target.id,host:target.host,port:target.port,provisioner:target.provisioner,password}));console.log(JSON.stringify(result,null,2));if(result.status==='needs_attention')process.exitCode=2;
 }
}catch{console.error('Request not completed. Check the explicit target, approval, private credentials and retained request state. No automatic retry or cleanup was performed.');process.exitCode=1;}finally{store?.close();}
