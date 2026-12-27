import {readFile} from 'node:fs/promises';console.log(await readFile(new URL('recordings/databases.json',import.meta.url),'utf8'));
