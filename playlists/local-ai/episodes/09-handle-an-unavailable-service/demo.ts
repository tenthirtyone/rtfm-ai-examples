import {readFile} from 'node:fs/promises';
const capture=JSON.parse(await readFile(new URL('recordings/lifecycle.json',import.meta.url),'utf8'));
console.log('Replay of an actual isolated Ollama service lifecycle:',capture.capturedAt);
console.log('Service running:',capture.available);
console.log('Owned service stopped:',capture.unavailable);
