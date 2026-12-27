import {writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {client} from './client.ts';
import {fixture} from './fixture.ts';
import {advance,prepare} from './thread.ts';
const args=process.argv.slice(2),value=(flag:string)=>{const i=args.indexOf(flag);if(i<0||!args[i+1]||args[i+1].startsWith('--'))throw Error(`${flag} requires a value`);return args[i+1];};
if(args.includes('--live')){
 const planPath=resolve(value('--plan')),{plan}=await prepare(planPath);if(plan.accountId.startsWith('fixture-'))throw Error('Replace fixture identity before live use');
 if(!args.includes('--capabilities-reviewed'))throw Error('Review current account media and self-reply capabilities before live execution');
 const candidates=args.includes('--candidate')?JSON.parse(value('--candidate')):{};
 const result=await advance(planPath,resolve(value('--state')),client(process.env.X_ACCESS_TOKEN??''),value('--authorize'),candidates);console.log(JSON.stringify(result,null,2));if(!result.complete)process.exitCode=2;
}else{
 const dir=resolve('data/thread');await mkdir(dir,{recursive:true});const planPath=fileURLToPath(new URL('./fixtures/thread.json',import.meta.url)),prepared=await prepare(planPath),remote=await fixture(join(dir,'fixture-api.json')),api=client('fixture-token',remote.transport),statePath=join(dir,'thread.json');
 const first=await advance(planPath,statePath,api,prepared.plan.id),repeat=await advance(planPath,statePath,api,prepared.plan.id);
 const records=await remote.state(),candidates:Record<string,string>={};for(const [i,s] of repeat.state.segments.entries())if(!s.id&&records.posts[i])candidates[String(i)]=records.posts[i].id;
 const resumed=await advance(planPath,statePath,api,prepared.plan.id,candidates);
 const report={mode:'Authored offline orchestration; persistent fixture API, no live posts',media:prepared.mediaEvidence,first,repeat,candidateProvenance:'IDs supplied from fixture account records outside publication tools',resumed,apiState:await remote.state()};await writeFile(join(dir,'report.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({first:first.state.segments.map(s=>s.status),repeat:repeat.state.segments.map(s=>s.status),resumed:resumed.state.segments.map(s=>s.status),creates:report.apiState.createCalls,uploads:report.apiState.uploads.length,output:dir},null,2));if(!resumed.complete||report.apiState.createCalls!==3)process.exitCode=1;
}
