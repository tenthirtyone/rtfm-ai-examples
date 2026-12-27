import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
const [repo,head,base,bodyFile]=process.argv.slice(2);
if(!repo||!/^[-\w.]+\/[-\w.]+$/.test(repo)||!head||!base||!bodyFile)throw Error('Usage: publish.ts OWNER/DEMO_REPO PUSHED_BRANCH BASE_BRANCH BODY_FILE');
const body=await readFile(bodyFile,'utf8');if(!body.includes('## Verification'))throw Error('Use the reviewed generated PR body');
const result=spawnSync('gh',['pr','create','--repo',repo,'--head',head,'--base',base,'--title','Migrate formatter dependency with compatibility evidence','--body-file',bodyFile],{encoding:'utf8'});
if(result.status!==0)throw Error(result.stderr||`gh exited ${result.status}`);
console.log(result.stdout);
