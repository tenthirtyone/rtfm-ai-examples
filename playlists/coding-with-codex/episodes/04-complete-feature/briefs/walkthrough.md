# Repository walkthrough verified against the demo files

- `cli/tracker.ts` implements `add` and `list`; `run` accepts arguments and a caller-selected JSON path.
- `cli/main.ts` reads arguments and `ISSUE_FILE`, invokes `run`, and reports errors with exit status 1.
- `cli/tracker.test.ts` starts separate Node processes in a temporary directory.
- `snapshots/` preserves teaching stages, including intentionally faulty fixtures.
- No network client or database dependency is used by the tracker.

The exported function writes the file; the CLI wrapper owns terminal output.
