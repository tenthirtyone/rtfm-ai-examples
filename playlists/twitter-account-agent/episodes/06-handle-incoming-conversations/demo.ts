import {mkdir,writeFile} from 'node:fs/promises';
import {run,authoredCalls} from './agent.ts';
import {liveModel,scriptedModel} from './model.ts';
const live=process.argv.includes('--live-model'),report=await run(live?liveModel:scriptedModel(await authoredCalls()));const dir=new URL(`./data/${live?'live-model':'offline'}/`,import.meta.url);await mkdir(dir,{recursive:true});await writeFile(new URL('report.json',dir),JSON.stringify({mode:live?'live model with fictional conversations':'authored offline decisions',...report},null,2)+'\n');console.log(JSON.stringify({finished:report.finished,decisions:report.decisions.map(d=>({id:d.id,action:d.action})),sent:report.sent,output:dir.pathname},null,2));if(!report.finished)process.exitCode=1;
