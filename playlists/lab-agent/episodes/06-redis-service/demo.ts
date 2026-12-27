import {readFile} from 'node:fs/promises';console.log(await readFile(new URL('recordings/local-service.json',import.meta.url),'utf8'));
