import { runAgent } from "./agent.ts";
import { showAnswer } from "./answer.ts";
import { consume, streamingClient } from "./stream.ts";
async function main() {
  const args = process.argv.slice(2);
  if (args[0] === "--demo-interruption") {
    console.log("LOCAL SIMULATION  truncated stream; no API call");
    const payload = JSON.stringify({ type: "response.output_text.delta", delta: '{"answer":"The active environment is' });
    await consume(new ReadableStream({ start(controller) { controller.enqueue(new TextEncoder().encode(`data: ${payload}\n\n`)); controller.close(); } }), value => console.log(`PREVIEW  ${value}`));
    return;
  }
  const prompt = args.join(" ");
  if (!prompt.trim()) throw new Error('Usage: chat:stream -- "Question"');
  let shown = "", previewStarted = false;
  const client = streamingClient(value => {
    if (!value) return;
    if (!previewStarted) { process.stdout.write("PREVIEW (unvalidated)  "); previewStarted = true; }
    if (value.startsWith(shown)) process.stdout.write(value.slice(shown.length));
    shown = value;
  });
  let result;
  try { result = await runAgent(prompt, { request: client.request, log: line => { if (previewStarted) { process.stdout.write("\n"); previewStarted = false; } console.log(line); } }); }
  finally { if (previewStarted) process.stdout.write("\n"); }
  if (result.status !== "completed") { console.log("STATUS  limit_reached"); process.exitCode = 2; return; }
  console.log("VALIDATED RESULT"); showAnswer(result.answer);
  const s = client.stats;
  console.log(`USAGE  ${s.input_tokens} input + ${s.output_tokens} output = ${s.total_tokens} tokens across ${s.requests} requests`);
  if (s.usage_reports !== s.requests) console.log("USAGE WARNING  totals omit requests without usage reports");
  console.log(`TIMING  first answer text ${s.first_text_ms ?? 'unavailable'} ms; total ${Math.round(performance.now() - s.started)} ms`);
  console.log("COST  tokens are usage, not a dollar price; check current model pricing and billing");
}
main().catch((error: unknown) => { console.error(`ERROR  ${error instanceof Error ? error.message : 'Request failed'}`); process.exitCode = 1; });
