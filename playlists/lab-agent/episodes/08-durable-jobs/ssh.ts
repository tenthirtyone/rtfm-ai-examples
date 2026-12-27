import {execFile} from 'node:child_process';import {isIP} from 'node:net';import {isAbsolute} from 'node:path';
export type SshSettings={user:string;identityFile:string;knownHostsFile:string};
export function sshArgs(address:string,alias:string,settings:SshSettings){
 if(!isIP(address)||!/^rtfm-[a-zA-Z0-9-]+$/.test(alias)||!settings.user.match(/^[a-z_][a-z0-9_-]*$/)||![settings.identityFile,settings.knownHostsFile].every(p=>isAbsolute(p)&&!/[\n\r\0]/.test(p)))throw Error('Invalid SSH identity, address or file path');
 return ['-F','/dev/null','-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','-o',`HostKeyAlias=${alias}`,'-o',`UserKnownHostsFile=${settings.knownHostsFile}`,'-o','GlobalKnownHostsFile=/dev/null','-o','IdentitiesOnly=yes','-o','ConnectTimeout=5','-i',settings.identityFile,`${settings.user}@${address}`,'cloud-init status --wait'];
}
export async function verifySsh(address:string,alias:string,settings:SshSettings){const args=sshArgs(address,alias,settings);return await new Promise<{hostIdentityVerified:boolean;sshConnected:boolean;cloudInitComplete:boolean}>(resolve=>{execFile('ssh',args,{timeout:15000,maxBuffer:64000},(error,stdout)=>{const ready=!error&&/^status: done\s*$/m.test(stdout);resolve({hostIdentityVerified:ready,sshConnected:ready,cloudInitComplete:ready});});});}
