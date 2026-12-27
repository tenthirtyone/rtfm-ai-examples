# Target parser fixture

`parseTargets` parses comma-separated build targets, trims surrounding whitespace,
and ignores empty entries while preserving order. Node.js 24 runs the tests:

```sh
node --test targets.test.ts
```

The initial implementation deliberately violates the whitespace requirement.
