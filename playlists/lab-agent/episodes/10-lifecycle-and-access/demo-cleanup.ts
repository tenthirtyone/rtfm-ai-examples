import {readFile} from 'node:fs/promises';console.log(await readFile(new URL('recordings/database-cleanup.json',import.meta.url),'utf8'));
