import {answer} from './client.ts';
try {const result=await answer(process.argv.slice(2).join(' '));console.log(result.response.trim());}
catch(error) {console.error((error as Error).message);process.exitCode=1;}
