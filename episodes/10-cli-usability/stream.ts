import { instructions, type Item, type Reply, type Usage } from "./client.ts";
import { answerSchema } from "./answer.ts";
import { tools } from "./tool.ts";
type Event = { type: string; delta?: string; message?: string; response?: { status?: string; output?: Item[]; usage?: Usage } };
// Transport chunks are not event boundaries: retain incomplete lines and UTF-8 sequences.
export async function* events(body: ReadableStream<Uint8Array>): AsyncGenerator<Event> {
  const reader = body.getReader(), decoder = new TextDecoder();
  let buffer = "", data: string[] = [];
  function line(value: string): Event | undefined {
    if (value.endsWith("\r")) value = value.slice(0, -1);
    if (value === "") {
      const payload = data.join("\n"); data = [];
      if (payload && payload !== "[DONE]") return JSON.parse(payload) as Event;
    } else if (value.startsWith("data:")) data.push(value.slice(5).replace(/^ /, ""));
  }
  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      let newline: number;
      while ((newline = buffer.indexOf("\n")) >= 0) {
        const event = line(buffer.slice(0, newline)); buffer = buffer.slice(newline + 1);
        if (event) yield event;
      }
      if (done) break;
    }
    // An unterminated event is not committed. The consumer requires response.completed.
  } finally { await reader.cancel(); reader.releaseLock(); }
}
// Show only the answer string from partial structured output, without guessing unfinished escapes.
export function answerPreview(json: string): string {
  const match = /"answer"\s*:\s*"/.exec(json);
  if (!match) return "";
  let raw = "";
  for (let i = match.index + match[0].length; i < json.length; i++) {
    const c = json[i];
    if (c === '"') break;
    if (c === "\\") {
      const next = json[i + 1]; if (!next) break;
      const size = next === "u" ? 6 : 2;
      if (i + size > json.length) break;
      raw += json.slice(i, i + size); i += size - 1;
    } else raw += c;
  }
  try { return JSON.parse('"' + raw + '"') as string; } catch { return ""; }
}
export async function consume(body: ReadableStream<Uint8Array>, onPreview: (value: string) => void): Promise<Reply> {
  let text = "", completed: Reply | undefined;
  for await (const event of events(body)) {
    if (event.type === "response.output_text.delta") { text += event.delta ?? ""; onPreview(answerPreview(text)); }
    else if (event.type === "response.completed") {
      if (event.response?.status !== "completed") throw new Error("Invalid completion event.");
      completed = { output: event.response.output ?? [], usage: event.response.usage };
    } else if (["response.failed", "response.incomplete", "error"].includes(event.type)) throw new Error(`Stream ${event.type}; preview is incomplete.`);
    else if (event.type === "response.refusal.delta") throw new Error("The model declined the request.");
  }
  if (!completed) throw new Error("Stream interrupted; preview is incomplete. No completed answer.");
  return completed;
}
export function streamingClient(onPreview: (value: string) => void) {
  const stats = { requests: 0, input_tokens: 0, output_tokens: 0, total_tokens: 0, usage_reports: 0, first_text_ms: null as number | null, started: performance.now() };
  async function request(input: Item[], signal: AbortSignal): Promise<Reply> {
    const key = process.env.OPENAI_API_KEY;
    if (!key?.trim()) throw new Error("Set OPENAI_API_KEY in your environment or .env.");
    stats.requests++;
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST", signal, headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "gpt-6.3-astra", instructions, input, tools, parallel_tool_calls: false,
        text: { format: { type: "json_schema", name: "grounded_answer", strict: true, schema: answerSchema } },
        stream: true, store: false, include: ["reasoning.encrypted_content"] }),
    });
    if (!response.ok) throw new Error(`OpenAI API ${response.status}. Check credentials, model access, quota or rate limits.`);
    if (!response.body) throw new Error("Missing response stream.");
    const reply = await consume(response.body, value => {
      if (value && stats.first_text_ms === null) stats.first_text_ms = Math.round(performance.now() - stats.started);
      onPreview(value);
    });
    if (reply.usage) {
      stats.usage_reports++;
      stats.input_tokens += reply.usage.input_tokens; stats.output_tokens += reply.usage.output_tokens; stats.total_tokens += reply.usage.total_tokens;
    }
    return reply;
  }
  return { request, stats };
}
