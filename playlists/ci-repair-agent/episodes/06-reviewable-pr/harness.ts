import {cp,mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
export const buggy="return input.split(',').filter(Boolean);";
export const partial="return input.split(',').map(value => value.trim());";
export const correct="return input.split(',').map(value => value.trim()).filter(Boolean);";
export type TestRun={id:number;command:string[];exit:number|null;stdout:string;stderr:string;code:string;tests:string};
export async function workspace(){const dir=await mkdtemp(join(tmpdir(),'rtfm-ci-'));await cp(new URL('./fixtures/project/',import.meta.url),dir,{recursive:true});return dir;}
export async function cleanup(dir:string){await rm(dir,{recursive:true,force:true});}
export async function testRun(dir:string,id:number,scope:'regression'|'all'):Promise<TestRun>{
 const argv=['--test','--test-reporter=spec',...(scope==='regression'?['--test-name-pattern=trims target whitespace']:[]),'targets.test.ts'];
 // Child test runners must not inherit the outer node:test worker context.
 const env={...process.env};delete env.NODE_TEST_CONTEXT;
 const result=spawnSync(process.execPath,argv,{cwd:dir,env,encoding:'utf8',timeout:10_000});
 return {id,command:['node',...argv],exit:result.status,stdout:result.stdout??'',stderr:result.stderr??'',code:await readFile(join(dir,'targets.ts'),'utf8'),tests:await readFile(join(dir,'targets.test.ts'),'utf8')};
}
export async function diff(dir:string,healthyBaseline=false){
 const base=await workspace();
 try{
  if(healthyBaseline)await seedCorrect(base);
  const result=spawnSync('git',['diff','--no-index','--no-ext-diff','--src-prefix=a/','--dst-prefix=b/','--',join(base,'targets.ts'),join(dir,'targets.ts')],{encoding:'utf8'});
  if(result.status!==0&&result.status!==1)throw Error(result.stderr);
  return result.stdout.replaceAll(join(base,'targets.ts').slice(1),'targets.ts').replaceAll(join(dir,'targets.ts').slice(1),'targets.ts');
 }finally{await cleanup(base);}
}
export async function capturedFailure(){
 const dir=await workspace();
 try{const run=await testRun(dir,0,'regression');return {provenance:'Local fixture execution representing a CI job; not a GitHub Actions run.',runId:'fixture-ci-1042',introducedChange:await diff(dir,true),warning:'Warning: legacy.ts compatibility export is deprecated.',...run};}finally{await cleanup(dir);}
}
export async function seedCorrect(dir:string){const path=join(dir,'targets.ts');await writeFile(path,(await readFile(path,'utf8')).replace(buggy,correct));}
