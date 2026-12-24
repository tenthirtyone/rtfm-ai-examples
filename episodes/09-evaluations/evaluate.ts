import { readFile, mkdir, writeFile } from "node:fs/promises";
import { runAgent, type Result } from "./agent.ts";
export type Case = { id: string; question: string; status: string; contains: string; calls: string[] };
export function grade(test: Case, result: Result): string[] {
  if (result.status !== "completed") return ["no completed answer"];
  const failures: string[] = [];
  if (result.answer.status !== test.status) failures.push("wrong answer status");
  if (test.contains && !result.answer.answer.includes(test.contains)) failures.push("expected fact absent");
  if (JSON.stringify(result.calls) !== JSON.stringify(test.calls)) failures.push("unexpected tool sequence");
  return failures;
}
export async function evaluate(maxCalls: number) {
  const cases: Case[] = JSON.parse(await readFile(new URL("./cases.json", import.meta.url), "utf8"));
  const rows = [];
  for (const test of cases) {
    const started = performance.now();
    try {
      const result = await runAgent(test.question, { maxCalls, log: () => {} });
      const failures = grade(test, result);
      rows.push({ id: test.id, passed: !failures.length, failures, result, elapsed_ms: Math.round(performance.now() - started) });
    } catch (error) {
      rows.push({ id: test.id, passed: false, failures: [error instanceof Error ? error.message : "Request failed"], elapsed_ms: Math.round(performance.now() - started) });
    }
    const row = rows.at(-1)!;
    console.log(`${row.passed ? "PASS" : "FAIL"}  ${test.id}${row.failures.length ? ': '+row.failures.join('; ') : ''}`);
  }
  const passed = rows.filter(row => row.passed).length;
  const report = { model: "gpt-6.3-astra", maxCalls, created_at: new Date().toISOString(), passed, total: rows.length, rows };
  const dir = new URL("./data/", import.meta.url); await mkdir(dir, { recursive: true });
  await writeFile(new URL(`eval-${maxCalls}.json`, dir), JSON.stringify(report, null, 2)+'\n');
  console.log(`RESULT  ${passed}/${rows.length} cases passed (maxCalls=${maxCalls})`);
  console.log(`SAVED  data/eval-${maxCalls}.json`);
  return report;
}
