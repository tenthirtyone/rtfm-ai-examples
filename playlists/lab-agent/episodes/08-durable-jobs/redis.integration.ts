import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,writeFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {localServer} from './local-redis.ts';import {redisService} from './redis-service.ts';import type {Plan} from './planner.ts';
test('service observer needs recipe evidence and actual authenticated Redis health',async()=>{
 const redis=await localServer(),dir=await mkdtemp(join(tmpdir(),'rtfm-service-proof-'));let recipe=true,closed=0;
 try{const credential=join(dir,'credential');await writeFile(credential,redis.password+'\n',{mode:0o600});
 const lab={settings:{guest:{user:'lab',identityFile:'/fixture-key',knownHostsFile:'/fixture-hosts'},publicKey:'ssh-ed25519 AAAA',runnerId:9100,reserveMemoryMiB:1,reserveDiskGiB:1,reservedMemoryMiB:1,reservedDiskGiB:1},async ready(){return {running:true,address:'192.0.2.25',addressSource:'synthetic verified SSH transport',hostIdentityVerified:true,sshConnected:true,cloudInitComplete:true};}};
 const service=redisService(lab,credential,{async install(){throw Error('Read test must not install');},async recipeInstalled(){if(!recipe)throw Error('Missing recipe marker');},async tunnel(){return {endpoint:redis.endpoint,close:async()=>{closed++;}};}});
 const p={id:'test-job'} as Plan;
 assert.equal((await service.verify(p)).complete,true);assert.equal(closed,1);recipe=false;assert.equal((await service.verify(p)).complete,false);assert.equal(closed,1);
 recipe=true;await redis.stop();assert.equal((await service.verify(p)).complete,false);assert.equal(closed,2);await redis.start();assert.equal((await service.verify(p)).complete,true);assert.equal(closed,3);
 }finally{await redis.close();await rm(dir,{recursive:true,force:true});}
});
