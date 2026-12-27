# Validate Before Moving Forward

Our routing code expects one of three categories. But an API response, a saved file, or a future integration can still hand us unexpected data. TypeScript doesn't inspect that data while the program runs. In this episode we'll make the boundary explicit, first with a valid captured classification, then with a deliberately invalid local fixture. The interesting result is what the application refuses to do.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/reliable-ai-automation/episodes/03-validate-results
```

Run these in order:

### valid

```sh
node --env-file-if-exists=.env demo.ts 03 valid
```

The actual bug classification passes the validator. We can now give the routing function a value whose required fields have been checked at runtime. Notice that validation doesn't rewrite the answer to make it acceptable. It either accepts the contract we received or stops. Keeping that distinction clear helps us avoid silently turning unknown data into a confident-looking default.

### invalid

```sh
node --env-file-if-exists=.env demo.ts 03 invalid
```

Now we supply a local fixture with an unsupported category. This isn't a claim that the API generated that response. We're injecting bad input to exercise our own boundary. The validator rejects it, and the outbox count stays at zero. The failure is visible before any downstream action, which is the behavior we wanted to demonstrate rather than merely printing a warning.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `classifier.ts`: Check the values we depend on.
- `workflow.ts`: Validate inside the processor.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
