// Keep GitHub in step with this copy (CLAUDE.md, "Saving work"): `main` is the only branch, it is sent to GitHub
// after every checkpoint, and nothing is left open. Used by checkpoint.mjs and undo.mjs. Never rewrites history.
import {spawnSync} from 'node:child_process';

// No credential or login prompts: a hook can't answer them, and a network problem must never hang a turn.
const env = {...process.env, GIT_TERMINAL_PROMPT: '0', GH_PROMPT_DISABLED: '1'};

function run(cmd, args) {
  const r = spawnSync(cmd, args, {encoding: 'utf8', env, timeout: 60_000});
  const err = `${r.stderr || ''}${r.error ? r.error.message : ''}`.trim();
  return {ok: r.status === 0, out: (r.stdout || '').trim(), err: err.split('\n').find(Boolean) || ''};
}
const git = (...args) => run('git', args);
const lines = text => text.split('\n').map(l => l.trim()).filter(Boolean);
const inMain = ref => git('merge-base', '--is-ancestor', ref, 'main').ok;

// Fast-forward to GitHub's newer main, or send ours up. Both having new commits needs Claude.
function syncMain(result) {
  if (!git('rev-parse', '--verify', '-q', 'refs/remotes/origin/main').ok) return push(result);
  const [behind, ahead] = git('rev-list', '--left-right', '--count', 'origin/main...main').out.split(/\s+/).map(Number);
  if (behind && ahead) {
    result.problems.push(`GitHub's main has ${behind} commit(s) this copy lacks, and this copy has ${ahead} not sent yet. ` +
      'Run `git pull --rebase origin main` (ours are unsent, so rebasing them is safe), fix any conflicts, make sure ' +
      'the gate passes, then finish again.');
  } else if (behind) {
    const ff = git('merge', '--ff-only', '-q', 'origin/main');
    if (ff.ok) result.pulled = behind;
    else result.problems.push(`GitHub's main has ${behind} newer commit(s), but they couldn't be brought in: ${ff.err}`);
  } else if (ahead) push(result);
}

function push(result) {
  const r = git('push', '-q', 'origin', 'main');
  if (r.ok) result.sent = true;
  else if (/rejected|fetch first|non-fast-forward/i.test(r.err)) {
    result.problems.push('GitHub got new commits while sending: run `git pull --rebase origin main`, then finish again.');
  } else result.unreachable = r.err || 'no answer';
}

// Pull requests left open on GitHub. Without the gh tool, a login, or a network, this waits for the next check.
function openPullRequests() {
  const r = run('gh', ['pr', 'list', '--state', 'open', '--limit', '50', '--json', 'number,title,author,headRefName']);
  try { return r.ok ? JSON.parse(r.out || '[]') : []; } catch { return []; }
}

// Branches other than main. One already fully in main is deleted (nothing is lost); any other is Claude's to settle.
// A branch checked out in a worktree is work in progress and is left alone.
function strayBranches(result, prHeads, onMain) {
  const inWorktree = new Set(lines(git('worktree', 'list', '--porcelain').out)
    .filter(l => l.startsWith('branch refs/heads/')).map(l => l.slice('branch refs/heads/'.length)));
  for (const name of lines(git('for-each-ref', '--format=%(refname:short)', 'refs/heads').out)) {
    if (name === 'main' || inWorktree.has(name)) continue;
    if (onMain && inMain(name) && git('branch', '-D', '-q', name).ok) { result.tidied.push(`local branch ${name}`); continue; }
    result.problems.push(`Local branch \`${name}\` has work that isn't in main: land it on main, or delete it ` +
      `(\`git branch -D ${name}\`) if it isn't wanted.`);
  }
  for (const ref of lines(git('for-each-ref', '--format=%(refname)', 'refs/remotes/origin').out)) {
    const name = ref.slice('refs/remotes/origin/'.length);
    if (name === 'main' || name === 'HEAD' || prHeads.has(name)) continue;
    if (onMain && inMain(ref) && git('push', '-q', 'origin', '--delete', name).ok) {
      result.tidied.push(`GitHub branch ${name}`);
      continue;
    }
    result.problems.push(`GitHub branch \`${name}\` has work that isn't in main: land it on main, or delete it ` +
      `(\`git push origin --delete ${name}\`) if it isn't wanted.`);
  }
}

// Returns what happened, in plain words: {sent, pulled, unreachable, tidied: [], problems: []}.
// `unreachable` means GitHub couldn't be reached (offline, or signed out); the next checkpoint tries again.
export function syncWithGitHub() {
  const result = {sent: false, pulled: 0, unreachable: '', tidied: [], problems: []};
  if (!git('remote', 'get-url', 'origin').ok) return result;
  const fetched = git('fetch', '--prune', '-q', 'origin');
  if (!fetched.ok) return {...result, unreachable: fetched.err || 'no answer'};
  const branch = git('symbolic-ref', '--short', '-q', 'HEAD').out;
  const onMain = branch === 'main';
  if (onMain) syncMain(result);
  else result.problems.push(branch
    ? `This copy is on branch \`${branch}\`: land its work on main, switch to main, and delete the branch.`
    : 'This copy is not on a branch (detached HEAD): switch back to main.');
  const prs = openPullRequests();
  for (const pr of prs) {
    result.problems.push(`Open pull request #${pr.number} "${pr.title}" by ${pr.author?.login || 'someone'} ` +
      `(branch \`${pr.headRefName}\`): review it, then merge it, redo it better on main and close it, or close it.`);
  }
  strayBranches(result, new Set(prs.map(pr => pr.headRefName)), onMain);
  return result;
}
