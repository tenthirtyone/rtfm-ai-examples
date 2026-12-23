# Episode 01 — Prompt engineering with the OpenAI API

[All episodes](../../README.md) · [RTFM AI on YouTube](https://www.youtube.com/@RTFMAI) · [Commands and recorded examples](commands.md)

Start with a request from the terminal. Inspect the complete API response, then use a small TypeScript helper to print only the answer. Try more specific instructions and repeat a prompt to compare wording.

## 1. Set up

Use Node.js 24+, npm, Git, curl, and an OpenAI API key with access to `gpt-6.3-astra`, the model used in the video. These examples make real API requests and can incur usage charges. Commands below use Bash or Zsh; on Windows, use WSL for the same shell commands.

```sh
git clone https://github.com/tenthirtyone/rtfm-ai-examples.git
cd rtfm-ai-examples/episodes/01-prompt-engineering
node --version
cp .env.example .env
```

Open `.env` in your editor and put your API key after `OPENAI_API_KEY=`. The file is ignored by Git. Avoid displaying it while recording or screen sharing.

No `npm install` is needed: the helper uses Node's built-in `fetch` and TypeScript support. The helper source is identical to the video's `scripts/prompt.ts`; the npm launcher uses Node 24 directly instead of the production repo's `tsx` loader.

## 2. Send the first request with curl

Load your own `.env` into the current shell so curl can use the key:

```sh
set -a
source .env
set +a
```

Then send the request shown in the video:

```sh
curl --silent --show-error --fail-with-body \
  https://api.openai.com/v1/responses \
  -H "Authorization: Bearer ${OPENAI_API_KEY:?Set OPENAI_API_KEY first}" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-6.3-astra",
    "input": "Explain prompt engineering in two sentences."
  }'
```

Expect a JSON object containing the response status, generated output, and metadata such as usage. Inspect the `output` array for message content with `type: "output_text"`. Your wording and metadata will vary; an identical paragraph is not a success requirement.

## 3. Print only the answer with TypeScript

```sh
npm run --silent prompt -- "Explain prompt engineering in two sentences."
```

Change the string literal and run the command again:

```sh
npm run --silent prompt -- "Explain prompt engineering in exactly two sentences using simple, beginner-friendly language. Define what it is in the first sentence and explain why it matters in the second."
```

The [helper](scripts/prompt.ts) reads command-line arguments, sends a POST to `/v1/responses`, checks status, collects text from message items, and prints it. It reports API errors rather than silently showing an empty answer. Running it without a prompt prints its usage message.

## 4. Follow the experiments

Use the [command guide](commands.md) to:

1. Ask the model to propose instructions, then try them.
2. Ask about the limits of prompting.
3. Check what context this helper actually sends.
4. Repeat the same question three times and compare the responses.

Assess whether the answer follows the requested format and whether its claims are correct. Asking a model to write a prompt does not make that prompt or its answer automatically reliable.

## Context and determinism

This helper sends only the current input. It does not send earlier messages or connect requests using a conversation identifier. Terminal history is visible to you, but it is not automatically included in the request. This describes this helper, not a limitation of every API integration.

The repeated-run experiment concerns **determinism**: whether the same input produces the same output. **Idempotency** concerns the intended effect of repeating an operation. Different wording alone does not establish whether an operation is idempotent. The video contains a recorded prompt that conflates these concepts; its corrected narration makes the distinction.

Next episode: conversation history and context. We will keep this episode's independent-request example available alongside later versions.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Unknown option, TypeScript loading error, or missing `fetch` | Run `node --version`; use Node 24 or newer. |
| `Set OPENAI_API_KEY...` | Run from this episode directory, fill in `.env`, and use `source .env` with `set -a` before curl. The npm command loads `.env` itself. |
| HTTP 401 | Check the key and the OpenAI project it belongs to. |
| HTTP 403 or model-not-found response | Check model access. If necessary, replace the model literal in both the curl example and `scripts/prompt.ts` with a model your account can use. |
| HTTP 429 | Read the returned error: check quota/billing or wait before retrying a rate-limited request. |
| Empty answer or incomplete response | Read the reported status/error; the helper only prints text from a completed response. |
| Different wording from the video | Expected: compare structure, meaning, and correctness rather than exact text. |

## References

- [Official OpenAI text-generation guide](https://developers.openai.com/api/docs/guides/text)
- [HTTP idempotency definition](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2.2)
