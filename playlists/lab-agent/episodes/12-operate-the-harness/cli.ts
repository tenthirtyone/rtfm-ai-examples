import {request} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
export async function call(socket:string,command:string,value:unknown={}){
 if(!['status','pause','enqueue','resume','reconcile'].includes(command))throw Error('Unknown command');
 return new Promise<any>((resolveResult,reject)=>{const req=request({agent:false,socketPath:socket,path:'/'+command,method:command==='status'?'GET':'POST',timeout:10000},res=>{let data='';res.on('data',chunk=>data+=chunk);res.on('end',()=>{try{if(res.statusCode!==200)throw Error('Command rejected');resolveResult(JSON.parse(data));}catch(e){reject(e);}});});req.on('error',reject);req.on('timeout',()=>req.destroy(Error('Control request timed out')));req.end(JSON.stringify(value));});
}
async function main(){const [socket,command,value,...extra]=process.argv.slice(2);if(!socket||!command||extra.length||(['status','pause'].includes(command)?!!value:!value))throw Error('Usage: cli.ts SOCKET status|pause | enqueue|reconcile ID | resume REVIEW_JSON');const body=command==='resume'?JSON.parse(await readFile(value,'utf8')):value?{id:value}:{};console.log(JSON.stringify(await call(socket,command,body),null,2));}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(()=>{console.error('Control command failed; check socket access and retained state');process.exitCode=1;});
