import {readFile,writeFile,access,stat} from 'node:fs/promises';import {DatabaseCleanup,PostgresCleanup} from './database-cleanup.ts';
const [mode,path,...args]=process.argv.slice(2);let store:DatabaseCleanup|undefined;
try{
 const counts:Record<string,number>={propose:3,approve:1,execute:2,inspect:1};if(!path||counts[mode]===undefined||args.length!==counts[mode])throw Error('Usage: cleanup-cli.ts propose DB TARGET_JSON MANAGED_JSON PLAN_OUT | approve DB PLAN_JSON | execute DB TARGET_JSON ID | inspect DB ID');
 if(mode!=='propose')await access(path);store=new DatabaseCleanup(path);let result;
 if(mode==='inspect'){const operation=store.get(args[0]);result={operation,worker:store.db.prepare('SELECT * FROM db_cleanup_workers WHERE operation=?').get(args[0])??null,targetClaim:store.db.prepare('SELECT * FROM db_cleanup_claims WHERE operation=?').get(args[0])??null};}
 else if(mode==='approve'){const plan=JSON.parse(await readFile(args[0],'utf8'));store.approve(plan);result=store.get(plan.id);}
 else{
  const target=JSON.parse(await readFile(args[0],'utf8'));if(typeof target.credentialFile!=='string'||((await stat(target.credentialFile)).mode&0o077)!==0)throw Error('Private provisioning credential required');const password=(await readFile(target.credentialFile,'utf8')).trim();if(!password)throw Error('Empty credential');
  const adapter=new PostgresCleanup({id:target.id,host:target.host,port:target.port,provisioner:target.provisioner,password});
  if(mode==='propose'){result=await store.propose(JSON.parse(await readFile(args[1],'utf8')),adapter);await writeFile(args[2],JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600});}
  else result=await store.execute(args[1],adapter);
 }
 console.log(JSON.stringify(result,null,2));if('state' in result&&['needs_attention','busy'].includes(result.state))process.exitCode=2;
}catch{console.error('Database cleanup not completed. Inspect the exact approval, managed identity, selected target and retained journal. No automatic retry or cleanup was performed.');process.exitCode=1;}finally{store?.close();}
