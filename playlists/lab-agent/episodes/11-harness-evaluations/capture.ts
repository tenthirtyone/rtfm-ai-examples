import {readFile,writeFile} from 'node:fs/promises';
const report=JSON.parse(await readFile(new URL('./reports/latest/report.json',import.meta.url),'utf8'));
if(report.status!=='passed'||report.results.length!==7)throw Error('Run the full seven-suite evaluation first');
const summary={source:'Actual local test execution; see per-suite evidence boundaries',scope:report.scope,startedAt:report.startedAt,finishedAt:report.finishedAt,status:report.status,results:report.results.map(({id,evidence,assertions,status,counts}:any)=>({id,evidence,assertions,status,counts}))};
await writeFile(new URL('./recordings/evaluations.json',import.meta.url),JSON.stringify(summary,null,2)+'\n');
