import {mkdir,readFile,writeFile} from 'node:fs/promises';import {dirname} from 'node:path';import {Ledger,proposal} from './planner.ts';
const [action,...args]=process.argv.slice(2);let ledger:Ledger|undefined;
try{
 if(!['plan','show','approve','cancel'].includes(action??''))throw Error('Commands: plan PROPOSAL DEFAULTS INVENTORY | show ID | approve PLAN_FILE | cancel ID');
 const path=process.env.LAB_PLAN_DB??'data/plans.sqlite';await mkdir(dirname(path),{recursive:true});ledger=new Ledger(path);
 if(action==='plan'){
  if(args.length!==3)throw Error('Supply proposal, defaults and inventory JSON paths');const values=await Promise.all(args.map(async p=>JSON.parse(await readFile(p,'utf8'))));
  const plan=ledger.reserve(proposal(values[0]),values[1],values[2]);const file=`data/plan-${plan.id}.json`;await mkdir('data',{recursive:true});await writeFile(file,JSON.stringify(plan,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(plan,null,2));console.log('Reserved locally, not approved:',file);
 }else if(action==='show'){console.log(JSON.stringify(ledger.get(args[0]),null,2));}
 else if(action==='approve'){
  const displayed=JSON.parse(await readFile(args[0],'utf8'));console.log(JSON.stringify(ledger.approve(displayed),null,2));console.log('Exact local plan approved. No Proxmox action performed.');
 }else{ledger.cancel(args[0]);console.log('Local reservation cancelled; no guest deleted.');}
}catch(error){console.error((error as Error).message);process.exitCode=1;}finally{ledger?.close();}
