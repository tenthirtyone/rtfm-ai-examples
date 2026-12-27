import test from 'node:test';
import assert from 'node:assert/strict';
import {parseTargets} from './targets.ts';
test('preserves target order',()=>assert.deepEqual(parseTargets('web,api'),['web','api']));
test('trims target whitespace',()=>assert.deepEqual(parseTargets('web, api '),['web','api']));
test('drops empty targets',()=>assert.deepEqual(parseTargets('web, ,api,, '),['web','api']));
