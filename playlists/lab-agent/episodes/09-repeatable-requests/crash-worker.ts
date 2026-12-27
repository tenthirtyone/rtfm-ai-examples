import {Requests,run} from './requests.ts';import {Fixture} from './fixture.ts';
const [requestsPath,fixturePath,id]=process.argv.slice(2),store=new Requests(requestsPath),fixture=new Fixture(fixturePath);
try{await run(store,id,{inspect:fixture.inspect.bind(fixture),async submit(request){await fixture.submit(request);process.kill(process.pid,'SIGKILL');await new Promise(()=>{});}});}finally{fixture.close();store.close();}
