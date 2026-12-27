import {mkdir,writeFile} from 'node:fs/promises';
import {fixtures} from './classify.ts';import {plan,summarize,type Config,type Run} from './evaluate.ts';import {execute} from './providers.ts';import {inspect} from './inspect.ts';
if(process.argv.slice(2).join(' ')!=='--live')throw Error('Use npm run capture -- --live to send the fixture notes to OpenAI and incur API usage');
if(!process.env.OPENAI_API_KEY?.trim()||!process.env.OPENAI_MODEL?.trim())throw Error('Set OPENAI_API_KEY and OPENAI_MODEL');
const config:Config={localModel:process.env.OLLAMA_MODEL??'qwen3:8b',hostedModel:process.env.OPENAI_MODEL,trials:2};
const {cases,guide}=await fixtures(),entries=plan(cases,guide,config),runs:Run[]=[];
const dir=new URL('./data/',import.meta.url);await mkdir(dir,{recursive:true});
const path=new URL(`comparison-${new Date().toISOString().replaceAll(':','-')}.json`,dir);
const save=async()=>writeFile(path,JSON.stringify({kind:'actual paired local and hosted requests',capturedAt:new Date().toISOString(),config,cases,guide,runs,summary:summarize(cases,guide,config,runs)},null,2)+'\n');
for(const entry of entries){
 const run=await execute(entry);
 if(entry.provider==='local')run.runtime=await inspect(config.localModel).catch(()=>({error:'Runtime inspection unavailable'}));
 runs.push(run);await save();console.log(`${entry.provider} trial ${entry.trial+1} ${entry.caseId}: ${run.error??'response received'}`);
}
console.log(JSON.stringify(summarize(cases,guide,config,runs),null,2));console.log('Saved:',path.pathname);
if(runs.some(r=>r.error))process.exitCode=1;
