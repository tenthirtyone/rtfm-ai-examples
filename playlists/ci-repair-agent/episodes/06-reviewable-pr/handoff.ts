import {spawnSync} from 'node:child_process';
export type Check={name:string;bucket:string;state:string;link:string};
export function summarizeChecks(checks:Check[]){
 if(!checks.length)return {state:'unknown',checks};
 if(checks.some(c=>['fail','cancel'].includes(c.bucket)))return {state:'failed',checks};
 if(checks.some(c=>c.bucket==='pending'))return {state:'pending',checks};
 if(checks.every(c=>c.bucket==='pass'))return {state:'passed',checks};
 return {state:'incomplete',checks};
}
// This entry point is only called by an explicit viewer command, never by demo.ts.
export function runGh(args:string[]){
 const result=spawnSync('gh',args,{encoding:'utf8'});
 if(result.status!==0)throw Error(result.stderr||`gh exited ${result.status}`);
 return result.stdout;
}
