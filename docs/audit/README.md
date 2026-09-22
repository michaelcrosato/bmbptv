# Audit evidence (2026-09-22)

Condensed output of the 36-agent audit behind `BMBPTV_REFACTOR_PLAN-CCO55.md`. Line numbers refer to `game.js` at commit `528f4be`. After the P2 format and split, look symbols up by function name (`npm run where <fn>`), not by line.

- `override-chains.txt` lists the 44 runtime-reassigned functions (58 layers). For each one it gives the effective behavior, the hazards if load order changes, and how to fold it. This is the P4 worklist.
- `slice-findings.txt` covers each of the 14 slices. Findings are high and medium severity after skeptic verification. It also records strengths to keep and the proposed modules.
- `cross-cutting-and-research.txt` covers state ownership and mode dispatch, the UI/CSS layer, the runtime and determinism probe, and repo tooling. It also holds the sourced research on frontier coding agents and practice for agent-maintained repos.
- `bug-candidates.txt` lists the correctness risks. The reviewed ledger is in §9 of the plan.
