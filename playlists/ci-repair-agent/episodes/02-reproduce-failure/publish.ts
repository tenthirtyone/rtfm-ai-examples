import {readFile} from 'node:fs/promises';
import {runGh,summarizeChecks} from './handoff.ts';
const [action,repo,head,base,bodyFile]=process.argv.slice(2);
if(!repo||!/^[-\w.]+\/[-\w.]+$/.test(repo))throw Error('Provide the designated OWNER/REPO explicitly');
if(action==='create'){
 if(!head||!base||!bodyFile)throw Error('Usage: publish.ts create OWNER/REPO PUSHED_BRANCH BASE_BRANCH BODY_FILE');
 const body=await readFile(bodyFile,'utf8');
 if(!body.includes('Verification'))throw Error('Use the generated reviewed PR body');
 console.log(runGh(['pr','create','--repo',repo,'--head',head,'--base',base,'--title','Fix target parser whitespace and empty entries','--body-file',bodyFile]));
}else if(action==='checks'){
 // "head" is the PR number or URL for this subcommand.
 if(!head)throw Error('Usage: publish.ts checks OWNER/REPO PR_NUMBER_OR_URL');
 // gh pr checks can exit nonzero for failing checks; query the PR rollup instead.
 const pr=JSON.parse(runGh(['pr','view',head,'--repo',repo,'--json','url,headRefOid,statusCheckRollup']));
 const checks=(pr.statusCheckRollup??[]).map((c:{name?:string;context?:string;status?:string;state?:string;conclusion?:string;detailsUrl?:string;targetUrl?:string})=>{
  const state=c.conclusion||c.state||c.status||'UNKNOWN';
  const bucket=['FAILURE','ERROR','TIMED_OUT','ACTION_REQUIRED','STARTUP_FAILURE'].includes(state)?'fail':state==='CANCELLED'?'cancel':['PENDING','QUEUED','IN_PROGRESS','WAITING','REQUESTED'].includes(state)?'pending':state==='SUCCESS'?'pass':'unknown';
  return {name:c.name??c.context??'unnamed',state,bucket,link:c.detailsUrl??c.targetUrl??''};
 });
 console.log(JSON.stringify({url:pr.url,head:pr.headRefOid,...summarizeChecks(checks)},null,2));
}else throw Error('Choose create or checks');
