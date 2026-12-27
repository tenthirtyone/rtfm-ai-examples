import {DatabaseSync} from 'node:sqlite';import type {Adapter,Request,Evidence} from './requests.ts';
export class Fixture implements Adapter{
 db:DatabaseSync;
 constructor(path:string){this.db=new DatabaseSync(path);this.db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS resources(key TEXT PRIMARY KEY,owner TEXT NOT NULL,ready INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS submissions(job TEXT PRIMARY KEY,count INTEGER NOT NULL);');}
 close(){this.db.close();}
 keys(r:Request){return r.spec.kind==='redis-vm'?[`vm:${r.spec.target}:${r.allocation.vmid}`]:[`database:${r.spec.target}:${r.spec.name}`,`role:${r.spec.target}:${r.spec.role}`];}
 async inspect(r:Request):Promise<Evidence>{const rows=this.keys(r).map(key=>this.db.prepare('SELECT * FROM resources WHERE key=?').get(key) as any);return {state:rows.every(row=>!row)?'absent':rows.some(row=>row&&row.owner!==r.spec.id)?'conflict':rows.every(row=>row?.owner===r.spec.id&&row.ready===1)?'owned-ready':'owned-partial',details:{source:'persistent deterministic fixture, not a live lab',resources:rows.map((row,n)=>row??{key:this.keys(r)[n],absent:true})}};}
 async submit(r:Request){this.db.exec('BEGIN IMMEDIATE');try{this.db.prepare('INSERT INTO submissions VALUES(?,1) ON CONFLICT(job) DO UPDATE SET count=count+1').run(r.spec.id);for(const key of this.keys(r))this.db.prepare('INSERT INTO resources VALUES(?,?,1)').run(key,r.spec.id);this.db.exec('COMMIT');}catch(error){this.db.exec('ROLLBACK');throw error;}}
}
