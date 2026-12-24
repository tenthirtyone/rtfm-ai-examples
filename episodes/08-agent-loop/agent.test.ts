import assert from "node:assert/strict";
import { test } from "node:test";
import { runAgent } from "./agent.ts";
import { executeTool } from "./tool.ts";
const call = (key: string, id: string) => ({ type: "function_call", name: "get_project_setting", arguments: JSON.stringify({ key }), call_id: id });
test('loop retains all items and matches call IDs before validating final answer', async () => {
  let n=0;
  const result = await runAgent('port', { log:()=>{}, request:async input => {
    if (n++===0) return {output:[{type:'reasoning', encrypted_content:'fixture'},call('dev_port','call-1')]};
    assert(input.some(i=>i.type==='reasoning'));
    assert(input.some(i=>i.type==='function_call_output'&&i.call_id==='call-1'));
    return {output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({status:'answered',answer:'5178',sources:[{name:'settings.json',quote:'5178'}]})}]}]};
  }});
  assert.equal(result.status,'completed'); assert.equal(result.calls.length,1);
});
test('limit prevents executing a further requested tool', async () => {
  const result=await runAgent('loop',{maxCalls:1,log:()=>{},request:async()=>({output:[call('dev_port','x')]})});
  assert.equal(result.status,'limit_reached'); assert.equal(result.calls.length,1); assert.equal(result.requests,2);
});
test('invalid tool names and arguments are rejected',async()=>{
  await assert.rejects(executeTool('shell','{}'));
  await assert.rejects(executeTool('get_project_setting','{"key":"dev_port","extra":1}'));
});
test('refusal does not become a valid answer',async()=>{
  await assert.rejects(runAgent('x',{log:()=>{},request:async()=>({output:[{type:'message',content:[{type:'refusal'}]}]})}),/declined/);
});
