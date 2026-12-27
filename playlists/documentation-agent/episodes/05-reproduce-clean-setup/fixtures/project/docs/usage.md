# Listing issues

Run the examples from the project root.

## Open issues

Use `--state open`. This prints all issues, including closed ones.

<!-- example: open -->
```sh
node tools/list.ts --state open
```

Expected output:
```json
[{"id":"1","status":"open"}]
```

## Closed issues

Use `--status closed` to print only closed issues.

<!-- example: closed -->
```sh
node tools/list.ts --status closed
```

Expected output:
```json
[{"id":"2","status":"closed"}]
```

## Implementation

See [parseState](../src/state.ts#parseState), [setup](setup-old.md),
and the [service status page](https://status.example/).
