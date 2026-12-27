import { run } from './tracker.ts';
try{console.log(await run(process.argv.slice(2),process.env.ISSUE_FILE??'data/issues.json'));}
catch(e){console.error((e as Error).message);process.exitCode=1;}
