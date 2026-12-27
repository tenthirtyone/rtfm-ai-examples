import test from 'node:test';
import assert from 'node:assert/strict';
import {report} from './app.ts';
test('null notes remain empty fields for the downstream importer',()=>assert.equal(report([{name:'beta',note:null}]),'NAME\tNOTE\nbeta\t'));
