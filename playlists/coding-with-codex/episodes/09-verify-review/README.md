# Ask for Review, Then Verify It

A review finding should be more than a confident sentence. The filter-stage snapshot has a deliberately retained defect: a title containing only spaces passes validation. We'll read the relevant code, reproduce that behavior through the CLI, and verify a targeted correction. This is a teaching fixture preserved for comparison, not a claim that the defect was found in an unrelated production system.

## Run the video example

Requires Node.js 24 or newer and Git. From the repository root:

```sh
cd playlists/coding-with-codex/episodes/09-verify-review
```

Run these in order:

### reproduce

```sh
node demo.ts 09 reproduce
```

The captured command first saves a normal issue, then adds a title made of spaces. The second command succeeds, and the saved file changes. This verifies the reported behavior instead of accepting the review note on trust. Keeping an existing issue in the file also sets up an important check for the fix: rejecting a bad input must not damage the records that were already there.

### diff

```sh
node demo.ts 09 diff
```

The patch trims the joined title before the existing nonempty check. That causes whitespace-only input to reach the rejection path while retaining the current structure of the handler. It's a small change, but its behavior is still worth testing from the CLI. We want a nonzero exit status, a useful error message, and no change to the saved data.

### fixed

```sh
node demo.ts 09 fixed
```

The corrected version rejects the whitespace-only title and reports that the saved data did not change. The full captured verification then runs all three integration tests successfully. We display the command comparison here and retain the complete test output with the episode. The finding, reproduction, patch, and verification all point to the same concrete behavior.

## Check the implementation

```sh
npm test
```

The complete series helper is included so this folder works independently; the commands above select the behavior demonstrated in this lesson. Tests cover the shared implementation.

The snapshots intentionally include defects for the regression demonstrations. The driver asserts expected child-command failures and removes its temporary directories. Worktree and clean-checkout lessons require this folder to remain inside the cloned Git repository. They create temporary local clones; they do not commit or publish changes.

## What to notice

- `snapshots/03-filter-review.ts`: Read the condition behind the claim.

Source provenance and runnable command arguments are recorded in `lesson.json`. Fixtures describe fictional projects and tickets.
