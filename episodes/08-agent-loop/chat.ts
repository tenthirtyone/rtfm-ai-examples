import { runAgent } from "./agent.ts";
import { showAnswer } from "./answer.ts";
const args = process.argv.slice(2);
let maxCalls = 3;
if (args[0] === "--max-calls") { args.shift(); maxCalls = Number(args.shift()); }
const prompt = args.join(" ");
if (!prompt.trim()) { console.error('Usage: chat:agent -- [--max-calls 3] "Question"'); process.exitCode = 1; }
else runAgent(prompt, { maxCalls }).then(result => {
  if (result.status === "completed") showAnswer(result.answer);
  else { console.log("STATUS  limit_reached (no final answer)"); process.exitCode = 2; }
}).catch((error: unknown) => { console.error(error instanceof Error ? error.message : "Request failed."); process.exitCode = 1; });
