# 0015 Size limits sized for today's models

**Decision.** On 2026-11-18 the owner asked for the limits set at the start of the rebuild to be reconsidered for the
large-context models now working here. Files may hold 800 lines (data files 3,000, tests 1,200), functions 120 lines;
lines stay at 120 characters (160 in data files). A folder's load set may reach 100,000 tokens and a contract 6,000.
Kept as they were, because they help every model and every reader: import boundaries through contract files, unique
file and export names, no run-time patching, and the exact simulation.

**Instead of** dropping the limits (files grow without end and a change becomes hard to review), or merging the
641 files in one sweep (risk with no gain for players: tiny files are merged only where the work at hand gains).

**Check.** `eslint.config.js` (`max-lines`, `max-lines-per-function`), `tools/budget.mjs` (`LOAD_SET_LIMIT`,
`CONTRACT_LIMIT`), in the gate.
