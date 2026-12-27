import {mkdir,readdir,lstat,copyFile,chmod,readFile,writeFile,rename,rm} from 'node:fs/promises';
import {join,resolve,relative,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Queue} from './store.ts';
function within(parent:string,path:string){const r=relative(parent,path);return r!==''&&!r.startsWith('..')&&!isAbsolute(r);}
async function tree(source:string,destination:string,skipRuntime=false){
 await mkdir(destination,{mode:0o700});
 for(const entry of await readdir(source)){if(skipRuntime&&['runner.lock','control.sock'].includes(entry))continue;const from=join(source,entry),to=join(destination,entry),s=await lstat(from);if(s.isDirectory())await tree(from,to);else if(s.isFile()){await copyFile(from,to);await chmod(to,0o600);}else throw Error('Snapshots reject symlinks and special files');}
}
async function empty(path:string,allowLock=false){const names=await readdir(path);if(names.some(n=>!allowLock||n!=='runner.lock'))throw Error('Restore destination must be empty');}
export async function backup(configDir:string,stateDir:string,destination:string){
 for(const path of [configDir,stateDir,destination])if(!isAbsolute(path))throw Error('Absolute paths required');
 if(within(stateDir,destination)||within(configDir,destination)||destination===stateDir||destination===configDir)throw Error('Backup must be outside source trees');
 const c=JSON.parse(await readFile(join(configDir,'config.json'),'utf8'));
 if(c.stateDir!==stateDir||!within(stateDir,c.plansDb)||!within(configDir,c.postgresTarget)||!within(configDir,c.bootstrap))throw Error('Use the documented state/config layout');
 const staging=destination+'.partial';await mkdir(staging,{mode:0o700});
 try{await tree(stateDir,join(staging,'state'),true);await tree(configDir,join(staging,'config'));await writeFile(join(staging,'manifest.json'),JSON.stringify({schema:1,stateDir,configDir,createdAt:new Date().toISOString(),containsSecrets:true,scope:'Stopped-runner state and config; no VM or application data backup'},null,2)+'\n',{mode:0o600});
  // Refuse to overwrite an existing backup, including an empty directory.
  await mkdir(destination,{mode:0o700});await rename(join(staging,'state'),join(destination,'state'));await rename(join(staging,'config'),join(destination,'config'));await rename(join(staging,'manifest.json'),join(destination,'manifest.json'));await rm(staging,{recursive:true});
 }catch(e){await rm(staging,{recursive:true,force:true});throw e;}
}
export async function restore(source:string,configDir:string,stateDir:string){
 const manifest=JSON.parse(await readFile(join(source,'manifest.json'),'utf8'));
 if(manifest.schema!==1||manifest.configDir!==configDir||manifest.stateDir!==stateDir)throw Error('Restore requires the original absolute paths on a disposable replacement runner');
 await empty(stateDir,true);await empty(configDir);
 // Copy into empty destinations; leave a partial restore inspectable if copying fails.
 for(const [from,to,skip] of [[join(source,'state'),stateDir,true],[join(source,'config'),configDir,false]] as const){
  for(const entry of await readdir(from)){if(skip&&['runner.lock','control.sock'].includes(entry))throw Error('Unexpected runtime artifact in backup');const s=await lstat(join(from,entry));if(s.isDirectory())await tree(join(from,entry),join(to,entry));else if(s.isFile()){await copyFile(join(from,entry),join(to,entry));await chmod(join(to,entry),0o600);}else throw Error('Special file in backup');}
 }
 const queue=new Queue(join(stateDir,'queue.sqlite'));try{queue.start();}finally{queue.close();}
}
async function main(){const [mode,configDir,stateDir,destination,...extra]=process.argv.slice(2);if(extra.length||!destination||!['backup','restore'].includes(mode))throw Error('Usage: snapshot.sh backup|restore CONFIG_DIR STATE_DIR BACKUP_DIR');if(mode==='backup')await backup(configDir,stateDir,destination);else await restore(destination,configDir,stateDir);console.log(mode==='backup'?'Private stopped-runner backup saved':'Restored paused; verify original runner is stopped and reconcile before resuming');}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(()=>{console.error('Snapshot operation failed; inspect partial files without overwriting them');process.exitCode=1;});
