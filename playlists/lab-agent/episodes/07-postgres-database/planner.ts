import {DatabaseSync} from 'node:sqlite';import {randomUUID} from 'node:crypto';
export type Proposal={service:'postgres';name:string|null;cores:number|null;memoryMiB:number|null;diskGiB:number|null};
export type Defaults={node:string;storage:string;bridge:string;templateId:number;runnerId:number;name:string|null;cores:number;memoryMiB:number;diskGiB:number;network:'dhcp'|null;vmidStart:number;vmidEnd:number;reserveMemoryMiB:number;reserveDiskGiB:number};
export type Inventory={capturedAt:string;source:string;node:string;storage:string;bridge:string;templateId:number;templateDiskGiB:number;guestIds:number[];guestNames:string[];availableMemoryMiB:number;availableDiskGiB:number;availableVcpuBudget:number};
export type Plan={id:string;service:'postgres';node:string;storage:string;bridge:string;templateId:number;vmid:number;name:string;cores:number;memoryMiB:number;diskGiB:number;network:'dhcp';defaultsUsed:string[];inventoryAt:string;inventorySource:string};
export function proposal(value:unknown):Proposal{if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Expected proposal object');const p=value as Proposal;if(Object.keys(p).sort().join(',')!=='cores,diskGiB,memoryMiB,name,service'||p.service!=='postgres')throw Error('This chapter accepts only the PostgreSQL proposal contract');if(p.name!==null&&(typeof p.name!=='string'||!p.name.match(/^[a-z][a-z0-9-]{0,62}$/)))throw Error('Invalid guest name');for(const k of ['cores','memoryMiB','diskGiB'] as const)if(p[k]!==null&&(!Number.isSafeInteger(p[k])||p[k]!<=0))throw Error('Invalid requested '+k);return p;}
function positive(n:number,label:string){if(!Number.isSafeInteger(n)||n<=0)throw Error('Invalid '+label);}
export function resolve(p:Proposal,d:Defaults,i:Inventory,vmid:number,now=Date.now()):Plan{
 proposal(p);for(const k of ['node','storage','bridge'] as const)if(typeof d[k]!=='string'||!d[k].match(/^[a-zA-Z][a-zA-Z0-9_-]*$/))throw Error('Missing or invalid '+k);
 for(const k of ['templateId','runnerId','cores','memoryMiB','diskGiB','vmidStart','vmidEnd','reserveMemoryMiB','reserveDiskGiB'] as const)positive(d[k],k);
 if(d.vmidStart<100||d.vmidEnd<d.vmidStart||d.vmidEnd-d.vmidStart>10000)throw Error('Invalid configured VM ID pool');
 const age=now-Date.parse(i.capturedAt);if(!Number.isFinite(age)||age<0||age>300000)throw Error('Refresh inventory within five minutes');
 if(!i.source||i.node!==d.node||i.storage!==d.storage||i.bridge!==d.bridge||i.templateId!==d.templateId||!i.guestIds.includes(d.templateId)||!i.guestIds.includes(d.runnerId))throw Error('Inventory must verify configured node, storage, bridge, template and runner');
 for(const k of ['templateDiskGiB','availableMemoryMiB','availableDiskGiB','availableVcpuBudget'] as const)positive(i[k],k);
 if(!Array.isArray(i.guestNames)||!Array.isArray(i.guestIds)||i.guestIds.some(n=>!Number.isSafeInteger(n)))throw Error('Invalid guest inventory');
 const missing=[];if(!(p.name??d.name))missing.push('guest name');if(d.network!=='dhcp')missing.push('guest network policy');if(missing.length)throw Error('Please specify: '+missing.join(', '));
 const name=p.name??d.name!;if(!/^[a-z][a-z0-9-]{0,62}$/.test(name))throw Error('Invalid configured name');
 if(vmid<d.vmidStart||vmid>d.vmidEnd||i.guestIds.includes(vmid)||vmid===d.runnerId||vmid===d.templateId)throw Error('VM ID not available in configured pool');
 const plan:Plan={id:randomUUID(),service:'postgres',node:d.node,storage:d.storage,bridge:d.bridge,templateId:d.templateId,vmid,name,cores:p.cores??d.cores,memoryMiB:p.memoryMiB??d.memoryMiB,diskGiB:p.diskGiB??d.diskGiB,network:'dhcp',defaultsUsed:['node','storage','bridge','templateId','network',...(['name','cores','memoryMiB','diskGiB'] as const).filter(k=>p[k]===null)],inventoryAt:i.capturedAt,inventorySource:i.source};
 if(plan.diskGiB<i.templateDiskGiB)throw Error('Guest disk smaller than template');return plan;
}
export class Ledger{
 db:DatabaseSync;
 constructor(path:string){this.db=new DatabaseSync(path);this.db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS plans(id TEXT PRIMARY KEY, vmid INTEGER UNIQUE, name TEXT UNIQUE, plan TEXT NOT NULL, approved_plan TEXT)');}
 close(){this.db.close();}
 reserve(p:Proposal,d:Defaults,i:Inventory,now=Date.now()){
  this.db.exec('BEGIN IMMEDIATE');try{
   const rows=this.db.prepare('SELECT plan FROM plans').all() as {plan:string}[],existing=rows.map(r=>JSON.parse(r.plan) as Plan);
   let vmid=d.vmidStart;while(vmid<=d.vmidEnd&&(i.guestIds.includes(vmid)||existing.some(r=>r.vmid===vmid)))vmid++;
   const plan=resolve(p,d,i,vmid,now);
   if(i.guestNames.includes(plan.name)||existing.some(r=>r.name===plan.name))throw Error('Guest name already exists or is reserved');
   const sum=(key:'cores'|'memoryMiB'|'diskGiB')=>existing.reduce((n,r)=>n+r[key],0)+plan[key];
   if(sum('memoryMiB')+d.reserveMemoryMiB>i.availableMemoryMiB||sum('diskGiB')+d.reserveDiskGiB>i.availableDiskGiB||sum('cores')>i.availableVcpuBudget)throw Error('Plan exceeds available capacity after reservations and reserves');
   this.db.prepare('INSERT INTO plans(id,vmid,name,plan) VALUES(?,?,?,?)').run(plan.id,plan.vmid,plan.name,JSON.stringify(plan));this.db.exec('COMMIT');return plan;
  }catch(error){this.db.exec('ROLLBACK');throw error;}
 }
 get(id:string){const row=this.db.prepare('SELECT plan,approved_plan FROM plans WHERE id=?').get(id) as {plan:string;approved_plan:string|null}|undefined;if(!row)throw Error('Plan not found');return {plan:JSON.parse(row.plan) as Plan,approved:row.plan===row.approved_plan};}
 approve(displayed:Plan){const text=JSON.stringify(displayed);const result=this.db.prepare('UPDATE plans SET approved_plan=plan WHERE id=? AND plan=?').run(displayed.id,text);if(result.changes!==1)throw Error('Displayed plan differs from reserved plan; review again');return this.get(displayed.id);}
 requireApproval(plan:Plan){const row=this.get(plan.id);if(!row.approved||JSON.stringify(row.plan)!==JSON.stringify(plan))throw Error('Exact plan approval required');return row.plan;}
 cancel(id:string){const result=this.db.prepare('DELETE FROM plans WHERE id=?').run(id);if(result.changes!==1)throw Error('Plan not found');}
}
