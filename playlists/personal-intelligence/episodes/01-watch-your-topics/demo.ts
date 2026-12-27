import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {investigate} from './agent.ts';
import {scriptedModel,liveModel} from './model.ts';
const fixtures=JSON.parse(await readFile(new URL('./fixtures/sources.json',import.meta.url),'utf8'));
const mode=process.argv[2]??'offline';
if(!['feed','offline','--live'].includes(mode))throw Error('Use feed, offline, or --live');
if(mode==='feed'){
 console.log(JSON.stringify(fixtures.sources.filter((s:{id:string})=>fixtures.feed.includes(s.id)),null,2));
}else{
 const destination=new URL('./data/',import.meta.url);
 let prior=[];
 try{prior=JSON.parse(await readFile(new URL('findings.json',destination),'utf8')).findings;}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;}
 console.log(mode==='--live'?'LIVE MODEL / fictional fixture sources':'OFFLINE / authored tool calls; no model request');
 const report=await investigate(fixtures,mode==='--live'?liveModel:scriptedModel(),{prior});
 await mkdir(destination,{recursive:true});
 await writeFile(new URL('findings.json',destination),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
 console.log('Saved data/findings.json');
}
