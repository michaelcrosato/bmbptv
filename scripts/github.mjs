// Keep GitHub in step with this copy (CLAUDE.md, "Saving work"): `main` is the only branch, it is sent to GitHub
// after every checkpoint, and nothing is left open. Used by checkpoint.mjs and undo.mjs. Never rewrites history.
import {spawnSync} from 'node:child_process';

// No credential or login prompts: a hook can't answer them, and a network problem must never hang a turn.
const env = {...process.env, GIT_TERMINAL_PROMPT: '0', GH_PROMPT_DISABLED: '1'};
let deadline = Infinity;

// `network` calls share the caller's deadline, so a slow GitHub can't push the Stop hook past its time limit.
function run(cmd, args, network = false) {
  const left = deadline - Date.now();
  if (network && left < 3000) return {ok: false, out: '', all: 'ran out of time', err: 'ran out of time'};
  const r = spawnSync(cmd, args, {encoding: 'utf8', env, timeout: network ? Math.min(30_000, left) : 60_000});
  const all = `${r.stderr || ''}${r.error ? r.error.message : ''}`.trim();
  // The line that says what went wrong: git push opens with "To <url>" and ends with hints.
  const err = lines(all).find(l => !/^(To |hint:)/.test(l)) || '';
  return {ok: r.status === 0, out: (r.stdout || '').trim(), all, err};
}
const git = (...args) => run('git', args);
const net = (...args) => run('git', args, true);
const lines = text => text.split('\n').map(l => l.trim()).filter(Boolean);
const known = ref => git('rev-parse', '--verify', '-q', ref).ok;
const within = (ref, base) => git('merge-base', '--is-ancestor', ref, base).ok;
const counts = () => git('rev-list', '--left-right', '--count', 'origin/main...main').out.split(/\s+/).map(Number);
const unsent = () => (known('refs/remotes/origin/main') ? Number(git('rev-list', '--count', 'origin/main..main').out) : 1);

// Fast-forward to GitHub's newer main, or send ours up. Both having new commits needs Claude.
function syncMain(result) {
  if (!known('refs/remotes/origin/main')) return push(result);
  const [behind, ahead] = counts();
  if (behind && ahead) {
    result.problems.push(`GitHub's main has ${behind} commit(s) this copy lacks, and this copy has ${ahead} not sent yet. ` +
      'Run `git pull --rebase origin main` (ours are unsent, so rebasing them is safe), fix any conflicts, then finish ' +
      'again; the checks run before anything is sent.');
  } else if (behind) {
    const ff = git('merge', '--ff-only', '-q', 'origin/main');
    if (ff.ok) result.pulled = behind;
    else result.problems.push(`GitHub's main has ${behind} newer commit(s), but they couldn't be brought in: ${ff.err}`);
  } else if (ahead) push(result);
}

function push(result) {
  // History stays a straight line (CLAUDE.md), so `npm run undo` and rollbacks keep working.
  if (known('refs/remotes/origin/main') && Number(git('rev-list', '--merges', '--count', 'origin/main..main').out)) {
    result.problems.push('A merge commit is waiting to be sent. Keep history a straight line: redo it with ' +
      '`git rebase origin/main` (the commits are unsent, so that is safe), then finish again.');
    return;
  }
  const r = net('push', '-q', 'origin', 'main');
  if (r.ok) result.sent = true;
  else if (/\[(remote )?rejected\]|fetch first|non-fast-forward/i.test(r.all)) {
    result.problems.push(`GitHub refused the push (${r.err}). If GitHub has new commits, run ` +
      '`git pull --rebase origin main`, then finish again.');
  } else result.unreachable = r.err || 'no answer';
}

// Open pull requests, or null with a note when gh is missing, signed out or offline.
function openPullRequests(result) {
  const r = run('gh', ['pr', 'list', '--state', 'open', '--limit', '50', '--json', 'number,title,author,headRefName'], true);
  try {
    const list = r.ok && JSON.parse(r.out || '[]');
    if (Array.isArray(list)) return list.filter(pr => pr && pr.number);
  } catch { /* noted below */ }
  result.unchecked = /ENOENT/.test(r.all) ? "the gh tool isn't installed" : r.err || 'gh gave no answer';
  return null;
}

