import type {Adapter,Plan,VM,Observation} from './lifecycle.ts';
export class Fixture implements Adapter{
 resources=new Map<number,VM>();tasks=new Map<string,{plan:Plan;done:boolean}>();writes:Plan[]=[];
 async read(node:string,id:number){const vm=this.resources.get(id);return vm?.node===node?structuredClone(vm):undefined;}
 async submit(plan:Plan){this.writes.push(structuredClone(plan));const task='fixture-task:'+plan.id;this.tasks.set(task,{plan,done:false});return {task};}
 finish(task:string){const t=this.tasks.get(task);if(!t)throw Error('Task missing');const a=t.plan.action,vm=this.resources.get(a.vmid);if(!vm)throw Error('Target missing');if(a.kind==='stop')vm.status='stopped';else if(a.kind==='grow-disk')vm.diskGiB=a.diskGiB;else this.resources.delete(a.vmid);t.done=true;}
 async observe(plan:Plan,task?:string):Promise<Observation>{const t=task?this.tasks.get(task):undefined;if(!t||JSON.stringify(t.plan)!==JSON.stringify(plan))return {state:'needs_attention',evidence:{source:'synthetic fixture',reason:'Exact task identity unresolved'}};return {state:t.done?'complete':'running',evidence:{source:'synthetic fixture',task,taskComplete:t.done,resourcePresent:this.resources.has(plan.action.vmid)}};}
}
