import {mkdir,readFile} from 'node:fs/promises';import {Ledger} from './planner.ts';import {FixtureLab} from './fixture.ts';import {Journal,execute} from './workflow.ts';
const mode=process.argv[2]??'success';if(!['success','clone-fails','boot-fails','timeout','lost-response','wrong-host','ssh-fails','cloud-init-fails'].includes(mode))throw Error('Unknown demo scenario');
const load=async(n:string)=>JSON.parse(await readFile(new URL(`fixtures/${n}.json`,import.meta.url),'utf8'));
const [p,d,i]=await Promise.all(['proposal','defaults','inventory'].map(load));const ledger=new Ledger(':memory:');await mkdir('data',{recursive:true});
try{const plan=ledger.reserve(p,d,i,Date.parse(i.capturedAt));ledger.approve(plan);const lab=new FixtureLab(mode),journal=new Journal(`data/${plan.id}.jsonl`);
 console.log('DETERMINISTIC LAB FIXTURE. In-memory demo approval; no model or Proxmox connection.');
 try{console.log(await execute(plan,ledger,lab,journal,{polls:3,delay:async()=>{}}));}catch(error){console.log('Stopped:',(error as Error).message);process.exitCode=1;}
 console.log('Fixture write sequence:',lab.writes);console.log('Journal:',journal.path);console.log(await journal.events());
}finally{ledger.close();}
