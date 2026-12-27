import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rename,rm,stat} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {Queue} from './store.ts';import {backup,restore} from './snapshot.ts';
test('stopped-runner backup restores SQLite intent and private config at original paths, paused',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'rtfm-snapshot-')),state=join(dir,'state'),configDir=join(dir,'config'),saved=join(dir,'backup');
 try{await mkdir(state,{mode:0o700});await mkdir(configDir,{mode:0o700});await writeFile(join(configDir,'config.json'),JSON.stringify({stateDir:state,plansDb:join(state,'plans.sqlite'),postgresTarget:join(configDir,'target.json'),bootstrap:join(configDir,'bootstrap.json')}));await writeFile(join(configDir,'runner.env'),'TEST_ONLY_SECRET=local-fixture\n',{mode:0o600});let q=new Queue(join(state,'queue.sqlite'));q.enqueue('original','redis-vm');q.set('original','executing');q.close();await backup(configDir,state,saved);await assert.rejects(backup(configDir,state,saved));
  await rename(state,join(dir,'old-state'));await rename(configDir,join(dir,'old-config'));await mkdir(state,{mode:0o700});await mkdir(configDir,{mode:0o700});await restore(saved,configDir,state);q=new Queue(join(state,'queue.sqlite'));assert.equal(q.paused(),true);assert.equal(q.status().work[0].state,'needs_attention');q.close();assert.equal(await readFile(join(configDir,'runner.env'),'utf8'),'TEST_ONLY_SECRET=local-fixture\n');assert.equal((await stat(join(configDir,'runner.env'))).mode&0o777,0o600);await assert.rejects(restore(saved,configDir,state),/empty/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
