import {Lifecycle,type Policy} from './lifecycle.ts';import {Fixture} from './fixture.ts';
export async function scenario(){const store=new Lifecycle(':memory:'),lab=new Fixture();const policy:Policy={protectedVmIds:[9100,9300],managed:[{node:'pve',vmid:9200,owner:'plan-demo',disposable:true},{node:'pve',vmid:9100,owner:'runner',disposable:false},{node:'pve',vmid:9300,owner:'shared-postgres',disposable:false}],maxDiskGiB:64};
 try{
  for(const [vmid,owner] of [[9200,'plan-demo'],[9100,'runner'],[9300,'shared-postgres'],[9400,'unmanaged']] as const)lab.resources.set(vmid,{node:'pve',vmid,name:'demo-'+vmid,owner,status:'running',diskGiB:16,volumes:[`local-lvm:vm-${vmid}-disk-0`],snapshots:['before-demo']});
  const rejected:{vmid:number;reason:string}[]=[];for(const vmid of [9400,9100,9300])try{await store.propose({kind:'stop',node:'pve',vmid},lab,policy);}catch(error){rejected.push({vmid,reason:(error as Error).message});}
  const stopPlan=await store.propose({kind:'stop',node:'pve',vmid:9200},lab,policy);store.approve(stopPlan);const stopping=await store.execute(stopPlan.id,lab,policy);lab.finish(stopping.task!);const stopped=await store.execute(stopPlan.id,lab,policy);
  const resizeProposal=await store.propose({kind:'grow-disk',node:'pve',vmid:9200,diskGiB:32},lab,policy);
  const cleanupPlan=await store.propose({kind:'delete-vm',node:'pve',vmid:9200},lab,policy);store.approve(cleanupPlan);const deleting=await store.execute(cleanupPlan.id,lab,policy);lab.finish(deleting.task!);const deleted=await store.execute(cleanupPlan.id,lab,policy);
  if(lab.resources.has(9200)||lab.resources.size!==3||lab.writes.length!==2||store.get(resizeProposal.id).state!=='proposed')throw Error('Unexpected lifecycle scope');
  return {source:'Real approval/journal code; all VM resources and task completion are deterministic fixtures',rejected,stopPlan,stopped,resizeProposal,resizeState:store.get(resizeProposal.id).state,cleanupPlan,deleted,remainingResources:[...lab.resources.values()],submittedActions:lab.writes.map(p=>p.action),events:store.db.prepare('SELECT * FROM events ORDER BY seq').all()};
 }finally{store.close();}}
