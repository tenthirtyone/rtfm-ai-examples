# Handle an unavailable local service

Companion to [video issue #69](https://github.com/tenthirtyone/rtfm_ai/issues/69). Video production is pending.

Run with Node 24 or newer; no npm dependencies or credentials are needed:

```sh
npm run demo
npm test
```

The replay contains actual CLI executions against a separately owned Ollama 0.40.17 process. With the service running, the command returned `ready` and exit code 0. After stopping that process, the identical command returned no stdout, a clear unavailable-service message on stderr, and exit code 1. The recorded port was temporary; it is not a service to reconnect to.

## Try your own service

Install Ollama and make `qwen3:8b` available first. With your service running:

```sh
node prompt.ts "Reply with the single word ready."
OLLAMA_URL=http://127.0.0.1:11434 node prompt.ts "Explain a local model in one sentence."
```

This small demo requests CPU inference, a 512-token context and at most 32 generated tokens. Longer answers can hit the limit; the CLI rejects those incomplete answers. It buffers the answer until completion, so an interrupted or truncated response cannot appear as a successful partial answer. There is no automatic cloud fallback or retry.

Connection failures, request timeouts (120 seconds), missing model responses, other HTTP failures, malformed bodies and incomplete or empty results produce nonzero exits. A connection error means the endpoint could not be reached; it does not independently diagnose why. Check the service and configured address before retrying.

## Reproduce the service lifecycle

On Linux with Ollama installed and an existing readable model store:

```sh
npm run capture
# Override the existing model store location if needed:
OLLAMA_SOURCE_MODELS=/path/to/existing/models npm run capture
npm run demo
```

`capture.ts` defaults to `/usr/share/ollama/.ollama/models`. It copies the model manifest into a temporary store and links individual existing blobs, then starts its own `ollama serve` process group on a temporary loopback port. It disables pruning and cloud features for that process, requests CPU inference, and stops only its own process group. It does not download a model, modify the source model files, or stop/restart the shared service. The capture overwrites `recordings/lifecycle.json` only after both CLI assertions pass. The isolated store is removed on completion. A forced external kill can prevent cleanup.

The tests use synthetic HTTP responses to verify error contracts; the replay is a real service lifecycle capture. This is an availability lesson, not a latency or model-quality benchmark.

Runtime flags were checked against `ollama serve --help` on 0.40.17. API reference: [Generate a response](https://docs.ollama.com/api/generate).
