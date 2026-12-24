import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

type Item = {
  type?: string;
  role?: string;
  content?: string | Array<{ type: string; text?: string }>;
  [key: string]: unknown;
};
type ApiResponse = {
  status?: string;
  error?: { message?: string };
  output?: Item[];
};

const instructions =
  "Respond in one sentence unless the user explicitly requests a different length or format.";

async function main() {
  const args = process.argv.slice(2);
  const reset = args[0] === "--reset";
  if (reset) args.shift();
  const prompt = args.join(" ");
  if (!prompt.trim() && !reset) {
    throw new Error('Usage: npm run --silent chat:instructions -- [--reset] "Your prompt"');
  }
  const historyPath = process.env.CHAT_HISTORY_FILE ?? fileURLToPath(new URL("./data/history.json", import.meta.url));
  let history: Item[] = [];
  if (!reset) {
    try {
      const saved: unknown = JSON.parse(await readFile(historyPath, "utf8"));
      if (!Array.isArray(saved) || saved.some(item => !item || typeof item !== "object")) {
        throw new Error("Invalid chat history: expected an array of context items.");
      }
      history = saved;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
  async function save(items: Item[]) {
    await mkdir(dirname(historyPath), { recursive: true });
    const temporary = `${historyPath}.${process.pid}.tmp`;
    await writeFile(temporary, JSON.stringify(items, null, 2) + "\n", { mode: 0o600 });
    await rename(temporary, historyPath);
  }
  if (!prompt.trim()) {
    await save([]);
    console.log("Chat history cleared.");
    return;
  }
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey?.trim()) throw new Error("Set OPENAI_API_KEY in your environment or .env.");
  const input: Item[] = [...history, { role: "user", content: prompt }];
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "gpt-6.3-astra", instructions, input, store: false, include: ["reasoning.encrypted_content"] }),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiResponse | null;
    throw new Error(`OpenAI API ${response.status}: ${body?.error?.message ?? response.statusText}`);
  }
  const body = (await response.json()) as ApiResponse;
  if (body.status !== "completed") throw new Error(body.error?.message ?? `Response was ${body.status ?? "not completed"}.`);
  const output = body.output ?? [];
  const text = output.filter(item => item.type === "message")
    .flatMap(item => Array.isArray(item.content) ? item.content : [])
    .filter(content => content.type === "output_text")
    .map(content => content.text ?? "").join("\n");
  if (!text.trim()) throw new Error("The API response contained no answer text.");
  // Keep every output item for the next request; filter only what we display.
  await save([...input, ...output]);
  console.log(text);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Request failed.");
  process.exitCode = 1;
});
