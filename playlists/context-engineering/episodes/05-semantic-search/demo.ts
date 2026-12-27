import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { loadChunks, chunkDocument, keyword, semantic, fuse, pack, contextText, validateAnswer, type Chunk, type Hit } from './pipeline.ts';
import { answer, embeddings } from './api.ts';
const [episode, mode='after'] = process.argv.slice(2);
const chunks=await loadChunks();
const select=(id:string)=>chunks.filter(c=>c.id===id);
const question='How can I revert an unsuccessful launch?';
async function ranked(q:string):Promise<Hit[]> {
  const vectors=await embeddings(chunks.map(c=>c.text));
  const [query]=await embeddings([q]);
  return semantic(query,chunks,vectors);
}
function showHits(hits:Hit[]) { if(!hits.length) console.log('NO MATCH');for(const [i,h] of hits.slice(0,3).entries())console.log(`${i+1}. ${h.chunk.id}  score=${h.score.toFixed(4)}`); }
async function showAnswer(q:string, context:Chunk[]) {
  console.log(`QUESTION  ${q}`);
  console.log(`CONTEXT  ${context.length} section(s), ${context.map(contextText).join('\n\n').length} characters`);
  const a=await answer(q,context);
  console.log(`STATUS  ${a.status}\nANSWER  ${a.answer}`);
  for(const c of a.citations)console.log(`CITE  ${c.id}\nQUOTE  ${c.quote}`);
  return a;
}
if(episode==='01') {
  await showAnswer('Which command deploys staging, and what must I set first?',mode==='focused'?select('deployment.md#staging'):chunks);
} else if(episode==='02') {
  const original=select('deployment.md#rollback')[0];
  const boundary=original.text.indexOf('The command requires');
  if(mode==='split') {
    const fragment={...original,id:original.id+'-fragment',text:original.text.slice(0,boundary).trim()};
    console.log(`NAIVE FRAGMENT  ${fragment.text}`);
    await showAnswer('What identifier do I need to restore the previous release?', [fragment]);
  } else {
    console.log(`SECTION CHUNK  ${original.text}`);
    await showAnswer('What identifier do I need to restore the previous release?', [original]);
  }
} else if(episode==='03') {
  const source=select('errors.md#E_LOCK_409')[0];
  if(mode==='tampered') {
    try {validateAnswer({status:'answered',answer:'Clear the lock.',citations:[{id:source.id,quote:'Clear the lock manually.'}]},[source]);throw Error('Unexpected acceptance');}
    catch(e) {if((e as Error).message==='Unexpected acceptance')throw e;console.log(`REJECTED  ${(e as Error).message}`);}
  } else {console.log(`SOURCE  ${source.id}\nREVISION  ${source.revision}`);await showAnswer('What does E_LOCK_409 mean?', [source]);}
} else if(episode==='04') {
  const q=mode==='exact'?'restore previous release':question;console.log(`QUERY  ${q}\nMETHOD  keyword overlap`);showHits(keyword(q,chunks));
} else if(episode==='05') {
  console.log(`QUERY  ${question}`);
  if(mode==='keyword') {console.log('METHOD  keyword overlap');showHits(keyword(question,chunks));}
  else {console.log('METHOD  text-embedding-3-small / cosine');const hits=await ranked(question);showHits(hits);if(mode==='answer')await showAnswer(question,[hits[0].chunk]);}
} else if(episode==='06') {
  const q=mode==='paraphrase'?question:'E_LOCK_409';console.log(`QUERY  ${q}`);
  const lexical=keyword(q,chunks),meaning=await ranked(q);
  console.log('KEYWORD');showHits(lexical);console.log('SEMANTIC');showHits(meaning);
  console.log('HYBRID / reciprocal rank fusion');showHits(fuse([lexical,meaning]));
} else if(episode==='07') {
  const hits=await ranked(question);const budget=mode==='tight'?350:800;const result=pack(hits,budget);
  console.log(`BUDGET  ${budget} characters (not tokens)\nUSED  ${result.used}\nSELECTED  ${result.selected.map(c=>c.id).join(', ')}\nSKIPPED  ${result.skipped.length} sections\nSOURCE METADATA INCLUDED  yes`);
  if(mode==='tight')console.log(`\nSENT CONTEXT\n${result.text}`);
} else if(episode==='08') {
  const old=select('retention.md#audit-events')[0];
  const fresh=chunkDocument('retention.md',await readFile(new URL('./fixtures/retention-updated.md',import.meta.url),'utf8'))[0];
  const dir=new URL('./data/',import.meta.url);await mkdir(dir,{recursive:true});const file=new URL('retention-index.json',dir);
  if(mode==='stale') {await writeFile(file,JSON.stringify([old]));console.log(`INDEX REVISION  ${old.revision}\nCURRENT DOCUMENT  ${fresh.revision}\nSTALE  true`);await showAnswer('How long are audit events retained?', [old]);}
  else {await writeFile(file,JSON.stringify([fresh]));const loaded=JSON.parse(await readFile(file,'utf8')) as Chunk[];console.log(`INDEX REVISION  ${loaded[0].revision}\nCURRENT DOCUMENT  ${fresh.revision}\nSTALE  ${loaded[0].revision!==fresh.revision}`);await showAnswer('How long are audit events retained?',loaded);}
} else if(episode==='09') {
  const q=mode==='supported'?'How does an owner export activity records?':'How many days do I have to request a refund?';
  const hits=await ranked(q);console.log('NEAREST SOURCE');showHits(hits.slice(0,1));await showAnswer(q,[hits[0].chunk]);
} else if(episode==='10') {
  const cases=JSON.parse(await readFile(new URL('./fixtures/cases.json',import.meta.url),'utf8')) as {id:string;question:string;source:string|null;status:string;contains:string}[];
  const results=[];
  for(const test of cases) {
    const hits=mode==='keyword'?keyword(test.question,chunks):await ranked(test.question);
    const context=hits.slice(0,1).map(h=>h.chunk);const a=await answer(test.question,context);
    const retrievalPass=test.source===null?null:context.some(c=>c.id===test.source);
    const answerPass=a.status===test.status&&a.answer.toLowerCase().includes(test.contains.toLowerCase());
    results.push({id:test.id,retrievalPass,answerPass,context:context.map(c=>c.id),answer:a});
    console.log(`${test.id}  retrieval=${retrievalPass===null?'n/a':retrievalPass?'PASS':'FAIL'}  answer=${answerPass?'PASS':'FAIL'}`);
  }
  const eligible=results.filter(r=>r.retrievalPass!==null);
  console.log(`RETRIEVAL  ${eligible.filter(r=>r.retrievalPass).length}/${eligible.length}\nANSWERS  ${results.filter(r=>r.answerPass).length}/${results.length}`);
  const dir=new URL('./data/',import.meta.url);await mkdir(dir,{recursive:true});await writeFile(new URL(`eval-${mode}.json`,dir),JSON.stringify(results,null,2)+'\n');
  console.log(`SAVED  data/eval-${mode}.json`);
} else throw Error('Choose an episode from 01 to 10.');
