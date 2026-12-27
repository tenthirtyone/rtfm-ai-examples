# Why More Context Isn’t Always Better

In the first playlist, we learned how to send context with a question. Now we are going to be more deliberate about what goes into that request. We have a small project handbook, and a very specific question about staging deployment. Before adding a retriever or a database, let's establish what happens when we send exactly what we need, and what happens when we send everything.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/context-engineering/episodes/01-context-volume
```

Run these in order:

### focused

```sh
node --env-file-if-exists=.env demo.ts 01 focused
```

Here is the first actual run. We send one section, and the helper prints the amount of context before showing the answer. The response includes the setup step and the deployment command. It also identifies the section and quotes the supporting text. Those details give us something to inspect. We can compare what the model said against what our application actually supplied.

### broad

```sh
node --env-file-if-exists=.env demo.ts 01 broad
```

For the second run, the question stays the same. The change is that we include all nine sections, including account recovery, office information, and other material that this question doesn't need. In this captured comparison, the answer is the same. That's important: we didn't manufacture a failure to make the lesson work. The model found the relevant facts in both requests, but the larger request supplied much more material.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `docs/deployment.md`: The answer is already in one section.
- `demo.ts`: Context selection is application code.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
