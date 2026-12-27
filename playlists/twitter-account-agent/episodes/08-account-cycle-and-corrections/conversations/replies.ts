import {readFile} from 'node:fs/promises';
export type Message={id:string;author_id:string;text:string;entities:{mentions:{username:string}[]};exists:boolean;requestedResponse:boolean;optedOut:boolean;replied:boolean};
export type Fact={id:string;tags:string[];answer:string;source:string;excerpt:string;url:string};
export type Inbox={provenance:string;account:{id:string;username:string;aiReplyApproval:string|null;endpointReplyCapability:string};messages:Message[];knowledge:Fact[]};
export async function load():Promise<Inbox>{return JSON.parse(await readFile(new URL('./fixtures/inbox.json',import.meta.url),'utf8'));}
export function eligibility(message:Message,inbox:Inbox){
 const conversationReasons:string[]=[];
 if(!message.exists)conversationReasons.push('Original post no longer exists');
 if(!message.author_id)conversationReasons.push('Original author is unknown');
 if(!message.entities.mentions.some(m=>m.username.toLowerCase()===inbox.account.username.toLowerCase()))conversationReasons.push('Original author has not explicitly mentioned the account; quote-based eligibility is not implemented');
 if(!message.requestedResponse)conversationReasons.push('No recorded request for a response');
 if(message.optedOut)conversationReasons.push('Author opted out');if(message.replied)conversationReasons.push('Already handled; no duplicate response');
 const operationReasons:string[]=[];if(!inbox.account.aiReplyApproval)operationReasons.push('No recorded written X approval for AI reply operation');if(inbox.account.endpointReplyCapability!=='verified')operationReasons.push('Account-specific API reply capability unverified');
 return {conversationEligible:conversationReasons.length===0,operationEligible:operationReasons.length===0,conversationReasons,operationReasons};
}
export function retrieve(message:Message,inbox:Inbox){const text=message.text.toLowerCase();return inbox.knowledge.filter(f=>f.tags.some(tag=>new RegExp(`\\b${tag}\\b`,'i').test(text)));}
export function resolve(message:Message,inbox:Inbox,action:'reply'|'handoff'|'none',factId:string|null){
 const access=eligibility(message,inbox);if(!access.conversationEligible){if(action!=='none')throw Error('Conversation is ineligible; record no response');return {id:message.id,action:'no-response',eligibility:access,evidence:null,text:null,published:false};}
 const facts=retrieve(message,inbox);
 if(action==='reply'){
  const fact=facts.find(f=>f.id===factId);if(!fact)throw Error('Reply needs relevant retrieved source evidence');
  return {id:message.id,action:'reply-draft',eligibility:access,evidence:{source:fact.source,excerpt:fact.excerpt},text:fact.answer+'\n'+fact.url,published:false,note:'Draft for review; this lesson exposes no sending tool even when eligibility metadata is satisfied'};
 }
 if(action!=='handoff'||factId!==null)throw Error('An unclear eligible question requires a handoff with no invented fact');
 return {id:message.id,action:'handoff',eligibility:access,evidence:null,text:null,published:false,question:'Which video, environment and expected behavior do you mean?'};
}
