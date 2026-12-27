import {Requests,run} from './requests.ts';import {Fixture} from './fixture.ts';
const [requestsPath,fixturePath,id,name]=process.argv.slice(2),store=new Requests(requestsPath),adapter=new Fixture(fixturePath);
try{if(name){const spec={id,kind:'redis-vm' as const,target:'demo-pve',name};store.register(spec,{start:9200,end:9210,occupied:[]});store.approve(spec);}console.log(JSON.stringify(await run(store,id,adapter)));}catch(error){console.error((error as Error).message);process.exitCode=1;}finally{adapter.close();store.close();}
