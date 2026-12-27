import {readFile,writeFile,access} from 'node:fs/promises';import {Lifecycle} from './lifecycle.ts';import {Proxmox} from './api.ts';import {ProxmoxLifecycle} from './proxmox.ts';import {inspect,releaseWorker,recoverTask} from './recovery.ts';
const [mode,path,...args]=process.argv.slice(2);let store:Lifecycle|undefined;
try{
 const counts:Record<string,number>={propose:3,approve:1,execute:2,inspect:1,'release-worker':1,'recover-task':2};if(!path||counts[mode]===undefined||args.length!==counts[mode])throw Error('Usage: cli.ts propose DB POLICY_JSON ACTION_JSON PLAN_OUT | approve DB PLAN_JSON | execute DB POLICY_JSON ID | inspect DB ID | release-worker DB REVIEW_JSON | recover-task DB POLICY_JSON REVIEW_JSON');
 if(mode!=='propose')await access(path);store=new Lifecycle(path);let result;
 if(mode==='inspect')result=inspect(store,args[0]);
 else if(mode==='approve'){const plan=JSON.parse(await readFile(args[0],'utf8'));store.approve(plan);result=store.get(plan.id);}
 else if(mode==='release-worker')result=releaseWorker(store,JSON.parse(await readFile(args[0],'utf8')));
 else{
  const policy=JSON.parse(await readFile(args[0],'utf8')),api=new Proxmox({origin:process.env.PROXMOX_ORIGIN??'',tokenId:process.env.PROXMOX_TOKEN_ID??'',tokenSecret:process.env.PROXMOX_TOKEN_SECRET??'',ca:process.env.PROXMOX_CA_FILE?await readFile(process.env.PROXMOX_CA_FILE,'utf8'):undefined}),adapter=new ProxmoxLifecycle(api,policy);
  if(mode==='propose'){result=await store.propose(JSON.parse(await readFile(args[1],'utf8')),adapter,policy);await writeFile(args[2],JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600});}
  else if(mode==='execute')result=await store.execute(args[1],adapter,policy);
  else result=await recoverTask(store,JSON.parse(await readFile(args[1],'utf8')),adapter);
 }
 console.log(JSON.stringify(result,null,2));if('state' in result&&['needs_attention','busy'].includes(result.state))process.exitCode=2;
}catch(error){console.error((error as Error).message);process.exitCode=1;}finally{store?.close();}
