import {readFile} from 'node:fs/promises';
const manifest=JSON.parse(await readFile(new URL('./lesson.json',import.meta.url),'utf8'));
if(manifest.defaultScenario==='terminal'){
 const response=JSON.parse(await readFile(new URL('./recordings/curl-response.json',import.meta.url),'utf8')),transfer=JSON.parse(await readFile(new URL('./recordings/curl-transfer.json',import.meta.url),'utf8')),runtime=JSON.parse(await readFile(new URL('./recordings/curl-runtime-after.json',import.meta.url),'utf8'));console.log(JSON.stringify({mode:'Replay of actual local curl request; no new inference',response,transfer,selectedModel:runtime.selectedModel,loadedModel:runtime.loadedModel,processes:runtime.processes},null,2));
}else{
 const plain=JSON.parse(await readFile(new URL('./recordings/plain.json',import.meta.url),'utf8'));console.log('Recorded local answer:\n'+plain.result.text);
 if(manifest.defaultScenario==='stream'){
  const stream=JSON.parse(await readFile(new URL('./recordings/stream.json',import.meta.url),'utf8'));console.log(JSON.stringify({mode:'Original measured timings, not replay latency',plain:plain.result.timing,stream:stream.result.timing,server:{plain:plain.result.server,stream:stream.result.server},comparison:'One sequential warm pair with identical request settings apart from stream. Prompt cache and run order may influence timings; this is not a benchmark.'},null,2));
 }else console.log(JSON.stringify({mode:'Actual recorded local inference',request:plain.request,timing:plain.result.timing},null,2));
}
