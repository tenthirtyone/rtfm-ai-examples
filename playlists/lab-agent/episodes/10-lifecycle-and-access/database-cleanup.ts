import {DatabaseSync} from 'node:sqlite';import {randomUUID} from 'node:crypto';import {connect,identifier,type Target} from './database.ts';
export type ManagedDatabase={targetId:string;database:string;role:string;requestId:string;databaseOid:string;roleOid:string;disposable:boolean};
export type DatabaseSnapshot={resource:ManagedDatabase;serverStarted:string;objects:string[]};
export type CleanupPlan={id:string;before:DatabaseSnapshot;impact:string[]};
export type DatabaseAdapter={read(resource:ManagedDatabase):Promise<DatabaseSnapshot|undefined>;drop(before:DatabaseSnapshot):Promise<void>};
function validate(r:ManagedDatabase){if(!r||Object.keys(r).sort().join(',')!=='database,databaseOid,disposable,requestId,role,roleOid,targetId')throw Error('Use the exact managed database contract');identifier(r.database);identifier(r.role);if(['postgres','template0','template1'].includes(r.database)||r.disposable!==true||! /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(r.requestId)||! /^\d+$/.test(r.databaseOid)||! /^\d+$/.test(r.roleOid)||!r.targetId)throw Error('Explicit disposable managed database record required');}
export class PostgresCleanup implements DatabaseAdapter{
 target:Target;constructor(target:Target){this.target=target;}
 async read(resource:ManagedDatabase):Promise<DatabaseSnapshot|undefined>{validate(resource);if(resource.targetId!==this.target.id)throw Error('Wrong explicit server target');const sql=connect(this.target);
  try{
   const [db]=await sql`SELECT oid::text AS oid,pg_get_userbyid(datdba) AS owner,shobj_description(oid,'pg_database') AS marker FROM pg_database WHERE datname=${resource.database}`;
   if(!db)return undefined;
   const [role]=await sql`SELECT oid::text AS oid,shobj_description(oid,'pg_authid') AS marker FROM pg_roles WHERE rolname=${resource.role}`;
   const marker='rtfm-request:'+resource.requestId;
   if(db.oid!==resource.databaseOid||db.owner!==resource.role||db.marker!==marker||role?.oid!==resource.roleOid||role?.marker!==marker)throw Error('Current database/role identity and ownership do not match the managed receipt');
   const [server]=await sql`SELECT pg_postmaster_start_time() AS started`;
   const app=connect(this.target,resource.database);let objects:string[];try{const rows=await app`SELECT n.nspname AS schema,c.relname AS name,c.relkind AS kind FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname NOT LIKE 'pg_%' AND n.nspname<>'information_schema' AND c.relkind IN ('r','p','v','m','S','f') ORDER BY n.nspname,c.relname`;objects=rows.map(r=>`${r.schema}.${r.name} (${r.kind})`);}finally{await app.end({timeout:2});}
   return {resource:{...resource},serverStarted:server.started.toISOString(),objects};
  }finally{await sql.end({timeout:2});}
 }
 async drop(before:DatabaseSnapshot){const current=await this.read(before.resource);if(JSON.stringify(current)!==JSON.stringify(before))throw Error('Database changed since review');const sql=connect(this.target);
  try{
   // Connect to postgres, assume only the approved database owner's role, and
   // issue one DROP outside a transaction. No FORCE, DROP ROLE or server action.
   await sql.unsafe(`SET ROLE ${identifier(before.resource.role)}`);
   const [identity]=await sql`SELECT oid::text AS oid,pg_get_userbyid(datdba) AS owner,shobj_description(oid,'pg_database') AS marker FROM pg_database WHERE datname=${before.resource.database}`;
   if(identity?.oid!==before.resource.databaseOid||identity.owner!==before.resource.role||identity.marker!=='rtfm-request:'+before.resource.requestId)throw Error('Database identity changed before submission');
   await sql.unsafe(`DROP DATABASE ${identifier(before.resource.database)}`);
  }finally{await sql.end({timeout:2});}
 }
}
export class DatabaseCleanup{
 db:DatabaseSync;
 constructor(path:string){this.db=new DatabaseSync(path);this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS db_cleanup_operations(id TEXT PRIMARY KEY,plan TEXT,approved TEXT,state TEXT,result TEXT);
 CREATE TABLE IF NOT EXISTS db_cleanup_claims(target TEXT PRIMARY KEY,operation TEXT);
 CREATE TABLE IF NOT EXISTS db_cleanup_workers(operation TEXT PRIMARY KEY,token TEXT);
 CREATE TABLE IF NOT EXISTS db_cleanup_events(seq INTEGER PRIMARY KEY,operation TEXT,state TEXT,evidence TEXT);`);}
 close(){this.db.close();}
 get(id:string){const r=this.db.prepare('SELECT * FROM db_cleanup_operations WHERE id=?').get(id) as any;if(!r)throw Error('Cleanup operation not found');return {plan:JSON.parse(r.plan) as CleanupPlan,state:r.state as string,approved:r.approved===r.plan,result:r.result?JSON.parse(r.result):null};}
 async propose(resource:ManagedDatabase,adapter:DatabaseAdapter){validate(resource);const before=await adapter.read(resource);if(!before)throw Error('Database is absent');const plan:CleanupPlan={id:randomUUID(),before,impact:[`Permanently remove database ${resource.targetId}/${resource.database} (OID ${resource.databaseOid})`,'Remove every object and all rows in this database at execution time',`Observed relations: ${before.objects.length?before.objects.join(', '):'none'}`,`Retain application role ${resource.role}, other databases and the shared PostgreSQL server`,'No tested backup is asserted by this plan']};this.db.prepare('INSERT INTO db_cleanup_operations(id,plan,state) VALUES(?,?,?)').run(plan.id,JSON.stringify(plan),'proposed');return plan;}
 approve(plan:CleanupPlan){if(this.db.prepare("UPDATE db_cleanup_operations SET approved=plan,state='approved' WHERE id=? AND plan=? AND state='proposed'").run(plan.id,JSON.stringify(plan)).changes!==1)throw Error('Exact displayed cleanup approval required');}
 claim(id:string){const token=randomUUID(),r=this.get(id).plan.before.resource,target=JSON.stringify([r.targetId,r.database]);this.db.exec('BEGIN IMMEDIATE');try{const held=this.db.prepare('SELECT operation FROM db_cleanup_claims WHERE target=?').get(target) as any;if(held&&held.operation!==id||this.db.prepare('SELECT 1 FROM db_cleanup_workers WHERE operation=?').get(id)){this.db.exec('COMMIT');return undefined;}this.db.prepare('INSERT OR IGNORE INTO db_cleanup_claims VALUES(?,?)').run(target,id);this.db.prepare('INSERT INTO db_cleanup_workers VALUES(?,?)').run(id,token);this.db.exec('COMMIT');return token;}catch(error){this.db.exec('ROLLBACK');throw error;}}
 record(id:string,token:string,state:string,result:unknown){this.db.exec('BEGIN IMMEDIATE');try{if(!this.db.prepare('SELECT 1 FROM db_cleanup_workers WHERE operation=? AND token=?').get(id,token))throw Error('Cleanup worker ownership changed');this.db.prepare('UPDATE db_cleanup_operations SET state=?,result=? WHERE id=?').run(state,JSON.stringify(result),id);this.db.prepare('INSERT INTO db_cleanup_events(operation,state,evidence) VALUES(?,?,?)').run(id,state,JSON.stringify(result));this.db.exec('COMMIT');}catch(error){this.db.exec('ROLLBACK');throw error;}}
 release(id:string,token:string){this.db.exec('BEGIN IMMEDIATE');try{const r=this.db.prepare('DELETE FROM db_cleanup_workers WHERE operation=? AND token=?').run(id,token);if(r.changes===1&&['proposed','approved','complete'].includes(this.get(id).state))this.db.prepare('DELETE FROM db_cleanup_claims WHERE operation=?').run(id);this.db.exec('COMMIT');}catch(error){this.db.exec('ROLLBACK');throw error;}}
 async execute(id:string,adapter:DatabaseAdapter){const original=this.get(id);if(!original.approved)throw Error('Exact cleanup approval required');if(original.state==='complete')return original;const token=this.claim(id);if(!token)return {...this.get(id),state:'busy'};
  try{
   const op=this.get(id);if(op.state==='approved'){
    const current=await adapter.read(op.plan.before.resource);if(JSON.stringify(current)!==JSON.stringify(op.plan.before))throw Error('Database changed since approval; review again');
    this.record(id,token,'intent',{target:op.plan.before.resource,impact:op.plan.impact});
    try{await adapter.drop(op.plan.before);this.record(id,token,'acknowledged',{dropAcknowledged:true});}catch{this.record(id,token,'needs_attention',{reason:'Drop failed or response unavailable; inspect without resubmitting'});}
   }
   const acknowledged=!!this.db.prepare("SELECT 1 FROM db_cleanup_events WHERE operation=? AND state='acknowledged'").get(id);
   let absent=false;try{absent=await adapter.read(op.plan.before.resource)===undefined;}catch{this.record(id,token,'needs_attention',{reason:'Current identity or visibility unresolved'});return this.get(id);}
   this.record(id,token,acknowledged&&absent?'complete':'needs_attention',{dropAcknowledged:acknowledged,databaseAbsent:absent,reason:acknowledged&&absent?'Approved database removal verified':'No automatic retry; inspect original operation and retained identity evidence'});return this.get(id);
  }finally{this.release(id,token);}
 }
}
