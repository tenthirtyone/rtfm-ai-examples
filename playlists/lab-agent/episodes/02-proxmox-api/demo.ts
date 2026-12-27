import {fixture} from './fixture.ts';import {Proxmox} from './client.ts';
const server=await fixture();
try{
 console.log('Local HTTPS fixture; synthetic Proxmox inventory. No lab connection.');
 const c={origin:server.origin,tokenId:'demo@pve!inventory',tokenSecret:'fixture-secret',ca:server.ca};
 console.log('Trusted certificate:',await new Proxmox(c).inventory());
 for(const [label,override] of [['Missing CA',{ca:undefined}],['Invalid credential',{tokenSecret:'invalid'}],['Restricted token',{tokenId:'demo@pve!restricted'}]] as const){try{await new Proxmox({...c,...override}).inventory();}catch(error){console.log(label+':',(error as Error).message);}}
}finally{await server.close();}
