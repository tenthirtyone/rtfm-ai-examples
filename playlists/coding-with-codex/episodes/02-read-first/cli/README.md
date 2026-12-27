# Local terminal issue tracker

Requires Node 24+. No third-party dependencies or install step.

```sh
node --test tracker.test.ts
ISSUE_FILE=/tmp/my-demo-issues.json node main.ts add "Write the narration"
ISSUE_FILE=/tmp/my-demo-issues.json node main.ts list
ISSUE_FILE=/tmp/my-demo-issues.json node main.ts list open
```

`add` appends an open issue with a UUID; `list [open|closed]` filters without changing saved data. The default file is `data/issues.json` relative to the working directory. This small single-user example does not coordinate concurrent writers or implement closing issues. Closed records in the filter demonstration are an explicit fixture.
