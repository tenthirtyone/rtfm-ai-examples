import {readFile} from 'node:fs/promises';import {summarize} from './evaluate.ts';
const path=process.argv[2];
const capture=JSON.parse(await readFile(path??new URL('recordings/local-baseline.json',import.meta.url),'utf8'));
console.log(capture.kind);console.log(JSON.stringify(summarize(capture.cases,capture.guide,capture.config,capture.runs),null,2));
