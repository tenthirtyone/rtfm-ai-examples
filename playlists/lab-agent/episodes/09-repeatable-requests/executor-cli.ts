import {access,readFile} from 'node:fs/promises';import {Requests} from './requests.ts';import {inspectExecutor,releaseReviewed} from './executor-recovery.ts';
const [mode,path,value,...extra]=process.argv.slice(2);let store:Requests|undefined;
try{
 if(!['inspect','release-reviewed'].includes(mode)||!path||!value||extra.length)throw Error('Usage: executor-cli.ts inspect REQUESTS_DB REQUEST_ID | release-reviewed REQUESTS_DB REVIEW_JSON');
 await access(path);store=new Requests(path);const result=mode==='inspect'?inspectExecutor(store,value):releaseReviewed(store,JSON.parse(await readFile(value,'utf8')));console.log(JSON.stringify(result,null,2));
}catch(error){console.error((error as Error).message);process.exitCode=1;}finally{store?.close();}
