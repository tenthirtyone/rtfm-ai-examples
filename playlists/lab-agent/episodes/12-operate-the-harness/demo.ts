import {readFile} from 'node:fs/promises';
console.log('Recorded local acceptance run; Proxmox and SSH are simulated. This command does not execute jobs.');
console.log(await readFile(new URL('./recordings/operations.json',import.meta.url),'utf8'));
