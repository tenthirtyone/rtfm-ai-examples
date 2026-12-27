import {readFile,stat} from 'node:fs/promises';import {createDatabase} from './database.ts';
try{
 const [flag,targetFile,database,role]=process.argv.slice(2);if(flag!=='--create'||!targetFile||!database||!role||process.argv.length!==6)throw Error('Usage: node cli.ts --create TARGET_JSON DATABASE APPLICATION_ROLE');
 const config=JSON.parse(await readFile(targetFile,'utf8'));const info=await stat(config.credentialFile);if(!info.isFile()||(info.mode&0o077)!==0)throw Error('Provisioning credential requires a private file');
 const password=(await readFile(config.credentialFile,'utf8')).trim();const target={id:config.id,host:config.host,port:config.port,provisioner:config.provisioner,password};
 console.log(JSON.stringify(await createDatabase(target,database,role),null,2));
}catch(error){console.error((error as Error).message);process.exitCode=1;}
