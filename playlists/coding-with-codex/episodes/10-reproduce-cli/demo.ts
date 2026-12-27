import { readFile,writeFile,mkdtemp,mkdir,cp,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
const here=fileURLToPath(new URL('.',import.meta.url));
const [episode,mode]=process.argv.slice(2);
const dir=await mkdtemp(join(tmpdir(),'rtfm-codex-demo-'));
function command(argv:string[],cwd=dir,expected=0,show=true,env:NodeJS.ProcessEnv=process.env){
 const result=spawnSync(argv[0],argv.slice(1),{cwd,env,encoding:'utf8'});
 if(show){console.log('$ '+argv.map(a=>/^[a-zA-Z0-9_./:=|+-]+$/.test(a)?a:"'"+a.replaceAll("'", "'\"'\"'")+"'").join(' '));if(result.stdout)console.log(result.stdout.trimEnd());if(result.stderr)console.log(result.stderr.trimEnd());console.log('EXIT  '+result.status);}
 assert.equal(result.status,expected,`${argv.join(' ')}: ${result.stderr}`);return result;
}
async function stage(name:string){await cp(join(here,'cli'),join(dir,'app'),{recursive:true});await cp(join(here,'snapshots',name),join(dir,'app/tracker.ts'));return join(dir,'app');}
function cli(app:string,args:string[],expected=0){return command(['node','main.ts',...args],app,expected,true,{...process.env,ISSUE_FILE:join(app,'issues.json')});}
async function patch(before:string,after:string){command(['git','diff','--no-index','--',join(here,'snapshots',before),join(here,'snapshots',after)],dir,1);}
async function clone(){const root=command(['git','rev-parse','--show-toplevel'],here,0,false).stdout.trim();const dest=join(dir,'checkout');command(['git','clone','--shared','--no-checkout',root,dest],dir,0,false);command(['git','sparse-checkout','set','--no-cone','/README.md'],dest,0,false);command(['git','checkout','--detach','HEAD'],dest,0,false);return dest;}
try{
 console.log('PROVENANCE  Authored Codex-session demo; real commands below.');
 if(episode==='01'){
  if(mode==='brief')console.log(await readFile(join(here,'briefs/task.md'),'utf8'));
  else{const app=await stage('00-stub.ts');cli(app,['add','First issue'],1);console.log('ACCEPTANCE  Not implemented yet; expected failure.');}
 }else if(episode==='02'){
  if(mode==='files'){for(const file of ['cli/main.ts','cli/tracker.ts','cli/tracker.test.ts']){const content=await readFile(join(here,file),'utf8');console.log(`${file}  ${content.trimEnd().split('\n').length} lines`);}console.log('DEPENDENCIES\n'+await readFile(join(here,'cli/package.json'),'utf8'));}
  else console.log(await readFile(join(here,'briefs/walkthrough.md'),'utf8'));
 }else if(episode==='03'){
  if(mode==='instructions')console.log(await readFile(join(here,'briefs/AGENTS.md'),'utf8'));
  else{const app=await stage('02-persistence-fixed.ts');cli(app,['add','Follow the project conventions']);console.log('CHECK  TypeScript, built-in modules, isolated data file.');console.log('NOTE  This authored implementation follows the brief; no interactive-agent transcript is claimed.');}
 }else if(episode==='04'){
  const app=await stage('01-add-bug.ts');cli(app,['add','Record the first demonstration']);cli(app,['list']);
  if(mode==='second'){cli(app,['add','Record another demonstration']);cli(app,['list']);console.log('TEACHING DEFECT  The first issue disappeared.');}
 }else if(episode==='05'){
  const before=join(dir,'before'),after=join(dir,'after');await mkdir(before);await mkdir(after);
  await cp(join(here,'snapshots/00-stub.ts'),join(before,'tracker.ts'));await cp(join(here,'snapshots/01-add-bug.ts'),join(after,'tracker.ts'));
  if(mode==='wide'){await writeFile(join(after,'server.ts'),"// Deliberate excess-scope fixture: network server proposal\n");await writeFile(join(after,'web.html'),'<h1>Deliberate excess-scope UI proposal</h1>\n');}
  command(['git','diff','--no-index','--stat','--',before,after],dir,1);
  console.log(mode==='wide'?'SCOPE  Server and UI are not in the task.':'SCOPE  Only the requested CLI implementation remains.');
 }else if(episode==='06'){
  if(mode==='diff')await patch('01-add-bug.ts','02-persistence-fixed.ts');
  else{const app=await stage(mode==='red'?'01-add-bug.ts':'02-persistence-fixed.ts');command(['node','--test','--test-reporter=spec','--test-name-pattern=two separate','tracker.test.ts'],app,mode==='red'?1:0);}
 }else if(episode==='07'){
  if(mode==='diff')await patch('02-persistence-fixed.ts','03-filter-review.ts');
  else{const app=await stage('03-filter-review.ts');await writeFile(join(app,'issues.json'),JSON.stringify([{id:'1',title:'Record the narration',status:'open'},{id:'2',title:'Prepare the brief',status:'closed'}]));console.log('FIXTURE  One open and one closed issue; no close command is implied.');cli(app,['list']);cli(app,['list','closed']);command(['node','--test','--test-reporter=spec','--test-name-pattern=two separate|filter preserves','tracker.test.ts'],app);}
 }else if(episode==='08'){
  const checkout=await clone();
  for(const [name,line] of [['help','Demo task A: clarify CLI help.'],['docs','Demo task B: clarify setup instructions.']]){
   const worktree=join(dir,name);command(['git','worktree','add','--detach','--no-checkout',worktree,'HEAD'],checkout,0,false);
   command(['git','sparse-checkout','set','--no-cone','/README.md'],worktree,0,false);command(['git','checkout','HEAD','--','README.md'],worktree,0,false);
   const content=await readFile(join(worktree,'README.md'),'utf8');await writeFile(join(worktree,'README.md'),content+'\n'+line+'\n');
   console.log('WORKTREE  '+name+' / isolated README edit');command(['git','diff','--numstat'],worktree);command(['git','diff','--unified=0'],worktree);
  }
  console.log('BASE CHECKOUT');command(['git','status','--short'],checkout);console.log('CHECK  Separate paths share history; neither edit changed the base checkout.');
 }else if(episode==='09'){
  if(mode==='diff')await patch('03-filter-review.ts','04-reviewed.ts');
  else{const app=await stage(mode==='reproduce'?'03-filter-review.ts':'04-reviewed.ts');cli(app,['add','Existing']);const before=await readFile(join(app,'issues.json'),'utf8');cli(app,['add','   '],mode==='reproduce'?0:1);console.log('SAVED DATA CHANGED  '+(before!==await readFile(join(app,'issues.json'),'utf8')));if(mode==='fixed')command(['node','--test','--test-reporter=spec','tracker.test.ts'],app);}
 }else if(episode==='10'){
  const checkout=await clone();console.log('BASE  Fresh local clone of examples repository HEAD, sparse checkout.');
  command(['git','status','--porcelain'],checkout);console.log('PATCH  Apply the proposed CLI; no commit or publication.');
  command(['git','apply','--check',join(here,'changes/cli.patch')],checkout);command(['git','apply',join(here,'changes/cli.patch')],checkout);
  const app=join(checkout,'issue-cli');command(['node','--test','--test-reporter=spec','tracker.test.ts'],app);cli(app,['add','Verify the clean checkout']);cli(app,['list']);console.log('CHECK  Fresh checkout plus proposed patch reproduces the CLI.');
 }else throw Error('Choose episode 01–10');
}finally{await rm(dir,{recursive:true,force:true});}
