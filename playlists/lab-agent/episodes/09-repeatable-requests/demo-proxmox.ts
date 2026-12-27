import {readFile} from 'node:fs/promises';console.log(await readFile(new URL('recordings/proxmox-replay.json',import.meta.url),'utf8'));
