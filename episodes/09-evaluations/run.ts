import { evaluate } from "./evaluate.ts";
const args = process.argv.slice(2);
const maxCalls = args.length === 0 ? 3 : args[0] === "--max-calls" && args.length === 2 ? Number(args[1]) : NaN;
if (!Number.isInteger(maxCalls) || maxCalls < 0 || maxCalls > 8) { console.error("Usage: eval:agent -- [--max-calls 3]"); process.exitCode = 1; }
else evaluate(maxCalls).then(report => { if (report.passed !== report.total) process.exitCode = 2; })
  .catch((error: unknown) => { console.error(error instanceof Error ? error.message : "Evaluation failed"); process.exitCode = 1; });
