import {DatabaseSync} from 'node:sqlite';
export type Work={id:string;kind:'redis-vm'|'postgres-database';state:string;result:string|null};
export class Queue{
 db:DatabaseSync;
 constructor(path:string){this.db=new DatabaseSync(path);this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS work(id TEXT PRIMARY KEY,kind TEXT,state TEXT,result TEXT);
 CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY,id TEXT,state TEXT,detail TEXT);
 CREATE TABLE IF NOT EXISTS control(id INTEGER PRIMARY KEY CHECK(id=1),paused INTEGER);
 INSERT OR IGNORE INTO control VALUES(1,1);`);}
 start(){this.db.exec('BEGIN IMMEDIATE');try{this.db.exec("UPDATE control SET paused=1; INSERT INTO events(id,state,detail) SELECT id,'needs_attention','Runner restarted during execution; inspect original request executor claim' FROM work WHERE state='executing'; UPDATE work SET state='needs_attention',result='Interrupted execution; inspect original registry and task evidence' WHERE state='executing';");this.db.exec('COMMIT');}catch(e){this.db.exec('ROLLBACK');throw e;}}
 paused(){return this.db.prepare('SELECT paused FROM control').get()!.paused===1;}
 pause(){this.db.exec('UPDATE control SET paused=1');}
 resume(review:unknown){const r=review as any;if(!r||Object.keys(r).sort().join(',')!=='basis,previousRunnerStopped,reconciled,reviewedBy'||r.previousRunnerStopped!==true||r.reconciled!==true||typeof r.reviewedBy!=='string'||!r.reviewedBy.trim()||typeof r.basis!=='string'||!r.basis.trim())throw Error('Reviewed stopped-runner and reconciliation evidence required');this.db.exec('BEGIN IMMEDIATE');try{this.db.prepare("INSERT INTO events(id,state,detail) VALUES(NULL,'resumed',?)").run(JSON.stringify(r));this.db.exec('UPDATE control SET paused=0; COMMIT');}catch(e){this.db.exec('ROLLBACK');throw e;}}
 enqueue(id:string,kind:Work['kind']){const old=this.db.prepare('SELECT kind FROM work WHERE id=?').get(id);if(old&&old.kind!==kind)throw Error('Work identity differs');this.db.prepare("INSERT OR IGNORE INTO work VALUES(?,?,'queued',NULL)").run(id,kind);}
 retry(id:string){if(!this.paused())throw Error('Pause before requesting reconciliation');const r=this.db.prepare("UPDATE work SET state='queued' WHERE id=? AND state='needs_attention'").run(id);if(r.changes!==1)throw Error('Only an inspected attention item can be queued');}
 next(){return this.db.prepare("SELECT * FROM work WHERE state IN ('queued','running','in_progress') ORDER BY rowid LIMIT 1").get() as Work|undefined;}
 set(id:string,state:string,result:string|null=null){this.db.exec('BEGIN IMMEDIATE');try{this.db.prepare('UPDATE work SET state=?,result=? WHERE id=?').run(state,result,id);this.db.prepare('INSERT INTO events(id,state,detail) VALUES(?,?,?)').run(id,state,result);this.db.exec('COMMIT');}catch(e){this.db.exec('ROLLBACK');throw e;}}
 status(){return {paused:this.paused(),work:this.db.prepare('SELECT * FROM work ORDER BY rowid').all()};}
 close(){this.db.close();}
}
