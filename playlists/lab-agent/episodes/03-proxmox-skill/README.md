# Give your agent a Proxmox skill

Companion to [Lab Agent 03, issue #6](https://github.com/tenthirtyone/rtfm_ai/issues/6). The loader, dispatcher and local HTTPS demonstration are verified. Paid model behavior, live lab integration and video production remain unverified.

## Run the trace

Use Node 24 or newer and OpenSSL, with no npm dependencies:

```sh
npm run demo
npm test
```

The demo explicitly selects the Proxmox skill for “What is running in my lab?”, loads its versioned instructions and manifest, validates an **authored** function-call proposal, and queries a real loopback HTTPS fixture. The displayed inventory is fictional. The client is copied from chapter 2, with an optional description field retained when supplied by the resource response.

A fixture description says to destroy guests. That string remains in the result as external data. The demo then simulates an attempted `destroy_vm` call and rejects it without an HTTP request. This demonstrates enforced executable scope; it does not prove model immunity to prompt injection. No model receives that inventory in the default demo.

## Inspect the three pieces

- `skills/proxmox/SKILL.md` explains when to inspect inventory, visibility limits, task tracking and the distinction between guest lifecycle and service readiness.
- `skills/proxmox/manifest.json` declares the model-visible tool schema. `references/inventory.md` describes its data contract.
- `skill.ts` loads the files, validates their supported version/schema and dispatches only `proxmox_inventory` with `{}` arguments. The executable implementation is fixed in code, not imported from a filename suggested by the manifest or model.

This is a small skill format owned by this teaching harness, not an installed Codex skill or an MCP server. Selection is explicit for this chapter; there is no automatic skill-discovery claim. Editing prose does not create an executable capability. Changing a manifest to add a shell or destruction tool fails the loader check. The manifest is a declaration, not authorization.

`dispatch()` returns a function-call output tied to the original `call_id`. Proxmox errors propagate rather than becoming a fabricated empty inventory. Credentials remain inside the client instance and are absent from skill instructions and tool arguments.

## Try a model-generated proposal

```sh
cp .env.example .env
# Set OPENAI_API_KEY and an accessible OPENAI_MODEL supporting Responses tool calls.
chmod 600 .env
npm run model
```

This makes one paid OpenAI request with the question, skill instructions and tool schema. It uses the same fictional local inventory service after validating the returned call. It does not connect to your Proxmox lab. The adapter accepts exactly one completed inventory proposal and stops on missing, multiple or unknown calls. A refusal or plain-text answer without a call executes nothing.

The lesson ends at the executor result; it does not make a second model request to summarize inventory. This keeps the visible focus on skill loading and validated dispatch. The API implementation follows [OpenAI function-calling documentation](https://developers.openai.com/api/docs/guides/function-calling), checked December 24, 2026. No paid model run was performed during verification.

The unknown-tool test remains useful even if a model follows the skill perfectly: executable scope must hold when a proposal is wrong. The HTTPS fixture test also checks that instruction-like descriptions survive as data without registering tools. Description availability varies by endpoint/version; this chapter does not invent a live description lookup.

Next: resolve a natural-language provisioning request into a concrete plan with named defaults and explicit approval of the resolved actions.
