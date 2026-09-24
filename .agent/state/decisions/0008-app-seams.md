# 0008 Co-op, Dev Mode and the editor join the app through link files

**Decision.** `app/links.ts` declares `CoopLink`, `DevLink` and `EditorLink`. Each feature implements its link in
its own file (`coop-link.ts`, `dev-link.ts`, `editor-link.ts`), and screens act through `ui-actions.ts`. The frame
loop in `game-app.ts` only calls these seams, so parallel work never collides in one file and nothing wraps another.

**Check.** Boundaries (`tools/boundaries.mjs`); review.
