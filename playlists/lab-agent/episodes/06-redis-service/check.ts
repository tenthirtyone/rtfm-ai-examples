import {readFile,stat} from 'node:fs/promises';import {health} from './health.ts';
try{
 const [host,portText,credentialFile]=process.argv.slice(2);if(!host||!portText||!credentialFile||process.argv.length!==5)throw Error('Usage: node check.ts HOST PORT CREDENTIAL_FILE');
 const info=await stat(credentialFile);if(!info.isFile()||(info.mode&0o077)!==0)throw Error('Credential must be a private file (mode 600 or stricter)');
 const password=(await readFile(credentialFile,'utf8')).trim();console.log(JSON.stringify({...await health({host,port:Number(portText),username:'rtfm'},password),credentialReference:credentialFile},null,2));
}catch(error){console.error((error as Error).message);process.exitCode=1;}
