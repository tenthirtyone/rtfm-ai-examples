import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chunkDocument, cosine, keyword, pack, validateAnswer, fuse } from './pipeline.ts';
const chunks=chunkDocument('a.md','# Handbook\n\n## first\nKeep the complete sentence.\n\n## second\nAnother section.');
test('section boundaries preserve text and revision changes when source changes',()=>{
 assert.equal(chunks.length,2);assert.equal(chunks[0].id,'a.md#first');assert.equal(chunks[0].text,'Keep the complete sentence.');
 assert.notEqual(chunks[0].revision,chunkDocument('a.md','# Handbook\n\n## first\nChanged.')[0].revision);
});
test('cosine distinguishes aligned, perpendicular and opposite vectors',()=>{
 assert.equal(cosine([1,0],[2,0]),1);assert.equal(cosine([1,0],[0,1]),0);assert.equal(cosine([1,0],[-1,0]),-1);
 assert.throws(()=>cosine([1],[1,2]));assert.throws(()=>cosine([0],[0]));
});
test('keyword no-match stays empty and preserves exact code tokens',()=>{
 assert.deepEqual(keyword('missing',chunks),[]);assert.equal(keyword('E_LOCK_409',chunkDocument('e.md','## E_LOCK_409\nWait.')).length,1);
});
test('packing includes metadata and separators without exceeding budget or splitting sources',()=>{
 const hits=chunks.map(chunk=>({chunk,score:1}));const all=pack(hits,999);assert.equal(all.used,all.text.length);
 const tiny=pack(hits,20);assert.equal(tiny.selected.length,0);assert.equal(tiny.used,0);
 const exact=pack(hits,all.used);assert.equal(exact.selected.length,2);
 assert.equal(pack(hits,all.used-1).selected.length,1);
});
test('citation validation rejects unknown IDs, invented quotes and unsupported status combinations',()=>{
 assert.throws(()=>validateAnswer({status:'answered',answer:'x',citations:[]},chunks));
 assert.throws(()=>validateAnswer({status:'answered',answer:'x',citations:[{id:'missing',quote:'x'}]},chunks));
 assert.throws(()=>validateAnswer({status:'answered',answer:'x',citations:[{id:chunks[0].id,quote:'invented'}]},chunks));
 assert.equal(validateAnswer({status:'insufficient_evidence',answer:'Not provided.',citations:[]},chunks).status,'insufficient_evidence');
});
test('rank fusion deduplicates repeated sources across retrievers',()=>{
 const merged=fuse([[{chunk:chunks[0],score:3}],[{chunk:chunks[1],score:.9},{chunk:chunks[0],score:.8}]]);
 assert.equal(merged.length,2);assert.equal(merged[0].chunk.id,chunks[0].id);
});
