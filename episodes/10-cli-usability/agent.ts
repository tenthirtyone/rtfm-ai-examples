import { parseAnswer, type Source, type Answer } from "./answer.ts";
import { request, type Item, type Reply } from "./client.ts";
import { executeTool } from "./tool.ts";
export type Result = { status: "completed"; answer: Answer; calls: string[]; requests: number } | { status: "limit_reached"; calls: string[]; requests: number };
export async function runAgent(prompt: string, options: { maxCalls?: number; log?: (line: string) => void; request?: (input: Item[], signal: AbortSignal) => Promise<Reply> } = {}): Promise<Result> {
  const maxCalls = options.maxCalls ?? 3;
  if (!Number.isInteger(maxCalls) || maxCalls < 0 || maxCalls > 8) throw new Error("maxCalls must be an integer from 0 to 8.");
  const log = options.log ?? console.log;
  const send = options.request ?? request;
  const signal = AbortSignal.timeout(60_000);
  const input: Item[] = [{ role: "user", content: prompt }];
  const sources: Source[] = [], calls: string[] = [];
  let requests = 0;
  while (true) {
    signal.throwIfAborted();
    const { output } = await send(input, signal); requests++;
    if (output.some(item => Array.isArray(item.content) && item.content.some(c => c.type === "refusal"))) throw new Error("The model declined the request.");
    const pending = output.filter(item => item.type === "function_call");
    if (!pending.length) {
      const text = output.flatMap(item => item.type === "message" && Array.isArray(item.content) ? item.content : [])
        .filter(c => c.type === "output_text").map(c => c.text ?? "").join("\n");
      const answer = parseAnswer(text, sources);
      log(`STOP  final answer after ${calls.length} tool call(s)`);
      return { status: "completed", answer, calls, requests };
    }
    input.push(...output);
    for (const call of pending) {
      signal.throwIfAborted();
      if (calls.length >= maxCalls) {
        log(`STOP  tool-call limit ${maxCalls}; next request was not executed`);
        return { status: "limit_reached", calls, requests };
      }
      if (typeof call.name !== "string" || typeof call.arguments !== "string" || typeof call.call_id !== "string") throw new Error("Malformed tool call.");
      calls.push(call.name);
      log(`STEP ${calls.length}  ${call.name}(${call.arguments})`);
      const result = await executeTool(call.name, call.arguments);
      log(`RESULT  ${JSON.stringify(result)}`);
      if (result.found) sources.push({ name: result.source, text: String(result.value) });
      input.push({ type: "function_call_output", call_id: call.call_id, output: JSON.stringify(result) });
    }
  }
}
