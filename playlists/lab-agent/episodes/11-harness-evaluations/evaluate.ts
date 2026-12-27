import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {catalog,type Evaluation} from './catalog.ts';
export type Execution = {exitCode:number|null; signal:string|null; stdout:string; stderr:string; error?:string};
export type Counts = {tests:number;pass:number;fail:number;cancelled:number;skipped:number;todo:number};
export type Result = Evaluation & {status:'passed'|'failed'; counts:Counts|null; execution:Execution};
export function assess(execution:Execution):{status:'passed'|'failed';counts:Counts|null} {
  const counts={} as Counts;
  for(const key of ['tests','pass','fail','cancelled','skipped','todo'] as const){
    const found=[...execution.stdout.matchAll(new RegExp(`^# ${key} (\\d+)\\r?$`,'gm'))];
    if(found.length!==1)return {status:'failed',counts:null};
    counts[key]=Number(found[0][1]);
  }
  const ok=execution.exitCode===0&&!execution.signal&&!execution.error&&counts.tests>0&&counts.pass===counts.tests&&counts.fail===0&&counts.cancelled===0&&counts.skipped===0&&counts.todo===0;
  return {status:ok?'passed':'failed',counts};
}
export async function execute(item:Evaluation):Promise<Execution>{
  const cwd=fileURLToPath(new URL(`../${item.chapter}/`,import.meta.url));
  return new Promise(resolveResult=>{
    // Explicit file arguments; no shell expansion, remote endpoint or live-lab profile.
    const child=spawn(process.execPath,['--test','--test-reporter=tap',...item.files],{cwd,env:process.env,stdio:['ignore','pipe','pipe']});
    let stdout='',stderr='',error:string|undefined;
    child.stdout.on('data',chunk=>stdout+=chunk);
    child.stderr.on('data',chunk=>stderr+=chunk);
    child.on('error',e=>error=e.message);
    child.on('close',(exitCode,signal)=>resolveResult({exitCode,signal,stdout,stderr,...(error?{error}:{})}));
  });
}
export async function evaluate(items:Evaluation[],directory:string,run=execute){
  await mkdir(directory,{recursive:true});
  const report:{schema:number;startedAt:string;finishedAt?:string;scope:string;status:string;results:Result[]}={schema:1,startedAt:new Date().toISOString(),scope:'Local companion evaluations only; no live lab or model evaluation',status:'running',results:[]};
  const save=()=>writeFile(join(directory,'report.json'),JSON.stringify(report,null,2)+'\n',{mode:0o600});
  await save();
  for(const item of items){
    let execution:Execution;
    try{execution=await run(item);}catch(e){execution={exitCode:null,signal:null,stdout:'',stderr:'',error:String(e)};}
    report.results.push({...item,...assess(execution),execution});
    await save();
  }
  report.status=items.length>0&&report.results.every(r=>r.status==='passed')?'passed':'failed';
  report.finishedAt=new Date().toISOString();await save();return report;
}
async function main(){
  const [profile='fixtures',out='reports/latest',...extra]=process.argv.slice(2);
  if(extra.length)throw Error('Usage: node evaluate.ts [fixtures|services|all] [report-directory]');
  const report=await evaluate(catalog(profile),resolve(out));
  for(const r of report.results)console.log(`${r.status}: ${r.id} (${r.counts?.pass??0}/${r.counts?.tests??'?'} tests) — ${r.evidence}`);
  console.log(`Report: ${resolve(out,'report.json')}`);
  process.exitCode=report.status==='passed'?0:1;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(error=>{console.error(String(error));process.exitCode=1;});
