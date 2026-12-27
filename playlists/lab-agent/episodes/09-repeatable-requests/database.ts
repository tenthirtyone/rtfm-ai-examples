import postgres from 'postgres';import {mkdir,open,writeFile} from 'node:fs/promises';import {randomBytes,randomUUID} from 'node:crypto';import {join} from 'node:path';
export type Target={id:string;host:string;port:number;provisioner:string;password:string};
export function identifier(value:string){if(!/^[a-z][a-z0-9_]{0,39}$/.test(value)||value.startsWith('pg_'))throw Error('Use a lowercase identifier of at most 40 characters, without pg_ prefix');return '"'+value+'"';}
export function connect(target:Target,database='postgres',username=target.provisioner,password=target.password){
 if(!target.id||!['127.0.0.1','localhost','::1'].includes(target.host)||!Number.isInteger(target.port)||target.port<1||target.port>65535)throw Error('Explicit loopback server target required; use a verified tunnel for remote servers');
 return postgres({host:target.host,port:target.port,username,password,database,ssl:false,max:1,connect_timeout:5,idle_timeout:5,prepare:false,onnotice:()=>{},connection:{statement_timeout:10000,application_name:'rtfm-postgres-lesson'}});
}
export async function createDatabase(target:Target,database:string,role:string,dir='data',ownership?:string){
 if(ownership!==undefined&&!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(ownership))throw Error('Invalid request ownership ID');
 const dbName=identifier(database),roleName=identifier(role);if(database===role||role===target.provisioner)throw Error('Use distinct database, application role and provisioning identity');identifier(target.provisioner);
 const admin=connect(target);let phase='preflight',report:any;await mkdir(dir,{recursive:true,mode:0o700});
 try{
  const [identity]=await admin`SELECT current_user AS name, pg_postmaster_start_time() AS started`;
  if(identity.name!==target.provisioner)throw Error('Provisioning identity mismatch');
  const [flags]=await admin`SELECT rolcreatedb,rolcreaterole,rolsuper FROM pg_roles WHERE rolname=current_user`;
  if(flags.rolsuper||!flags.rolcreatedb||!flags.rolcreaterole)throw Error('Use a dedicated non-superuser CREATEDB/CREATEROLE identity');
  if((await admin`SELECT 1 FROM pg_database WHERE datname=${database}`).length||(await admin`SELECT 1 FROM pg_roles WHERE rolname=${role}`).length)throw Error('Database or role already exists; no adoption or password reset performed');
  const id=randomUUID(),password=randomBytes(32).toString('hex'),credentialReference=join(dir,id+'.credential');
  const file=await open(credentialReference,'wx',0o600);try{await file.writeFile(password+'\n');await file.sync();}finally{await file.close();}
  report={id,ownership,targetId:target.id,host:target.host,port:target.port,database,role,credentialReference,status:'partial',serverStarted:identity.started};
  const save=()=>writeFile(join(dir,id+'.json'),JSON.stringify({...report,phase},null,2)+'\n',{mode:0o600});
  phase='role-create-intent';await save();
  // Identifiers are validated/quoted; generated secret is strictly hexadecimal, never model text.
  await admin.begin(async sql=>{
   await sql.unsafe(`CREATE ROLE ${roleName} LOGIN PASSWORD '${password}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`);
   if(ownership)await sql.unsafe(`COMMENT ON ROLE ${roleName} IS 'rtfm-request:${ownership}'`);
  });
  phase='role-created';await save();
  await admin.unsafe(`GRANT ${roleName} TO ${identifier(target.provisioner)} WITH SET TRUE`);
  phase='database-create-intent';await save();
  // PostgreSQL CREATE DATABASE must execute outside a transaction block.
  await admin.unsafe(`CREATE DATABASE ${dbName} OWNER ${roleName} TEMPLATE template0 ALLOW_CONNECTIONS false`);
  phase='database-created-access-pending';await save();
  await admin.unsafe(`SET ROLE ${roleName}`);
  if(ownership)await admin.unsafe(`COMMENT ON DATABASE ${dbName} IS 'rtfm-request:${ownership}'`);
  await admin.unsafe(`REVOKE ALL ON DATABASE ${dbName} FROM PUBLIC`);
  await admin.unsafe(`GRANT CONNECT ON DATABASE ${dbName} TO ${roleName}`);
  await admin.unsafe(`ALTER DATABASE ${dbName} ALLOW_CONNECTIONS true`);
  await admin.unsafe('RESET ROLE');
  const app=connect(target,database,role,password);
  try{
   await app.unsafe('REVOKE ALL ON SCHEMA public FROM PUBLIC');
   const [check]=await app`SELECT 1 AS value,current_user AS role,current_database() AS database`;
   const [owner]=await app`SELECT pg_get_userbyid(datdba) AS owner, oid::text AS database_oid FROM pg_database WHERE datname=current_database()`;
   if(check.value!==1||check.role!==role||check.database!==database||owner.owner!==role)throw Error('Application verification mismatch');
   const [roleIdentity]=await app`SELECT oid::text AS role_oid FROM pg_roles WHERE rolname=current_user`;
   report.verification={...check,owner:owner.owner,databaseOid:owner.database_oid,roleOid:roleIdentity.role_oid};report.status='ready';phase='application-verified';await save();return report;
  }finally{await app.end({timeout:2});}
 }catch(error){if(report){report.error='Database workflow incomplete; inspect retained role/database before retrying';await writeFile(join(dir,report.id+'.json'),JSON.stringify({...report,phase},null,2)+'\n',{mode:0o600});throw Error(report.error+'; report ID '+report.id);}throw Error((error as Error).message.includes('already exists')?'Database or role already exists; unchanged':'Database preflight failed; verify target and dedicated provisioning identity');}
 finally{await admin.end({timeout:2});}
}
