import {cp,mkdtemp,readFile,rm,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,relative,dirname} from 'node:path';
import {spawnSync} from 'node:child_process';
export const docPaths=['docs/usage.md','docs/setup.md'];
export const codePaths=['tools/list.ts','src/filter.ts','issues.json','workspace.example.json','README.md'];
export type Example={id:string;doc:string;line:number;command:string;expected:string};
export async function workspace(){const dir=await mkdtemp(join(tmpdir(),'rtfm-docs-'));await cp(new URL('./fixtures/project/',import.meta.url),dir,{recursive:true});return dir;}
export async function cleanup(dir:string){await rm(dir,{recursive:true,force:true});}
export async function examples(dir:string){
 const result:Example[]=[];
 for(const doc of docPaths){
  const text=await readFile(join(dir,doc),'utf8');
  const regex=/<!-- example: ([a-z-]+) -->\s*```sh\n([^`]+)```\s*Expected output:\s*```json\n([^`]+)```/g;
  for(const match of text.matchAll(regex))result.push({id:match[1],doc,line:text.slice(0,match.index).split('\n').length,command:match[2].trim(),expected:match[3].trim()});
 }
 return result;
}
export async function runExample(source:string,id:string,setup:'none'|'developer'|'documented'){
 const example=(await examples(source)).find(e=>e.id===id);if(!example)throw Error('Unknown documented example');
 const dir=await workspace();
 try{
  for(const doc of docPaths)await cp(join(source,doc),join(dir,doc));
  const setupDoc=await readFile(join(dir,'docs/setup.md'),'utf8');
  const preamble=setupDoc.split('<!-- example:')[0];
  const setupSteps=[...preamble.matchAll(/```sh\n([^`]+)```/g)].flatMap(m=>m[1].split('\n').map(line=>line.trim()).filter(line=>line&&!line.startsWith('#')));
  if(setup==='documented'&&setupSteps.some(step=>step!=='cp workspace.example.json workspace.json'))throw Error('Unsupported setup command; no shell is executed');
  const setupExecuted=setup==='developer'||(setup==='documented'&&setupSteps.includes('cp workspace.example.json workspace.json'));
  if(setupExecuted)await cp(join(dir,'workspace.example.json'),join(dir,'workspace.json'));
  const argv=example.command.split(/\s+/);
  if(argv.length!==4||argv[0]!=='node'||argv[1]!=='tools/list.ts'||!/^--[a-z]+$/.test(argv[2])||!['open','closed','all'].includes(argv[3]))throw Error('Only the documented fixture CLI form is executable');
  const env={...process.env};delete env.NODE_TEST_CONTEXT;
  const result=spawnSync(process.execPath,argv.slice(1),{cwd:dir,env,encoding:'utf8',timeout:10_000});
  let matches=false;try{matches=JSON.stringify(JSON.parse(result.stdout))===JSON.stringify(JSON.parse(example.expected));}catch{}
  return {...example,setup,setupExecuted,exit:result.status,stdout:result.stdout,stderr:result.stderr,matchesExpected:result.status===0&&matches};
 }finally{await cleanup(dir);}
}
export async function links(dir:string){
 const results:{doc:string;target:string;kind:string;ok:boolean|null;detail:string}[]=[];
 for(const doc of docPaths){
  const text=await readFile(join(dir,doc),'utf8');
  for(const match of text.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)){
   const target=match[2];
   if(/^https?:/.test(target)){results.push({doc,target,kind:'external',ok:null,detail:'Not fetched; the fixture status check is unavailable, not a proven broken repository link.'});continue;}
   const [path,fragment]=target.split('#'),file=resolve(dir,dirname(doc),path);
   if(relative(dir,file).startsWith('..')){results.push({doc,target,kind:'local',ok:false,detail:'Outside fixture'});continue;}
   try{
    await access(file);const content=await readFile(file,'utf8');
    const exported=[...content.matchAll(/export\s+(?:async\s+)?(?:function|const|class|type|interface)\s+([A-Za-z_][\w]*)/g)].map(m=>m[1]);
    const symbol=fragment?(/^L[1-9][0-9]*$/.test(fragment)?Number(fragment.slice(1))<=content.split('\n').length&&exported.includes(match[1]):exported.includes(fragment)):true;
    results.push({doc,target,kind:fragment?'symbol':'local',ok:symbol,detail:symbol?'Resolves':'Exported symbol does not resolve'});
   }catch{results.push({doc,target,kind:'local',ok:false,detail:'File does not exist'});}
  }
 }
 return results;
}
export async function patch(dir:string){
 const base=await workspace();
 try{
  const result=spawnSync('git',['diff','--no-index','--no-ext-diff','--src-prefix=a/','--dst-prefix=b/','--',join(base,'docs'),join(dir,'docs')],{encoding:'utf8'});
  if(result.status!==0&&result.status!==1)throw Error(result.stderr);
  return result.stdout.replaceAll(base.slice(1)+'/','').replaceAll(dir.slice(1)+'/','');
 }finally{await cleanup(base);}
}
export async function audit(dir:string){
 const source=await readFile(join(dir,'tools/list.ts'),'utf8');
 const sourceLine=source.split('\n').findIndex(l=>l.includes("args[0]!=='--status'"))+1;
 return (await examples(dir)).filter(e=>e.command.includes('--state')).map(e=>({doc:e.doc,line:e.line,claim:e.command,implementation:'tools/list.ts',implementationLine:sourceLine,evidence:source.split('\n')[sourceLine-1],reason:'Documented --state option does not match the implemented --status contract.'}));
}
export async function snapshot(dir:string,paths:string[]){return Object.fromEntries(await Promise.all(paths.map(async p=>[p,await readFile(join(dir,p),'utf8')])));}
