import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {run,authoredCalls,type Stage} from './agent.ts';
import {scriptedModel,liveModel} from './model.ts';
import {accountClient} from './client.ts';
import {load} from './editorial.ts';
const args=process.argv.slice(2),manifest=JSON.parse(await readFile(new URL('./lesson.json',import.meta.url),'utf8'));
const stage=(args.find(a=>['connect','draft','queue'].includes(a))??manifest.defaultScenario) as Stage;
let connection;
if(args.includes('--live-account')){
 if(stage!=='connect')throw Error('--live-account is for the read-only connect lesson');
 const {account}=await load();if(!process.env.X_EXPECTED_ACCOUNT_ID)throw Error('Set X_EXPECTED_ACCOUNT_ID to the intended stable account ID');
 account.expectedId=process.env.X_EXPECTED_ACCOUNT_ID;account.expectedUsername=process.env.X_EXPECTED_USERNAME??account.expectedUsername;account.declaredScopes=(process.env.X_DECLARED_SCOPES??'').split(' ').filter(Boolean);account.provenance='Operator configuration; permissions remain unverified until endpoint evidence exists';
 connection={...accountClient(process.env.X_ACCESS_TOKEN??''),account,mode:'live' as const};
}
const report=await run(stage,args.includes('--live-model')?liveModel:scriptedModel(await authoredCalls(stage)),connection);
const dir=new URL(`./data/${stage}/${connection?'live-account':args.includes('--live-model')?'live-model':'offline'}/`,import.meta.url);await mkdir(dir,{recursive:true});
await writeFile(new URL('report.json',dir),JSON.stringify({decisionMode:args.includes('--live-model')?'live model':'authored offline decisions',...report},null,2)+'\n');
console.log(JSON.stringify({finished:report.finished,stage,identity:report.identity?.identity,drafts:report.drafts.length,queue:report.queueAfter?.items.map(i=>({id:i.draft.id,at:i.scheduledAt})),publication:report.publication,output:dir.pathname},null,2));if(!report.finished)process.exitCode=1;
