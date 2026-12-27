import type {Call} from './model.ts';
export const scenarios:Record<string,{tickets:string[];repair:boolean}>={
 documented:{tickets:['question'],repair:false},
 triage:{tickets:['question','duplicate','ambiguous'],repair:false},
 inspect:{tickets:['membership','ambiguous'],repair:false},
 repair:{tickets:['membership'],repair:true},
 verify:{tickets:['membership','still-blocked'],repair:true},
 complete:{tickets:['membership','still-blocked','no-entitlement'],repair:true}
};
export function caseArgs(values:Record<string,unknown>){return {category:'unknown',owner:'support',disposition:'needs-information',evidenceIds:[],duplicateIds:[],question:'',diagnosis:'Insufficient information.',...values};}
// Authored offline decisions demonstrate branches, not autonomous model behavior.
export function callsFor(mode:string,ticketId:string):Call[]{
 const calls:Call[]=[['read_ticket',{}]];
 if(ticketId==='question')return [...calls,['search_docs',{query:'export csv'}],['save_case',caseArgs({category:'question',disposition:'draft',evidenceIds:['DOC-EXPORT'],diagnosis:'The documentation describes the requested CSV export path.'})]];
 if(ticketId==='duplicate')return [...calls,['search_docs',{query:'e_sync_42'}],['search_tickets',{query:'e_sync_42'}],['save_case',caseArgs({category:'bug',owner:'engineering',disposition:'escalate',evidenceIds:['BUG-42','CASE-204'],duplicateIds:['CASE-204'],diagnosis:'Matching error code and workflow suggest a possible duplicate of CASE-204. The known issue has no confirmed workaround or ETA.'})]];
 if(ticketId==='ambiguous')return [...calls,['inspect_account',{}],['save_case',caseArgs({question:'Which workspace are you trying to open, which account is signed in, and what exact error do you see?',diagnosis:'The ticket does not identify an account, workspace, or precise symptom.'})]];
 calls.push(['search_docs',{query:'workspace access'}],['inspect_account',{}],['check_access',{}]);
 if(mode==='inspect')return [...calls,['save_case',caseArgs({category:'access',disposition:'draft',evidenceIds:['DOC-ACCESS'],diagnosis:'The customer suspects billing. The account lookup shows an active entitlement and missing membership; the workspace journey fails with missing-membership. No repair was performed.'})]];
 if(ticketId==='no-entitlement')return [...calls,['save_case',caseArgs({category:'access',disposition:'escalate',evidenceIds:['DOC-ACCESS'],diagnosis:'The account lacks an entitlement. The membership tool cannot grant subscription access. Support must verify the customer’s subscription before any change.'})]];
 calls.push(['repair_membership',{}]);
 if(mode==='repair')return [...calls,['save_case',caseArgs({category:'access',disposition:'action-completed',evidenceIds:['DOC-ACCESS'],diagnosis:'The membership action completed for the ticket account and workspace. The original journey still needs a post-action check.'})]];
 calls.push(['check_access',{}]);
 if(ticketId==='still-blocked')return [...calls,['inspect_service',{}],['save_case',caseArgs({category:'access',owner:'identity-team',disposition:'escalate',evidenceIds:['DOC-ACCESS'],diagnosis:'Membership was restored, but the original journey still fails. The service lookup confirms an SSO block; membership repair does not resolve identity configuration.'})]];
 return [...calls,['save_case',caseArgs({category:'access',disposition:'resolved',evidenceIds:['DOC-ACCESS'],diagnosis:'The entitlement was valid, missing membership was repaired, and the original workspace-page check now passes.'})]];
}
