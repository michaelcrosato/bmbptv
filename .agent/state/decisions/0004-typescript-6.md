# 0004 TypeScript 6.0

**Decision.** TypeScript 6.0.3: typescript-eslint 8 supports TypeScript below 6.1, so 7.x waits for it.
`erasableSyntaxOnly` and `.ts` import extensions let Node run simulation code directly (replays, tools).

**Check.** `package.json` pins the versions; the gate's `types` stage.
