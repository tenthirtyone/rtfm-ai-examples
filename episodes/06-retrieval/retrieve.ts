import { readFile, readdir } from "node:fs/promises";
import type { Source } from "./answer.ts";

const stopWords = new Set(["a", "an", "the", "is", "are", "to", "of", "for", "in", "on", "do", "does", "how", "what", "which", "who", "i", "we", "it", "my", "our", "lantern"]);
export function terms(text: string): string[] {
  return [...new Set((text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(t => !stopWords.has(t)))];
}

export function retrieve(question: string, sources: Source[]): Source[] {
  const query = terms(question);
  const ranked = sources.map(source => {
    const words = new Set(terms(source.text));
    const score = query.filter(word => words.has(word)).length;
    return { source, score };
  });
  return ranked.filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score || a.source.name.localeCompare(b.source.name))
    .slice(0, 1).map(item => item.source);
}

export async function loadSources(): Promise<Source[]> {
  const directory = new URL("./docs/", import.meta.url);
  const names = (await readdir(directory)).filter(name => name.endsWith(".md")).sort();
  return Promise.all(names.map(async name => ({ name, text: await readFile(new URL(name, directory), "utf8") })));
}
