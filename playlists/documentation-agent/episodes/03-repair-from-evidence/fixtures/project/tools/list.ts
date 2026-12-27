import {readFile} from 'node:fs/promises';
import {filterIssues} from '../src/filter.ts';
const args=process.argv.slice(2);
if(args.includes('--help')){
 console.log('Usage: node tools/list.ts --status open|closed|all\nRequires workspace.json (copy workspace.example.json first).');
}else{
 let config:{issueFile:string};
 try{config=JSON.parse(await readFile('workspace.json','utf8'));}catch{console.error('Missing workspace.json: copy workspace.example.json to workspace.json');process.exit(3);}
 if(args.length!==2||args[0]!=='--status'||!['open','closed','all'].includes(args[1])){console.error('Unknown option or status. Use --status open|closed|all.');process.exit(2);}
 const issues=JSON.parse(await readFile(config.issueFile,'utf8'));
 console.log(JSON.stringify(filterIssues(issues,args[1] as 'open'|'closed'|'all')));
}
