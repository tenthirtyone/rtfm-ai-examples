import {readdir,readFile,stat,realpath} from 'node:fs/promises';import {join,dirname} from 'node:path';import {createDatabase,connect,type Target} from './database.ts';import {canonical,type Adapter,type Request,type Evidence} from './requests.ts';
export class PostgresRequests implements Adapter{
 target:Target;directory:string;
 constructor(target:Target,directory='data/postgres'){this.target=target;this.directory=directory;}
 spec(request:Request){const s=canonical(request.spec);if(s.kind!=='postgres-database'||s.target!==this.target.id)throw Error('Request must select this explicit PostgreSQL server');return s;}
 async submit(request:Request){const s=this.spec(request);await createDatabase(this.target,s.name,s.role,join(this.directory,s.id),s.id);}
 async inspect(request:Request):Promise<Evidence>{
  const s=this.spec(request),tag=`rtfm-request:${s.id}`,admin=connect(this.target);
  try{
   const [db]=await admin`SELECT oid::text AS oid,pg_get_userbyid(datdba) AS owner,datallowconn,shobj_description(oid,'pg_database') AS marker FROM pg_database WHERE datname=${s.name}`;
   const [role]=await admin`SELECT oid::text AS oid,rolcanlogin,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls,shobj_description(oid,'pg_authid') AS marker FROM pg_roles WHERE rolname=${s.role}`;
   const details={source:'live PostgreSQL catalog and authenticated application connection',target:s.target,database:s.name,role:s.role,databaseOid:db?.oid??null,roleOid:role?.oid??null};
   if(!db&&!role)return {state:'absent',details};
   if((db&&db.marker!==tag)||(role&&role.marker!==tag)||(db&&db.owner!==s.role))return {state:'conflict',details:{...details,reason:'Ownership marker or database owner mismatch; no adoption'}};
   if(!db||!role||!db.datallowconn||!role.rolcanlogin||role.rolsuper||role.rolcreatedb||role.rolcreaterole||role.rolreplication||role.rolbypassrls)return {state:'owned-partial',details:{...details,reason:'Owned objects are incomplete or application-role privileges drifted'}};
   const dir=join(this.directory,s.id);let report:any;
   try{
    const names=(await readdir(dir)).filter(n=>n.endsWith('.json'));
    const reports=await Promise.all(names.map(async n=>JSON.parse(await readFile(join(dir,n),'utf8'))));
    const matches=reports.filter(r=>r.ownership===s.id&&r.targetId===s.target&&r.database===s.name&&r.role===s.role&&r.status==='ready'&&r.verification?.databaseOid===db.oid&&r.verification?.roleOid===role.oid);
    if(matches.length!==1)throw Error('No unique matching receipt');report=matches[0];
    const file=await realpath(report.credentialReference);if(dirname(file)!==await realpath(dir)||(await stat(file)).mode&0o077)throw Error('Credential path or permissions mismatch');
    const password=(await readFile(file,'utf8')).trim();if(!/^[a-f0-9]{64}$/.test(password))throw Error('Invalid private credential');
    const app=connect(this.target,s.name,s.role,password);try{const [check]=await app`SELECT 1 AS value,current_user AS role,current_database() AS database`;if(check.value!==1||check.role!==s.role||check.database!==s.name)throw Error('Application identity mismatch');}finally{await app.end({timeout:2});}
   }catch{return {state:'owned-partial',details:{...details,reason:'Matching private receipt and authenticated application access were not established'}};}
   return {state:'owned-ready',details:{...details,ownership:tag,receiptId:report.id,applicationSelectOne:'verified',credential:'not included'}};
  }finally{await admin.end({timeout:2});}
 }
}
