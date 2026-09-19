# Repository guidance

## Development

- Read `README.md`, the relevant docs, scripts, and existing code before editing.
- Check the worktree first. Preserve unrelated user changes and keep each task scoped.
- `bmbptv.html` is the game source of truth. Edit it, not the generated files in `dist/`.
- Use Node.js 24, npm, and the repo-local tools. Use `rg` for searches.
- Run the checks relevant to the change. For game or UI changes, build and verify the running page, including affected Playwright tests. `npm test` runs the full build, database, and browser suite; GitHub Actions runs it for pull requests and `main`.
- Do not print or commit secrets, local environment files, dependencies, or generated artifacts.

## Required delivery after every successful change

The user has authorized committing, pushing to GitHub, and merging completed work as the default for this repository. This applies to code, tests, documentation, and configuration. Do not stop after local edits or ask again for permission to deliver an authorized task, unless the user explicitly requests a different workflow.

1. Finish the requested work, run the relevant local checks, and review the diff. Stage only files belonging to the task; do not include unrelated changes.
2. Commit the verified changes on a task branch. Fetch `origin` and reconcile with the latest `main` without overwriting others' work.
3. Push the task branch to `origin` and create or update a pull request targeting `main`. Describe the final behavior and validation. Use a body file for multiline text passed to `gh`.
4. Monitor the pull request's checks for its latest commit. Wait for the `Game tests` workflow and any other required checks or reviews to succeed. Fix failures and push the fixes; never bypass protections, dismiss reviews, or weaken checks just to merge.
5. Merge the pull request once it is ready. Prefer a squash merge and use `--match-head-commit` with the verified commit SHA. Do not leave successful work merely committed locally, pushed on a branch, or in an unmerged pull request.
6. Verify GitHub reports the pull request as merged and the change is present on `origin/main`. When the worktree is clean, return to `main` and fast-forward it. Report the merged pull request and validation results to the user.

Merging to `main` triggers the existing Vercel production deployment; that is part of the authorized delivery workflow. Do not force-push or overwrite unrelated changes. If credentials, a failing check, a conflict, or a required external review prevents delivery, preserve the work, report the specific blocker, and do not claim it was merged.
