type ApiResponse = {
  status?: string;
  error?: { message?: string };
  output?: Array<{
    type: string;
    content?: Array<{ type: string; text?: string }>;
  }>;
};

async function main() {
  const input = process.argv.slice(2).join(" ");
  if (!input.trim()) {
    throw new Error('Usage: npm run --silent prompt -- "Your prompt"');
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey?.trim()) {
    throw new Error("Set OPENAI_API_KEY in your environment or .env.");
  }

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model: "gpt-6.3-astra", input }),
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiResponse | null;
    throw new Error(`OpenAI API ${response.status}: ${body?.error?.message ?? response.statusText}`);
  }

  const body = (await response.json()) as ApiResponse;
  if (body.status !== "completed") {
    throw new Error(body.error?.message ?? `Response was ${body.status ?? "not completed"}.`);
  }

  const text = (body.output ?? [])
    .filter((item) => item.type === "message")
    .flatMap((item) => item.content ?? [])
    .filter((content) => content.type === "output_text")
    .map((content) => content.text ?? "")
    .join("\n");

  if (!text.trim()) {
    throw new Error("The API response contained no answer text.");
  }
  console.log(text);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Request failed.");
  process.exitCode = 1;
});
