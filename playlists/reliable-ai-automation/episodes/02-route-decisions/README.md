# Separate Decisions from Actions

We now have structured classifications. The next temptation is to ask the model to handle the whole ticket. Instead, let's make the next step visible: map a category to a destination. The model can interpret varied language, while a short application rule defines the routes available in this workflow. We can inspect those responsibilities separately and see exactly where a decision becomes operational behavior.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/reliable-ai-automation/episodes/02-route-decisions
```

Run these in order:

### bug

```sh
node --env-file-if-exists=.env demo.ts 02 bug
```

The first run prints both sides of the boundary: the model category is bug, and the application route is engineering. The final line says there were zero external actions. That's intentional and literal. This command hasn't assigned an issue, sent a message, or contacted a help desk. It has shown the destination that the application would use for a later action.

### billing

```sh
node --env-file-if-exists=.env demo.ts 02 billing
```

With the invoice example, billing maps to accounts. The comparison is small enough to follow without reading the entire API envelope again. What changes is the selected route; what remains stable is the rule that selects it. If the business reorganized its teams, we could update the mapping without asking the model to learn a new set of internal department names.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `workflow.ts`: A small, explicit routing rule.
- `demo.ts`: Display the boundary.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
