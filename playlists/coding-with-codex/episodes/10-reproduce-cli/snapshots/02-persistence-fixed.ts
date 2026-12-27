import { readFile,writeFile,mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
export type Issue={id:string;title:string;status:'open'|'closed'};
async function load(file:string):Promise<Issue[]> {
 try{return JSON.parse(await readFile(file,'utf8'));}
 catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return [];throw e;}
}
export async function run(args:string[],file:string):Promise<string> {
 const [command,...rest]=args;
 if(command==='add'){
  const title=rest.join(' ');
  if(!title)throw Error('A nonempty title is required');
  const issues=await load(file);
  const issue:Issue={id:randomUUID(),title,status:'open'};
  await mkdir(dirname(file),{recursive:true});
  await writeFile(file,JSON.stringify([...issues,issue],null,2)+'\n');
  return `ADDED  ${issue.title} [${issue.status}]`;
 }
 if(command==='list'){
  const issues=await load(file);
  return issues.map(i=>`[${i.status}] ${i.title}`).join('\n')||'No issues';
 }
 throw Error('Use add "title" or list');
}
