---
description: Run lint, typecheck, tests and the production build, then explain any failure
argument-hint: [vitest name filter]
---

1. If `$ARGUMENTS` is given, run `npm test -- -t "$ARGUMENTS"` first.
2. Run `npm run verify`.
3. If anything fails, show the failing test names and output, read the code under test, and explain the cause before proposing a fix. Do not change a test to make it pass unless the test contradicts the Scoring Rules, and say so if it does.
