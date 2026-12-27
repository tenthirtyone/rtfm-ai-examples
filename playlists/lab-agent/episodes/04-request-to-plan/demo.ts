import {readFile} from 'node:fs/promises';import {Ledger,proposal} from './planner.ts';
const load=async(name:string)=>JSON.parse(await readFile(new URL(`fixtures/${name}.json`,import.meta.url),'utf8'));
const [p,d,i]=await Promise.all(['proposal','defaults','inventory'].map(load)),ledger=new Ledger(':memory:');
try{
 console.log('Request: Launch a new VM that runs Redis.');console.log('Interpretation: authored proposal fixture, not a model recording. No lab connection.');
 const plan=ledger.reserve(proposal(p),d,i,Date.parse(i.capturedAt));console.log('Resolved defaults and reserved capacity:',plan);
 console.log('Before approval:',ledger.get(plan.id).approved);ledger.approve(plan);console.log('After exact approval:',ledger.get(plan.id).approved);
 try{ledger.requireApproval({...plan,memoryMiB:4096});}catch(error){console.log('Changed size:',(error as Error).message);}
 try{ledger.reserve({...p,name:'too-large',memoryMiB:65536},d,i,Date.parse(i.capturedAt));}catch(error){console.log('Over budget:',(error as Error).message);}
}finally{ledger.close();}
