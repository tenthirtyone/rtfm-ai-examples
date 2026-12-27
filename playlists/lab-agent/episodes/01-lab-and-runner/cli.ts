import {readFile} from 'node:fs/promises';import {createReadStream} from 'node:fs';import {createHash} from 'node:crypto';import {hostname,platform} from 'node:os';import {validateConfig,check,commands,quote,type Inventory} from './lab.ts';
try{
 const [action,...args]=process.argv.slice(2);
 if(action==='runner')console.log(JSON.stringify({hostname:hostname(),platform:platform(),node:process.version,cwd:process.cwd()},null,2));
 else if(action==='verify-image'){
  const [path,expected]=args;if(!path||!expected||!/^[a-f0-9]{64}$/.test(expected))throw Error('Use verify-image PATH EXPECTED_SHA256');
  const hash=createHash('sha256');for await(const chunk of createReadStream(path))hash.update(chunk);if(hash.digest('hex')!==expected)throw Error('Image checksum mismatch');console.log('Image bytes match the supplied checksum; publisher provenance must be verified separately.');
 }else if(action==='preview'){
  if(args.length!==2)throw Error('Use preview CONFIG_JSON INVENTORY_JSON');
  const c=validateConfig(JSON.parse(await readFile(args[0],'utf8'))),i=JSON.parse(await readFile(args[1],'utf8')) as Inventory;
  console.log(JSON.stringify(check(c,i),null,2));console.log('\nPreview only. Verify image and installed qm syntax before manual execution.');
  console.log(commands(c).map(argv=>argv.map(quote).join(' ')).join('\n'));
 }else throw Error('Commands: runner | verify-image PATH SHA256 | preview CONFIG_JSON INVENTORY_JSON');
}catch(error){console.error((error as Error).message);process.exitCode=1;}
