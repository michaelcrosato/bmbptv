# Decisions log

Product and process calls made while the owner was away (refactor run starting 2026-09-22). One entry per decision:
what was decided, the recommended/default answer it follows, and how to reverse it. Review at leisure; each is a normal
checkpoint, so any of them can be undone with `npm run rollback -- <sha>` or by asking for the opposite.

## Process

- **2026-09-22 — Skipped the overhead-only safety process from the plan** (owner's instruction). Not installed:
  PreToolUse/PostToolUse guard hooks, protected-file lists, permission-rule changes in `.claude/settings.json`,
  the per-checkpoint LLM judge, the unattended driver, and cross-model (GPT-6 Astra) review. Kept everything that
  protects the game: golden replays, determinism checks, override checks and the test suite.
- **2026-09-22 — Test server port is 47317** (override with `BMBP_TEST_PORT`). `npm run dev` still uses 3000 for the owner.
- **2026-09-22 — "roll back" after a failed turn now only throws away the failed attempt** instead of also dropping
  the last good checkpoint. `npm run discard` does the same explicitly.
