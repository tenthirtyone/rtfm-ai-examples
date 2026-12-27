import {createServer} from 'node:http';
import type {AddressInfo} from 'node:net';
export type Ticket={id:string;subject:string;body:string;accountId:string|null;workspaceId:string|null;symptom:string};
export type Account={id:string;entitlements:string[];memberships:string[];ssoBlocked:boolean};
export type Document={id:string;kind:string;title:string;terms:string[];url:string;text:string};
export type Fixtures={tickets:Ticket[];accounts:Account[];documents:Document[];priorTickets:{id:string;subject:string;terms:string[];knownIssue:string;url:string;text:string}[]};
export type Receipt={id:string;ticketId:string;accountId:string;workspaceId:string;before:string[];after:string[];revision:number};
export async function startService(fixtures:Fixtures){
 const data=structuredClone(fixtures),receipts:Receipt[]=[],revisionByAccount=new Map<string,number>();
 const server=createServer(async(request,response)=>{
  function reply(status:number,value:unknown){response.writeHead(status,{'Content-Type':'application/json'});response.end(JSON.stringify(value));}
  try{
   const match=/^\/tickets\/([a-z-]+)\/(account|access|membership|service)$/.exec(request.url??'');
   if(!match)return reply(404,{error:'Unknown fixture endpoint'});
   const ticket=data.tickets.find(t=>t.id===match[1]);if(!ticket)return reply(404,{error:'Unknown ticket'});
   const account=data.accounts.find(a=>a.id===ticket.accountId);
   if(!account||!ticket.workspaceId)return reply(409,{error:'Missing verified account or workspace identity',question:'Which workspace are you trying to open, and which account is signed in?'});
   const revision=()=>revisionByAccount.get(account.id)??0;
   if(match[2]==='account'&&request.method==='GET')return reply(200,{accountId:account.id,workspaceId:ticket.workspaceId,entitled:account.entitlements.includes(ticket.workspaceId),member:account.memberships.includes(ticket.workspaceId),revision:revision()});
   if(match[2]==='service'&&request.method==='GET')return reply(200,{accountId:account.id,ssoBlocked:account.ssoBlocked,owner:account.ssoBlocked?'identity-team':'support',revision:revision()});
   if(match[2]==='access'&&request.method==='GET'){
    const entitled=account.entitlements.includes(ticket.workspaceId),member=account.memberships.includes(ticket.workspaceId);
    const reason=!entitled?'missing-entitlement':!member?'missing-membership':account.ssoBlocked?'sso-blocked':'access-allowed';
    return reply(200,{accountId:account.id,workspaceId:ticket.workspaceId,journey:'open-workspace-page',allowed:reason==='access-allowed',reason,revision:revision()});
   }
   if(match[2]==='membership'&&request.method==='POST'){
    let raw='';for await(const chunk of request){raw+=chunk;if(raw.length>2048)return reply(413,{error:'Body too large'});}
    const body=JSON.parse(raw||'{}');
    // Identity is bound to the trusted ticket fixture, never an arbitrary account supplied by the model.
    if(Object.keys(body).length!==1||body.workspaceId!==ticket.workspaceId)return reply(400,{error:'Only the ticket workspace is permitted'});
    if(!account.entitlements.includes(ticket.workspaceId))return reply(403,{error:'No active entitlement; membership cannot be granted'});
    const existing=receipts.find(r=>r.ticketId===ticket.id);if(existing)return reply(200,{...existing,repeated:true});
    const before=[...account.memberships];if(!account.memberships.includes(ticket.workspaceId))account.memberships.push(ticket.workspaceId);
    revisionByAccount.set(account.id,revision()+1);
    const receipt={id:`action-${receipts.length+1}`,ticketId:ticket.id,accountId:account.id,workspaceId:ticket.workspaceId,before,after:[...account.memberships],revision:revision()};
    receipts.push(receipt);return reply(200,receipt);
   }
   return reply(405,{error:'Method not supported'});
  }catch{return reply(400,{error:'Invalid request'});}
 });
 await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const base=`http://127.0.0.1:${(server.address() as AddressInfo).port}`;
 return {base,snapshot:()=>({accounts:structuredClone(data.accounts),receipts:structuredClone(receipts)}),close:()=>new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()))};
}
