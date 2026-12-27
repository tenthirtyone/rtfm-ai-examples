import {readFile} from 'node:fs/promises';import {Proxmox} from './client.ts';
try{
 if(process.argv.slice(2).join(' ')!=='inventory')throw Error('Usage: node --env-file=.env cli.ts inventory');
 if(!process.env.PVE_URL||!process.env.PVE_TOKEN_ID||!process.env.PVE_TOKEN_SECRET)throw Error('Set PVE_URL, PVE_TOKEN_ID and PVE_TOKEN_SECRET');
 const ca=process.env.PVE_CA_FILE?await readFile(process.env.PVE_CA_FILE,'utf8'):undefined;
 const client=new Proxmox({origin:process.env.PVE_URL,tokenId:process.env.PVE_TOKEN_ID,tokenSecret:process.env.PVE_TOKEN_SECRET,ca});
 console.log(JSON.stringify(await client.inventory(),null,2));
}catch(error){console.error((error as Error).message);process.exitCode=1;}
