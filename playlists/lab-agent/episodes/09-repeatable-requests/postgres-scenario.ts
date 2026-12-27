import {join} from 'node:path';import {localCluster} from './local.ts';import {connect} from './database.ts';import {Requests,run,type Spec} from './requests.ts';import {PostgresRequests} from './postgres-requests.ts';
export async function postgresScenario(){const cluster=await localCluster(),path=join(cluster.dir,'requests.sqlite');let store=new Requests(path);const adapter=new PostgresRequests(cluster.target,join(cluster.dir,'receipts'));let submissions=0;
 try{
  const first:Spec={id:'postgres-request-one',kind:'postgres-database',target:cluster.target.id,name:'demo_notes',role:'demo_notes_app'};store.register(first);store.approve(first);
  const interruptedResponse={inspect:adapter.inspect.bind(adapter),async submit(request:Parameters<typeof adapter.submit>[0]){submissions++;await adapter.submit(request);throw Error('Simulated lost caller response after real SQL completion');}};
  const created=await run(store,first.id,interruptedResponse);store.close();store=new Requests(path);const replayed=await run(store,first.id,interruptedResponse);
  const second:Spec={...first,id:'postgres-request-two',name:'demo_reports',role:'demo_reports_app'};store.register(second);store.approve(second);const distinct=await run(store,second.id,interruptedResponse);
  let duplicateRequest='';try{store.register({...first,id:'duplicate-name'});}catch(error){duplicateRequest=(error as Error).message;}
  const admin=connect(cluster.target);let counts,unmanaged;
  try{
   await admin.unsafe('CREATE DATABASE unmanaged_notes');
   const conflict:Spec={...first,id:'unmanaged-request',name:'unmanaged_notes',role:'unmanaged_app'};store.register(conflict);store.approve(conflict);unmanaged=await run(store,conflict.id,interruptedResponse);
   const [dbs]=await admin`SELECT count(*)::int AS count FROM pg_database WHERE datname IN ('demo_notes','demo_reports')`;
   const [roles]=await admin`SELECT count(*)::int AS count FROM pg_roles WHERE rolname IN ('demo_notes_app','demo_reports_app')`;
   const [unmanagedRole]=await admin`SELECT count(*)::int AS count FROM pg_roles WHERE rolname='unmanaged_app'`;
   counts={managedDatabases:dbs.count,managedApplicationRoles:roles.count,unmanagedRoleCreated:unmanagedRole.count};
  }finally{await admin.end({timeout:2});}
  if(created.status!=='complete'||replayed.status!=='reused'||distinct.status!=='complete'||unmanaged.status!=='needs_attention'||submissions!==2||counts.managedDatabases!==2||counts.managedApplicationRoles!==2||counts.unmanagedRoleCreated!==0)throw Error('Unexpected real PostgreSQL replay result');
  return {source:'Real owned temporary PostgreSQL cluster; caller response interruption is simulated, SQL and authentication are real',postgresVersion:cluster.version,created,replayed,distinct,duplicateRequest,unmanaged,submissions,counts};
 }finally{store.close();await cluster.close();}}
