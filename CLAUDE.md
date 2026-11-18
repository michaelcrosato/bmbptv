@AGENTS.md

# Claude Code here

`AGENTS.md` above is the rulebook for every agent. What follows is Claude Code's alone.

- **The Stop hook saves your work.** When a turn ends with changes, `scripts/checkpoint.mjs --hook` runs the gate
  (and the browser tests when ui, input, audio, net, render or app changed). Green: everything is committed to
  `main` and pushed, with the first sentence of your closing message as the commit subject, so open that message
  with a plain one-line summary of the change. Red: fix the cause and finish again. After each turn it also deletes
  branches whose work is in `main`, brings in newer commits from GitHub, checks commits made by hand, and sends any
  other loose end back to you (another branch, a worktree idle for 30 minutes, an open pull request, a half-finished
  rebase or merge, a merge commit, GitHub and this copy both having new commits): settle it, then finish again.
  Offline, it sends everything next time. Long runs: `CHECKPOINT_SECONDS=600 npm run checkpoint -- "<summary>"`.
- **Pushing by hand is blocked**, as are `git reset --hard`, `gh pr create` and `gh pr merge`
  (`.claude/settings.json` lists what runs without asking).
- **Cloud sessions.** A session started on a `claude/…` branch switches to `main` first (`git switch main`) and
  works there: the owner keeps one branch, and the hook saves `main`.
- **Subagents and worktrees.** A subagent's worktree branch lands on `main` as one squashed commit (AGENTS.md,
  *Saving work*); give each agent its own ports (`BMBP_TEST_PORT`, `HUB_CHECK_PORT`) and remove its worktree and
  branch once its work is in.
