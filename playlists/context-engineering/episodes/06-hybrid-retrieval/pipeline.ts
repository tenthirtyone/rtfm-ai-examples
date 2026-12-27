import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
export type Chunk = { id: string; file: string; section: string; revision: string; text: string };
export type Hit = { chunk: Chunk; score: number };
export function chunkDocument(file: string, text: string): Chunk[] {
  const revision = createHash('sha256').update(text).digest('hex').slice(0, 12);
  const sections = text.split(/^## /m).slice(1);
  return sections.map(part => {
    const [section, ...body] = part.trim().split('\n');
    return { id: `${file}#${section}`, file, section, revision, text: body.join('\n').trim() };
  });
}
export async function loadChunks(): Promise<Chunk[]> {
  const dir = new URL('./docs/', import.meta.url);
  const files = (await readdir(dir)).filter(f => f.endsWith('.md')).sort();
  const groups = await Promise.all(files.map(async file => chunkDocument(file, await readFile(new URL(file, dir), 'utf8'))));
  return groups.flat();
}
const stop = new Set('a an the is are to of for in on do does how what which i we it my our can with'.split(' '));
export function terms(text: string): string[] {
  return [...new Set((text.toLowerCase().match(/[a-z0-9_]+/g) ?? []).filter(t => !stop.has(t)))];
}
export function keyword(query: string, chunks: Chunk[]): Hit[] {
  const q = terms(query);
  return chunks.map(chunk => ({ chunk, score: q.filter(t => terms(chunk.text+' '+chunk.section).includes(t)).length }))
    .filter(hit => hit.score > 0).sort((a,b) => b.score-a.score || a.chunk.id.localeCompare(b.chunk.id));
}
export function cosine(a: number[], b: number[]): number {
  if (!a.length || a.length !== b.length || [...a,...b].some(x => !Number.isFinite(x))) throw Error('Invalid embedding dimensions or values');
  const norm = Math.hypot(...a)*Math.hypot(...b);
  if (!norm) throw Error('Zero-length embedding');
  return a.reduce((sum,x,i) => sum+x*b[i],0)/norm;
}
export function semantic(query: number[], chunks: Chunk[], vectors: number[][]): Hit[] {
  if (chunks.length !== vectors.length) throw Error('Embedding count mismatch');
  return chunks.map((chunk,i) => ({chunk,score:cosine(query,vectors[i])})).sort((a,b) => b.score-a.score || a.chunk.id.localeCompare(b.chunk.id));
}
export function fuse(lists: Hit[][]): Hit[] {
  const hits = new Map<string, Hit>();
  for (const list of lists) list.forEach((hit, rank) => {
    const prev = hits.get(hit.chunk.id);
    hits.set(hit.chunk.id,{chunk:hit.chunk,score:(prev?.score ?? 0)+1/(60+rank+1)});
  });
  return [...hits.values()].sort((a,b) => b.score-a.score || a.chunk.id.localeCompare(b.chunk.id));
}
export function contextText(chunk: Chunk): string { return `SOURCE ID: ${chunk.id}\nREVISION: ${chunk.revision}\n${chunk.text}`; }
export function pack(hits: Hit[], maxCharacters: number) {
  if (!Number.isInteger(maxCharacters) || maxCharacters < 0) throw Error('Invalid character budget');
  const selected: Chunk[] = [], skipped: string[] = []; let used = 0;
  for (const {chunk} of hits) {
    const cost = contextText(chunk).length + (selected.length ? 2 : 0);
    if (used+cost > maxCharacters) { skipped.push(chunk.id); continue; }
    selected.push(chunk); used += cost;
  }
  return { selected, skipped, used, maxCharacters, text:selected.map(contextText).join('\n\n') };
}
export type Answer = { status:'answered'|'insufficient_evidence'; answer:string; citations:{id:string;quote:string}[] };
export function validateAnswer(value: unknown, chunks: Chunk[]): Answer {
  const a = value as Answer;
  if (!a || !['answered','insufficient_evidence'].includes(a.status) || typeof a.answer!=='string' || !a.answer.trim() || !Array.isArray(a.citations)) throw Error('Invalid answer structure');
  if (a.status==='answered' && !a.citations.length) throw Error('Answered result needs evidence');
  if (a.status==='insufficient_evidence' && a.citations.length) throw Error('Insufficient-evidence result must not cite a supported answer');
  for (const c of a.citations) {
    if (!c || typeof c.id!=='string' || typeof c.quote!=='string' || !c.quote.trim()) throw Error('Invalid citation');
    const source = chunks.find(s=>s.id===c.id);
    if (!source || !source.text.includes(c.quote)) throw Error('Citation is not in supplied context');
  }
  return a;
}
