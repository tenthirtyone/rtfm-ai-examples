import { readFile } from "node:fs/promises";
import type { Source } from "./answer.ts";

export async function loadSources(): Promise<Source[]> {
  const text = await readFile(new URL("./docs/lantern.md", import.meta.url), "utf8");
  return [{ name: "lantern.md", text }];
}
