# Package a Reusable Prompt

The server now offers tools and a readable resource. The third capability in our example is a prompt template. It packages messages for a particular task, with arguments supplied when the user invokes it. We'll create a project-summary template, ask for a version aimed at new maintainers, and inspect what it returns. Obtaining a template is not the same as asking a model to answer it.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/mcp-by-building/episodes/06-prompt-templates
npm ci
```

Run these in order:

### list

```sh
node --env-file-if-exists=.env demo.ts 06 list
```

The client lists the available prompts and prints the project-summary entry. A host might present this as a menu or another explicit user action. Our CLI keeps the interaction simple and visible. We can see which reusable task is available before choosing its arguments. This is separate from the model choosing a tool during an ongoing conversation.

### get

```sh
node --env-file-if-exists=.env demo.ts 06 get
```

Here we request the template for new maintainers. The resulting user message tells the eventual model to read the guide, look up the active environment, and retrieve its command. Notice the model-request count: zero. We have constructed a request, not completed its task. That distinction helps explain why a prompt can mention capabilities without invoking them on its own.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `server.ts`: Register the summary template.
- `demo.ts`: Arguments become part of the template.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
