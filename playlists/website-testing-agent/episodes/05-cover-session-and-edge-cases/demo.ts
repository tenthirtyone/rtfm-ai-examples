import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {run,checkpointPlan} from './agent.ts';
import {defaults,type Config} from './store.ts';
import {liveModel} from './model.ts';
const args=process.argv.slice(2),manifest=JSON.parse(await readFile(new URL('./lesson.json',import.meta.url),'utf8'));
const scenario=args.find(x=>['plan','adapt','investigate','reproduce','matrix','verify'].includes(x))??manifest.defaultScenario;
const output=resolve('data',scenario);await mkdir(output,{recursive:true});
if(scenario==='plan'){await writeFile(join(output,'plan.json'),JSON.stringify(checkpointPlan,null,2)+'\n');console.log(checkpointPlan);}
else{
 const cases:[string,Config][] = scenario==='adapt'?[['original',defaults],['changed',{...defaults,layout:'changed'}]]:scenario==='matrix'?[['new',defaults],['existing',{...defaults,session:'existing'}],['contaminated',{...defaults,session:'contaminated'}],['empty',{...defaults,stock:false}]]:[['broken',{...defaults,version:'broken',layout:'changed'}]];
 const results:Record<string,Awaited<ReturnType<typeof run>>>={};
 for(const [name,config] of cases)results[name]=await run(config,join(output,name),args.includes('--live')?liveModel:undefined);
 if(scenario==='reproduce'||scenario==='verify'){
  const reproduction={config:results.broken.config,customer:results.broken.customer,steps:results.broken.steps,expected:checkpointPlan.success,actual:results.broken.observedFailure,sessionAssumptions:'Fresh isolated browser context and new local fixture server; no cookies, storage or previous orders.'};
  const path=join(output,'reproduction.json');await writeFile(path,JSON.stringify(reproduction,null,2)+'\n');
  const saved=JSON.parse(await readFile(path,'utf8'));
  results.replay=await run(saved.config,join(output,'replay'),undefined,saved.steps);
  if(scenario==='verify'){
   results.fixed=await run({...saved.config,version:'fixed'},join(output,'fixed'),undefined,saved.steps);
   results.neighbor=await run({...defaults,layout:'changed',session:'existing'},join(output,'neighbor'));
  }
 }
 await writeFile(join(output,'report.json'),JSON.stringify(results,null,2)+'\n');
 const summary=Object.fromEntries(Object.entries(results).map(([name,r])=>[name,{finished:r.finished,result:r.classification,orders:r.evidence.orders.length,checkoutStatuses:r.evidence.requests.map(q=>q.status)}]));console.log(JSON.stringify(summary,null,2));
 const passed=Object.values(results).every(r=>r.finished)&&(scenario!=='reproduce'||results.replay.classification===results.broken.classification)&&(scenario!=='verify'||results.fixed.evidence.passed&&results.neighbor.evidence.passed);
 if(!passed)process.exitCode=1;
}
