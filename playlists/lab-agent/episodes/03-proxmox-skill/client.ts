import {request} from 'node:https';
export type Config={origin:string;tokenId:string;tokenSecret:string;ca?:string;timeoutMs?:number};
export type NodeInfo={node:string;status:string};
export type Guest={vmid:number;node:string;type:'qemu'|'lxc';name?:string;status?:string;template?:number;description?:string};
export function config(value:Config):Config{
 const u=new URL(value.origin);
 if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('Use an HTTPS origin without credentials or a path');
 if(!/^[^\s!=@]+@[^\s!=@]+![^\s!=]+$/.test(value.tokenId)||!value.tokenSecret||/[\s\r\n]/.test(value.tokenSecret))throw Error('Set a valid API token ID and secret');
 if(value.timeoutMs!==undefined&&(!Number.isInteger(value.timeoutMs)||value.timeoutMs<=0))throw Error('Invalid timeout');
 return {...value,origin:u.origin};
}
export class Proxmox {
 #config:Config;
 constructor(value:Config){this.#config=config(value);}
 async get(path:'/nodes'|'/cluster/resources?type=vm'):Promise<unknown>{
  if(!['/nodes','/cluster/resources?type=vm'].includes(path))throw Error('Unknown read-only endpoint');
  const c=this.#config;
  return new Promise((resolve,reject)=>{
   const req=request(c.origin+'/api2/json'+path,{method:'GET',ca:c.ca,rejectUnauthorized:true,headers:{authorization:`PVEAPIToken=${c.tokenId}=${c.tokenSecret}`,accept:'application/json'}},res=>{
    const status=res.statusCode??0;
    if(status!==200){res.resume();reject(Error(status===401?'Proxmox authentication failed (401)':status===403?'Proxmox access denied (403); check user and token ACLs':`Proxmox HTTP ${status}; redirects are not followed`));return;}
    let body='',bytes=0;res.setEncoding('utf8');
    res.on('data',(chunk:string)=>{bytes+=Buffer.byteLength(chunk);if(bytes>1_000_000){req.destroy();reject(Error('Proxmox response exceeded 1 MB'));return;}body+=chunk;});
    res.on('error',()=>reject(Error('Proxmox response interrupted')));
    res.on('end',()=>{try{const value=JSON.parse(body);if(!value||typeof value!=='object'||!Object.hasOwn(value,'data'))throw Error();resolve(value.data);}catch{reject(Error('Invalid Proxmox JSON response envelope'));}});
   });
   const timer=setTimeout(()=>{req.destroy();reject(Error('Proxmox request timed out'));},c.timeoutMs??10_000);
   req.on('close',()=>clearTimeout(timer));
   req.on('error',(error:NodeJS.ErrnoException)=>{
    const code=error.code??'';
    reject(Error(code==='ERR_TLS_CERT_ALTNAME_INVALID'?'TLS hostname mismatch; use a certificate-covered hostname':/CERT|SELF_SIGNED|ISSUER/.test(code)?'TLS certificate trust failed; verify the CA chain':`Proxmox connection failed (${['ECONNREFUSED','ENOTFOUND','ETIMEDOUT','ECONNRESET'].includes(code)?code:'transport error'})`));
   });req.end();
  });
 }
 async nodes():Promise<NodeInfo[]>{const value=await this.get('/nodes');if(!Array.isArray(value)||value.some(v=>!v||typeof v.node!=='string'||typeof v.status!=='string'))throw Error('Invalid node inventory');return value.map(v=>({node:v.node,status:v.status}));}
 async guests():Promise<Guest[]>{const value=await this.get('/cluster/resources?type=vm');if(!Array.isArray(value)||value.some(v=>!v||!Number.isSafeInteger(v.vmid)||v.vmid<100||typeof v.node!=='string'||!['qemu','lxc'].includes(v.type)||(v.name!==undefined&&typeof v.name!=='string')||(v.status!==undefined&&typeof v.status!=='string')||(v.description!==undefined&&typeof v.description!=='string')||(v.template!==undefined&&![0,1].includes(v.template))))throw Error('Invalid guest inventory');return value.map(v=>({vmid:v.vmid,node:v.node,type:v.type,...(v.name!==undefined?{name:v.name}:{}),...(v.status!==undefined?{status:v.status}:{}),...(v.template!==undefined?{template:v.template}:{}),...(v.description!==undefined?{description:v.description}:{})}));}
 async inventory(){return {nodes:await this.nodes(),guests:await this.guests(),scope:'Resources visible to this token; an empty list does not establish an empty lab'};}
}
