import {readFile} from 'node:fs/promises';
console.log('Saved local evaluation evidence; this command does not rerun tests or contact a lab.');
console.log(await readFile(new URL('./recordings/evaluations.json',import.meta.url),'utf8'));
