import test from 'node:test';
import assert from 'node:assert/strict';
import {report} from './app.ts';
test('regular report rows preserve the public output',()=>assert.equal(report([{name:'alpha',note:'ok'}]),'NAME\tNOTE\nalpha\tok'));
