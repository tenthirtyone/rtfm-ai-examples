import {readFile} from 'node:fs/promises';console.log(await readFile(new URL('recordings/lifecycle.json',import.meta.url),'utf8'));
