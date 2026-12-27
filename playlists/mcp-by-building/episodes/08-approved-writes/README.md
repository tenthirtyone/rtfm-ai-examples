# Add a Tool That Changes Something

Our earlier tools only read information. This episode adds a tool that writes a local Markdown note. That changes the application's state, so we will make the execution decision visible. The demonstration uses an isolated temporary directory. We'll preview the exact proposed call, then invoke it through a separate explicit approval path and inspect the resulting file.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/mcp-by-building/episodes/08-approved-writes
npm ci
```

Run these in order:

### preview

```sh
node --env-file-if-exists=.env demo.ts 08 preview
```

The preview prints the proposed tool name and arguments, then reports that the tool was not executed. No note is written. This lets a person inspect the actual action rather than approve a vague intention like update the project. The model-host example from the previous episode continues to expose only the read-only tools; adding a server capability does not automatically add it to that host's allowlist.

### approve

```sh
node --env-file-if-exists=.env demo.ts 08 approve
```

The approved run uses an explicit CLI mode to make the decision. It invokes the write tool, prints the structured result, and reads the file back. That last step verifies what was actually written instead of assuming that a success message is enough. The temporary directory keeps the demonstration self-contained and is cleaned up afterward; the recording preserves the result for review.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `server.ts`: Define a narrow write operation.
- `server.test.ts`: Test the file boundary.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
