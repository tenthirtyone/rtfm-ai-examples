import {writeFile} from 'node:fs/promises';import {acceptance} from './acceptance.ts';
const result=await acceptance();await writeFile(new URL('./recordings/operations.json',import.meta.url),JSON.stringify(result,null,2)+'\n');console.log('Saved local operations acceptance evidence');
