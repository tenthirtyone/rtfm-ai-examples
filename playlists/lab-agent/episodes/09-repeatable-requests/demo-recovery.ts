import {readFile} from 'node:fs/promises';console.log(await readFile(new URL('recordings/executor-recovery.json',import.meta.url),'utf8'));
