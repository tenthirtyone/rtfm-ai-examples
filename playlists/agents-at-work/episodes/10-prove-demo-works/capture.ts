import {readFile,writeFile} from 'node:fs/promises';import {investigate,markdown,type Data} from './agent.ts';import {scripted} from './model.ts';
const data:Data=JSON.parse(await readFile(new URL('./fixtures/research.json',import.meta.url),'utf8'));
for(const mode of ['working','broken'] as const){const r=await investigate(data,data.topics[2],scripted(data.topics[2]),{demoMode:mode});if(!r.brief)throw Error('No brief produced');await writeFile(new URL('./recordings/'+mode+'.json',import.meta.url),JSON.stringify({decisionSource:'Authored tool choices; actual local demo process and HTTP behavior',...r},null,2)+'\n');await writeFile(new URL('./recordings/'+mode+'.md',import.meta.url),markdown(r.brief));}
console.log('Saved actual passing and failing demo evidence');
