import assert from "node:assert/strict";
import { test } from "node:test";
import { grade, type Case } from "./evaluate.ts";
const example:Case={id:'port',question:'port',status:'answered',contains:'5178',calls:['get_project_setting']};
test('grader rejects wrong facts, wrong sequence and limit exits',()=>{
 assert.deepEqual(grade(example,{status:'completed',answer:{status:'answered',answer:'5178',sources:[]},calls:['get_project_setting'],requests:2}),[]);
 assert.equal(grade(example,{status:'completed',answer:{status:'answered',answer:'3000',sources:[]},calls:[],requests:1}).length,2);
 assert.deepEqual(grade(example,{status:'limit_reached',calls:[],requests:1}),['no completed answer']);
});
