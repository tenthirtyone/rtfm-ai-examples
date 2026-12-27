export type Issue = {id:string;status:'open'|'closed'};
export function filterIssues(issues:Issue[],status:'open'|'closed'|'all'):Issue[]{
  return status==='all'?issues:issues.filter(issue=>issue.status===status);
}
