export type Config={node:string;storage:string;bridge:string;templateId:number;runnerId:number;runnerName:string;guestUser:string;publicKeyPath:string;imagePath:string;imageSha256:string;runner:{cores:number;memoryMiB:number;diskGiB:number};templateDiskGiB:number;reserveMemoryMiB:number;reserveDiskGiB:number;ipconfig:string};
export type Inventory={kind:string;capturedAt:string;node:string;physicalCores:number;logicalCpus:number;availableMemoryMiB:number;storage:{name:string;availableGiB:number;active:boolean};bridges:string[];guestIds:number[]};
function name(value:unknown,label:string){if(typeof value!=='string'||!value.match(/^[a-zA-Z][a-zA-Z0-9_-]{0,62}$/))throw Error(`Invalid ${label}`);}
function positive(value:unknown,label:string){if(typeof value!=='number'||!Number.isSafeInteger(value)||value<=0)throw Error(`Invalid ${label}`);}
export function validateConfig(value:unknown):Config{
 if(!value||typeof value!=='object')throw Error('Expected configuration object');const c=value as Config;
 for(const field of ['node','storage','bridge','runnerName','guestUser'] as const)name(c[field],field);
 for(const field of ['templateId','runnerId','templateDiskGiB','reserveMemoryMiB','reserveDiskGiB'] as const)positive(c[field],field);
 if(c.templateId<100||c.runnerId<100||c.templateId===c.runnerId)throw Error('Choose distinct VM IDs of at least 100');
 for(const field of ['cores','memoryMiB','diskGiB'] as const)positive(c.runner?.[field],field);
 if(c.runner.diskGiB<c.templateDiskGiB)throw Error('Runner disk cannot be smaller than template disk');
 for(const field of ['publicKeyPath','imagePath'] as const)if(typeof c[field]!=='string'||!c[field].startsWith('/')||/[\n\r\0,]/.test(c[field]))throw Error(`Use an absolute ${field} without commas or control characters`);
 if(!/^[a-f0-9]{64}$/.test(c.imageSha256))throw Error('Set the verified image SHA256');
 if(c.ipconfig!=='ip=dhcp')throw Error('This bootstrap example supports an explicitly selected DHCP network');
 return c;
}
export function check(c:Config,i:Inventory,now=Date.now()){
 validateConfig(c);
 if(!i||typeof i!=='object'||typeof i.kind!=='string'||!i.kind.trim())throw Error('Inventory needs a source kind');
 const age=now-Date.parse(i.capturedAt);if(!Number.isFinite(age)||age<0||age>300_000)throw Error('Inventory must be captured within the last five minutes');
 if(i.node!==c.node)throw Error('Inventory node does not match');
 for(const field of ['physicalCores','logicalCpus','availableMemoryMiB'] as const)positive(i[field],field);
 if(!Array.isArray(i.guestIds)||i.guestIds.some(id=>!Number.isSafeInteger(id)||id<100)||!Array.isArray(i.bridges))throw Error('Invalid inventory');
 if(i.guestIds.includes(c.templateId)||i.guestIds.includes(c.runnerId))throw Error('Selected VM ID already exists');
 if(!i.bridges.includes(c.bridge))throw Error('Bridge not found');
 if(i.storage?.name!==c.storage||i.storage.active!==true)throw Error('Storage missing or inactive');
 if(!Number.isFinite(i.storage.availableGiB)||i.storage.availableGiB<0)throw Error('Invalid available storage');
 if(c.runner.cores>i.logicalCpus)throw Error('Requested vCPUs exceed host logical CPUs');
 if(c.runner.memoryMiB+c.reserveMemoryMiB>i.availableMemoryMiB)throw Error('Insufficient available memory after reserve');
 const diskNeeded=c.templateDiskGiB+c.runner.diskGiB+c.reserveDiskGiB;
 if(diskNeeded>i.storage.availableGiB)throw Error('Insufficient storage for template, full clone and reserve');
 return {source:i.kind,node:i.node,physicalCores:i.physicalCores,logicalCpus:i.logicalCpus,memoryAfterRunnerMiB:i.availableMemoryMiB-c.runner.memoryMiB,diskBudgetGiB:diskNeeded,warning:'Snapshot admission only; no reservation. Recheck before execution. vCPUs are not dedicated cores.'};
}
export function commands(c:Config){validateConfig(c);const t=String(c.templateId),r=String(c.runnerId);return [
 ['qm','create',t,'--name','lab-base','--memory','2048','--net0',`virtio,bridge=${c.bridge}`,'--scsihw','virtio-scsi-pci'],
 ['qm','set',t,'--scsi0',`${c.storage}:0,import-from=${c.imagePath}`],
 ['qm','set',t,'--ide2',`${c.storage}:cloudinit`,'--boot','order=scsi0','--serial0','socket','--vga','serial0'],
 ['qm','template',t],
 ['qm','clone',t,r,'--name',c.runnerName,'--full','1','--storage',c.storage],
 ['qm','set',r,'--cores',String(c.runner.cores),'--memory',String(c.runner.memoryMiB),'--ciuser',c.guestUser,'--sshkeys',c.publicKeyPath,'--ipconfig0',c.ipconfig],
 ['qm','resize',r,'scsi0',`${c.runner.diskGiB}G`],
 ['qm','start',r],
 ];}
export function quote(value:string){return "'"+value.replaceAll("'","'\\''")+"'";}
