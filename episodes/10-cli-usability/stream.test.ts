import assert from "node:assert/strict";
import { test } from "node:test";
import { answerPreview, consume } from "./stream.ts";
function body(text:string) { const bytes=new TextEncoder().encode(text);return new ReadableStream<Uint8Array>({start(c){for(const b of bytes)c.enqueue(new Uint8Array([b]));c.close();}}); }
const event=(data:unknown)=>`data: ${JSON.stringify(data)}\r\n\r\n`;
test('split UTF-8 and CRLF events preserve text and usage',async()=>{
 const seen:string[]=[];
 const result=await consume(body(event({type:'response.output_text.delta',delta:'{"answer":"café"}'})+event({type:'response.completed',response:{status:'completed',output:[],usage:{input_tokens:2,output_tokens:3,total_tokens:5}}})),s=>seen.push(s));
 assert.equal(seen.at(-1),'café'); assert.equal(result.usage?.total_tokens,5);
});
test('unfinished escape is held until complete',()=>{
 assert.equal(answerPreview('{"answer":"hi\\u00'),'hi');
 assert.equal(answerPreview('{"answer":"hi\\u00e9"}'),'hié');
 assert.equal(answerPreview('{"answer":"say \\"ok\\""}'),'say "ok"');
});
test('text done is not response completion',async()=>{
 await assert.rejects(consume(body(event({type:'response.output_text.done'})),()=>{}),/interrupted/);
});
test('failed, incomplete and error events reject provisional output',async()=>{
 for(const type of ['response.failed','response.incomplete','error'])await assert.rejects(consume(body(event({type})),()=>{}));
});