// Local branches other than main. One already in main is deleted (nothing is lost); any other is Claude's to settle.
// A branch checked out in a worktree (this one included) is left alone: it is work in progress.
function localBranches(result) {
  git('worktree', 'prune'); // forget worktrees whose folders are gone, so their branches are checked like any other
  const inWorktree = new Set(lines(git('worktree', 'list', '--porcelain').out)
    .filter(l => l.startsWith('branch refs/heads/')).map(l => l.slice('branch refs/heads/'.length)));
  for (const name of lines(git('for-each-ref', '--format=%(refname:lstrip=2)', 'refs/heads').out)) {
    if (name === 'main' || inWorktree.has(name)) continue;
    if (within(`refs/heads/${name}`, 'refs/heads/main')) {
      if (git('branch', '-D', '-q', name).ok) result.tidied.push(`local branch ${name}`);
      continue;
    }
    result.problems.push(`Local branch \`${name}\` has work that isn't in main: land it on main, or delete it ` +
      `(\`git branch -D ${name}\`) if it isn't wanted.`);
  }
}

// GitHub branches other than main, judged by what GitHub's own main holds. A pull request's branch is left to its PR.
function remoteBranches(result, prHeads) {
  for (const ref of lines(git('for-each-ref', '--format=%(refname)', 'refs/remotes/origin').out)) {
    const name = ref.slice('refs/remotes/origin/'.length);
    if (name === 'main' || name === 'HEAD' || prHeads.has(name)) continue;
    if (!within(ref, 'refs/remotes/origin/main')) {
      result.problems.push(`GitHub branch \`${name}\` has work that isn't in main: land it on main, or delete it ` +
        `(\`git push origin --delete ${name}\`) if it isn't wanted.`);
      continue;
    }
    // A lease on the tip we checked: if someone pushed to the branch since, GitHub refuses and nothing is lost.
    const lease = `--force-with-lease=refs/heads/${name}:${git('rev-parse', ref).out}`;
    const gone = net('push', '-q', lease, 'origin', '--delete', `refs/heads/${name}`);
    if (gone.ok) result.tidied.push(`GitHub branch ${name}`);
    else result.problems.push(`GitHub branch \`${name}\` is already in main but couldn't be deleted (${gone.err}).`);
  }
}

// Returns what happened: {sent, pulled, unreachable, unchecked, tidied: [], problems: []}. `unreachable` means GitHub
// couldn't be reached with something waiting to be sent (next time); `unchecked` means pull requests weren't listed.
export function syncWithGitHub(options = {}) {
  deadline = options.deadline ?? Infinity;
  const result = {sent: false, pulled: 0, unreachable: '', unchecked: '', tidied: [], problems: []};
  const branch = git('symbolic-ref', '--short', '-q', 'HEAD').out;
  if (branch !== 'main') result.problems.push(branch
    ? `This copy is on branch \`${branch}\`: land its work on main, switch to main, and delete the branch.`
    : 'This copy is not on a branch (detached HEAD): bring any commits made there onto main, then switch to main.');
  localBranches(result);
  if (!git('remote', 'get-url', 'origin').ok) return result;
  const fetched = net('fetch', '--prune', '-q', 'origin');
  if (!fetched.ok) {
    if (unsent()) result.unreachable = fetched.err || 'no answer'; // nothing waiting: nothing to report
    return result;
  }
  if (branch === 'main') syncMain(result);
  const prs = openPullRequests(result);
  if (!prs) return result; // without the list, a pull request's branch could look like a stray: check next time
  for (const pr of prs) {
    result.problems.push(`Open pull request #${pr.number} "${pr.title}" by ${pr.author?.login || 'someone'} ` +
      `(branch \`${pr.headRefName}\`): review it, then take it into main or close it (CLAUDE.md, "Saving work").`);
  }
  remoteBranches(result, new Set(prs.map(pr => pr.headRefName)));
  return result;
}

// Before an undo: bring in GitHub's newer main, so the undo reverses the real latest checkpoint.
// Returns false when this copy and GitHub have both changed. Offline, or off main, there is nothing to do here.
export function catchUpWithGitHub() {
  deadline = Date.now() + 60_000;
  const onMain = git('symbolic-ref', '--short', '-q', 'HEAD').out === 'main';
  if (!onMain || !git('remote', 'get-url', 'origin').ok || !net('fetch', '-q', 'origin').ok) return true;
  if (!known('refs/remotes/origin/main')) return true;
  const [behind, ahead] = counts();
  if (behind && ahead) return false;
  return !behind || git('merge', '--ff-only', '-q', 'origin/main').ok;
}
