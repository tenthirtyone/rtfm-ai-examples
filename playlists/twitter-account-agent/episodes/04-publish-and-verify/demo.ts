import {run} from './agent.ts';
import {scriptedModel,liveModel} from './model.ts';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {publish,verify,type Item} from './publication.ts';
import {fixture} from './fixture.ts';
import {xClient} from './client.ts';
const args=process.argv.slice(2),live=args.includes('--live');
const value=(flag:string)=>{const i=args.indexOf(flag);if(i<0||!args[i+1]||args[i+1].startsWith('--'))throw Error(`${flag} requires a value`);return args[i+1];};
if(live){
 const item:Item=JSON.parse(await readFile(value('--item'),'utf8')),path=resolve(value('--state')),api=xClient(process.env.X_ACCESS_TOKEN??'');
 if(item.accountId.startsWith('fixture-'))throw Error('Replace fixture account identity before live execution');
 let result;if(args.includes('--reconcile'))result=await verify(path,api,value('--reconcile'));else if(args.includes('--verify'))result=await verify(path,api);else result=await publish(path,item,api,value('--authorize'));
 console.log(JSON.stringify(result,null,2));if(result.status!=='verified')process.exitCode=2;
}else{
 const scenario=args.includes('uncertain')?'uncertain':'publish',dir=resolve('data',scenario);await mkdir(dir,{recursive:true});
 const item:Item=JSON.parse(await readFile(new URL('./fixtures/item.json',import.meta.url),'utf8')),remote=await fixture(join(dir,'fixture-api.json'),scenario==='uncertain'),api=xClient('fixture-token',remote.transport),path=join(dir,'publication.json');
 const agent=await run(args.includes('--live-model')?liveModel:scriptedModel([['inspect_record',{}],['publish_authorized_item',{}],['verify_post',{}],['finish',{}]]),path,item,api,item.id);
 const first=agent.record;if(!first)throw Error('No publication record created');const repeat=await publish(path,item,api,item.id);
 // Represents an operator finding the candidate in the fixture's account records, not a model guessing an ID.
 const candidate=scenario==='uncertain'?(await remote.state()).posts[0]?.id:undefined;
 const final=await verify(path,api,candidate);const report={mode:args.includes('--live-model')?'live model with persistent fixture API':'authored offline decisions with persistent fixture API',agent,first,repeat,candidateProvenance:candidate?'Fixture account records supplied outside the publisher':null,final,createCalls:(await remote.state()).createCalls};
 await writeFile(join(dir,'report.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({initial:first.status,repeated:repeat.status,final:final.status,createCalls:report.createCalls,output:dir},null,2));if(!agent.finished||final.status!=='verified'||report.createCalls!==1)process.exitCode=1;
}
