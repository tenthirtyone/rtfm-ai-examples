import {readFile} from 'node:fs/promises';import {check,commands,validateConfig} from './lab.ts';
const c=validateConfig(JSON.parse(await readFile(new URL('fixtures/config.json',import.meta.url),'utf8'))),i=JSON.parse(await readFile(new URL('fixtures/inventory.json',import.meta.url),'utf8'));
console.log('OFFLINE FICTIONAL INVENTORY; fixed evaluation time for repeatable demo. No commands execute.');
console.log(check(c,i,Date.parse(i.capturedAt)));console.log('Bootstrap command arguments:',commands(c));
try{check(c,{...i,availableMemoryMiB:8192},Date.parse(i.capturedAt));}catch(error){console.log('Overcommitted fixture rejected:',(error as Error).message);}
