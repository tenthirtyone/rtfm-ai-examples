# Choose What Fits in the Request

Our retriever now gives us an ordered list, but we still need to decide how much of it enters the request. This episode adds a small packing step. We'll use an explicit character budget so every number is easy to inspect. Characters are not model tokens. This is a demonstration of selection behavior, not a precise calculation of the API's context window or price.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/context-engineering/episodes/07-context-budget
```

Run these in order:

### wide

```sh
node --env-file-if-exists=.env demo.ts 07 wide
```

With the larger allowance, the output shows how much space was used, which sections were selected, and how many were skipped. Notice that the result isn't just a top-k count. Passages have different lengths, and their metadata consumes space too. A limit on the number of passages would not necessarily give us a predictable input size.

### tight

```sh
node --env-file-if-exists=.env demo.ts 07 tight
```

Now we reduce the allowance and inspect the exact context that would be sent. The output makes the tradeoff visible. We can see the source identity, revision, and full passage, rather than only a total count. That lets us check whether the information needed for the question survived the selection. A request that fits its budget can still be missing the fact the user needs.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `pipeline.ts`: Count what we actually send.
- `pipeline.test.ts`: Test the boundary condition.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
