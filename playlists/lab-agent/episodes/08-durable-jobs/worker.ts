import {Jobs,advance} from './jobs.ts';import {PersistentLab} from './lab-fixture.ts';
const [jobPath,labPath,id,flag]=process.argv.slice(2);if(!jobPath||!labPath||!id)throw Error('Supply jobs DB, fixture DB and job ID');const jobs=new Jobs(jobPath),lab=new PersistentLab(labPath,flag==='--crash-after-clone');
try{console.log(JSON.stringify(await advance(jobs,id,lab),null,2));}finally{jobs.close();lab.close();}
