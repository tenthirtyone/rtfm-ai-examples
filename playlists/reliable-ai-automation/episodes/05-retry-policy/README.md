# Retry the Right Failures

A request can fail even when the input is fine. But retrying every error forever is not reliability. It can waste time, repeat side effects, and hide a configuration problem. We'll make a small retry policy around classification and compare two injected failures. One represents a temporary service problem. The other represents an authentication failure that another identical request won't fix.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/reliable-ai-automation/episodes/05-retry-policy
```

Run these in order:

### transient

```sh
node --env-file-if-exists=.env demo.ts 05 transient
```

The first attempt deliberately throws a local 503 failure. The policy allows another attempt, and the second returns the captured classification. The total is two attempts, with a clear recovered result. We didn't cause a real service outage or measure its recovery time. We're testing how our application responds to a controlled condition that we can reproduce on demand.

### permanent

```sh
node --env-file-if-exists=.env demo.ts 05 permanent
```

For the second run, the injected error is 401. The helper stops after one attempt. That difference is the point: the same wrapper doesn't treat every failure as temporary. The caller prints the stopped outcome for this demonstration. A larger workflow would need to persist and surface that failure so an operator or a subsequent process can decide what to do about it.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

## Recorded API responses

Exact demo requests replay the captured API responses in `captures/api/` without credentials. These are recorded model results, not fresh calls. Changing a request may require a live API call and incur charges. For that, copy `.env.example` to `.env` and set your own key. The source retains the model identifiers used in the videos; live runs require access to those models. Never commit `.env`.

## What to notice

- `workflow.ts`: Bound the attempts.
- `workflow.test.ts`: Test recovery and exhaustion.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
