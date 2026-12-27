import {cp,mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,basename} from 'node:path';
import {spawnSync} from 'node:child_process';
export const changedFiles=['app.ts','package.json','package-lock.json'];
export const protectedFiles=['tsconfig.json','smoke.test.mjs','compatibility.test.mjs','README.md'];
export async function copyProject(from:string|URL,to:string|URL){await cp(from,to,{recursive:true,filter:path=>basename(path)!=='node_modules'});}
export async function workspace(){const dir=await mkdtemp(join(tmpdir(),'rtfm-maintenance-'));await copyProject(new URL('./fixtures/project/',import.meta.url),dir);return dir;}
export async function cleanup(dir:string){await rm(dir,{recursive:true,force:true});}
export function command(dir:string,args:string[]){
 const env={...process.env};delete env.NODE_TEST_CONTEXT;
 const result=spawnSync('npm',args,{cwd:dir,env,encoding:'utf8',timeout:60_000,maxBuffer:2_000_000});
 return {command:['npm',...args],exit:result.status,stdout:result.stdout??'',stderr:result.stderr??'',error:result.error?.message??null};
}
export function install(dir:string,clean=true){const result=command(dir,[clean?'ci':'install','--ignore-scripts','--no-audit','--no-fund']);if(result.exit!==0)throw Error(result.stderr||result.error||'npm install failed');return result;}
export async function snapshot(dir:string,paths=changedFiles){return Object.fromEntries(await Promise.all(paths.map(async path=>[path,await readFile(join(dir,path),'utf8')])));}
export async function patch(dir:string){
 const base=await workspace();
 try{
  let output='';for(const file of changedFiles){
   const result=spawnSync('git',['diff','--no-index','--no-ext-diff','--src-prefix=a/','--dst-prefix=b/','--',join(base,file),join(dir,file)],{encoding:'utf8'});
   if(result.status!==0&&result.status!==1)throw Error(result.stderr);
   output+=result.stdout.replaceAll(base.slice(1)+'/','').replaceAll(dir.slice(1)+'/','');
  }return output;
 }finally{await cleanup(base);}
}
export function graph(dir:string){const result=command(dir,['ls','--all','--json']);if(result.exit!==0)throw Error(result.stderr);return JSON.parse(result.stdout);}
export async function cleanVerification(source:string){
 const candidate=await workspace(),rollback=await workspace();
 try{
  await copyProject(source,candidate);
  const installed=install(candidate),checks=['build','smoke','compatibility'].map(name=>command(candidate,['run',name]));
  const candidateGraph=graph(candidate);
  // A second clean fixture restores the original manifest, lock and source together.
  const restored=install(rollback),rollbackChecks=['build','smoke','compatibility'].map(name=>command(rollback,['run',name]));
  const rollbackGraph=graph(rollback);
  return {passed:checks.every(c=>c.exit===0)&&rollbackChecks.every(c=>c.exit===0),installed,checks,candidateGraph,rollback:{installed:restored,checks:rollbackChecks,graph:rollbackGraph}};
 }finally{await cleanup(candidate);await cleanup(rollback);}
}
