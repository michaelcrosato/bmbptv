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

## Bug fixes (P7)

- **Robotron edges are no longer safe from tank shells (S10-5)** — recommended "yes" on decision sheet 1 (it makes waves 4–5 slightly harder).
  Shells now bounce off the visible walls instead of an invisible line ~55 px inside them. Reverse: restore the old
  literals in `rShotStep` (350-robotron-1.js).
- **The screen wipe no longer sets off Wars of Geometry black-hole chain blasts (S03-6).** The code clearly meant
  wipe damage to be exempt (it tested for a 'wipe' kind that was never sent). Side effect, dev/co-op only: a wipe now
  gets through the X-room Foreman's and closed Engine's armour, which in co-op can one-shot those bosses (co-op wipes
  deal hp+1). Accepted: the wipe is a rare pickup and those rooms are practice-only.
- **Non-geometry enemies are drawn in Wars of Geometry (S02-m)**, dev spawns only. They use their normal pixel art
  without the pixel flame overlay (the neon room draws flame shots in its own style).
- **Pixel font gains '×' and '&' (S01-15):** the Long Pull pop-up reads "PULL! ×3" and the Lost & Found floor sign shows
  the ampersand. Glyph shapes are my design.
- **Ringfall's hint line follows the mission stage (S04-4)** — recommended "yes" on decision sheet 1. Wording: "FLANK THE
  HUNTERS", "PLASMA BREAKS HIS SHIELD", "HOLD THE LANDING PAD" (matching the stage notices the room already shows).
- **Not changed: dying in Ringfall (or any themed room) still costs the weapon you walked in with (S11-m).** The audit
  called this a Halo bug, but every themed room does it on purpose ("dying costs your special weapon"). Say so if you
  want themed rooms to keep your loadout on death; that would make them easier.
