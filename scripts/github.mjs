// Keep GitHub in step with this copy (AGENTS.md, "Saving work"): `main` is the only branch, it is sent to GitHub
// after every checkpoint, and nothing is left open. Used by checkpoint.mjs and undo.mjs. Never rewrites history.
import {spawnSync} from 'node:child_process';
import {existsSync, statSync} from 'node:fs';

// No credential or login prompts: a hook can't answer them, and a network problem must never hang a turn.
const env = {...process.env, GIT_TERMINAL_PROMPT: '0', GH_PROMPT_DISABLED: '1'};
// A stalled connection gives up after 20 s below 1 KB/s, however long a big upload is allowed to take.
const SLOW = ['-c', 'http.lowSpeedLimit=1000', '-c', 'http.lowSpeedTime=20'];
const SIGNED_OUT = /authentication failed|could not read (username|password)|permission denied \(publickey|invalid (username|credentials)|returned error: 40[13]/i;
// Offline, stalled, or GitHub briefly down: it goes next time.
const OFFLINE = new RegExp(['could not resolve', 'failed to connect', "couldn't connect", 'connection (timed out|refused|reset|closed)',
  'network is unreachable', 'timed out', 'no answer in time', 'ran out of time', 'could not read from remote',
  'operation too slow', 'transfer closed', 'was not closed cleanly', 'empty reply', 'gnutls', 'ssl', 'tls connection',
  'returned error: (5\\d\\d|429)'].join('|'), 'i');
const STALE_MS = 30 * 60_000;
let deadline = Infinity;

// `network` calls share the caller's deadline, so a slow GitHub can't push the Stop hook past its time limit.
function run(cmd, args, network = false) {
  const left = deadline - Date.now();
  if (network && left < 3000) return {ok: false, out: '', all: 'ran out of time', err: 'ran out of time'};
  const limit = !network ? 60_000 : cmd === 'gh' ? Math.min(30_000, left) : left;
  const r = spawnSync(cmd, network && cmd === 'git' ? [...SLOW, ...args] : args,
    {encoding: 'utf8', env, timeout: Number.isFinite(limit) ? limit : undefined});
  const all = r.error?.code === 'ETIMEDOUT' ? 'no answer in time' : `${r.stderr || ''}${r.error ? r.error.message : ''}`.trim();
  // The line that says what went wrong: git push opens with "To <url>" and ends with hints.
  const err = lines(all).find(l => !/^(To |hint:)/.test(l)) || '';
  return {ok: r.status === 0, out: (r.stdout || '').trim(), all, err};
}
const git = (...args) => run('git', args);
const net = (...args) => run('git', args, true);
const lines = text => text.split('\n').map(l => l.trim()).filter(Boolean);
const known = ref => git('rev-parse', '--verify', '-q', ref).ok;
const counts = () => git('rev-list', '--left-right', '--count', 'origin/main...main').out.split(/\s+/).map(Number);
const unsent = () => (known('refs/remotes/origin/main') ? Number(git('rev-list', '--count', 'origin/main..main').out) : 1);

// Everything `ref` would add is already in `base`: it is an ancestor, or merging it changes nothing (its work was
// squashed or rebased in). Deleting it then loses nothing.
function landed(ref, base) {
  if (git('merge-base', '--is-ancestor', ref, base).ok) return true;
  const merged = git('merge-tree', '--write-tree', base, ref);
  return merged.ok && lines(merged.out)[0] === git('rev-parse', `${base}^{tree}`).out;
}

// Why a fetch or push failed: signed out (the owner signs in again), offline (next time), or something for Claude.
function trouble(result, r, what) {
  if (SIGNED_OUT.test(r.all)) result.signedOut = r.err;
  else if (OFFLINE.test(r.all)) result.unreachable = r.err || 'no answer';
  else result.problems.push(`${what} failed (${r.err || 'no message'}): find out why and fix it, then finish again.`);
}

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

// Merge commits waiting to be sent, other than joins of two separate histories (parents with no commit in common),
// which bring another repo's history in whole, as when this repo took over the live game's (AGENTS.md, "Saving work").
// Main's first-parent line is enough: any other merge comes in through one on that line.
function branchMerges() {
  return lines(git('rev-list', '--merges', '--first-parent', 'origin/main..main').out)
    .filter(sha => git('merge-base', `${sha}^1`, `${sha}^2`).ok);
}

function push(result) {
  // History stays a straight line (AGENTS.md, "Saving work"), so `npm run undo` and rollbacks keep working.
  if (known('refs/remotes/origin/main') && branchMerges().length) {
    result.problems.push('A merge commit is waiting to be sent. Keep history a straight line: redo it with ' +
      '`git rebase origin/main` (the commits are unsent, so that is safe), then finish again.');
    return;
  }
  const r = net('push', '-q', 'origin', 'main');
  if (r.ok) result.sent = true;
  else if (/\[(remote )?rejected\]|fetch first|non-fast-forward/i.test(r.all)) {
    result.problems.push(`GitHub refused the push (${r.err}). If GitHub has new commits, run ` +
      '`git pull --rebase origin main`, then finish again.');
  } else trouble(result, r, 'Sending main to GitHub');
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

// Linked worktrees (not this copy): [{path, branch}].
function worktrees() {
  const found = [];
  for (const line of git('worktree', 'list', '--porcelain').out.split('\n')) {
    if (line.startsWith('worktree ')) found.push({path: line.slice('worktree '.length), branch: ''});
    else if (line.startsWith('branch refs/heads/')) found.at(-1).branch = line.slice('branch refs/heads/'.length);
  }
  return found.slice(1);
}

// When anything last happened in a worktree: its last commit, its index, or a file it has changed.
function lastActivity(path) {
  const times = [Number(run('git', ['-C', path, 'log', '-1', '--format=%ct']).out) * 1000 || 0];
  const index = run('git', ['-C', path, 'rev-parse', '--path-format=absolute', '--git-path', 'index']).out;
  if (index && existsSync(index)) times.push(statSync(index).mtimeMs);
  for (const line of run('git', ['-C', path, 'status', '--porcelain', '-z', '--untracked-files=all']).out.split('\0').filter(Boolean)) {
    const file = `${path}/${line.slice(3)}`;
    if (existsSync(file)) times.push(statSync(file).mtimeMs);
  }
  return Math.max(...times);
}

// A worktree (an agent's, or a task's) is never removed here: an agent may still be using it. Once nothing has
// changed in it for 30 minutes it goes back to Claude, who knows whether its agent is done.
function idleWorktree(result, tree) {
  if (Date.now() - lastActivity(tree.path) <= STALE_MS) return;
  const done = landed(`refs/heads/${tree.branch}`, 'refs/heads/main') && !run('git', ['-C', tree.path, 'status', '--porcelain']).out;
  result.problems.push(`Worktree \`${tree.path}\` (branch \`${tree.branch}\`) has had no changes for 30 minutes. Unless ` +
    'an agent is still using it, ' + (done
    ? `its work is already in main: remove it (\`git worktree remove ${tree.path}\`, then \`git branch -D ${tree.branch}\`).`
    : 'land its work on main (commit it there first, then `git merge --squash ' + tree.branch + '`), or drop it ' +
      `(\`git worktree remove --force ${tree.path}\`, then \`git branch -D ${tree.branch}\`).`));
}

// Local branches other than main. One whose work is already in main is deleted (nothing is lost); any other is
// Claude's to settle.
function localBranches(result, current) {
  git('worktree', 'prune'); // forget worktrees whose folders are gone, so their branches are checked like any other
  const trees = worktrees();
  for (const name of lines(git('for-each-ref', '--format=%(refname:lstrip=2)', 'refs/heads').out)) {
    if (name === 'main' || name === current) continue;
    const tree = trees.find(t => t.branch === name);
    if (tree) idleWorktree(result, tree);
    else if (!landed(`refs/heads/${name}`, 'refs/heads/main')) {
      result.problems.push(`Local branch \`${name}\` has work that isn't in main: land it on main ` +
        `(\`git merge --squash ${name}\`), or delete it (\`git branch -D ${name}\`) if it isn't wanted.`);
    } else if (git('branch', '-D', '-q', name).ok) result.tidied.push(`local branch ${name}`);
  }
}

// GitHub branches other than main, judged by what GitHub's own main holds. A pull request's branch is left to its PR.
function remoteBranches(result, prHeads) {
  for (const ref of lines(git('for-each-ref', '--format=%(refname)', 'refs/remotes/origin').out)) {
    const name = ref.slice('refs/remotes/origin/'.length);
    if (name === 'main' || name === 'HEAD' || prHeads.has(name)) continue;
    if (!landed(ref, 'refs/remotes/origin/main')) {
      result.problems.push(`GitHub branch \`${name}\` has work that isn't in main: land it on main, or delete it ` +
        `(\`gh api -X DELETE repos/{owner}/{repo}/git/refs/heads/${name}\`) if it isn't wanted.`);
      continue;
    }
    // A lease on the tip we checked: if someone pushed to the branch since, GitHub refuses and nothing is lost.
    const lease = `--force-with-lease=refs/heads/${name}:${git('rev-parse', ref).out}`;
    const gone = net('push', '-q', lease, 'origin', '--delete', `refs/heads/${name}`);
    if (gone.ok) result.tidied.push(`GitHub branch ${name}`);
    else if (!OFFLINE.test(gone.all)) result.problems.push(`GitHub branch \`${name}\` is already in main but couldn't be deleted (${gone.err}).`);
  }
}

// Returns what happened: {sent, pulled, unreachable, signedOut, unchecked, tidied: [], problems: []}. `unreachable`:
// GitHub couldn't be reached with something waiting (it goes next time). `signedOut`: GitHub refused the sign-in.
// `unchecked`: pull requests couldn't be listed.
export function syncWithGitHub(options = {}) {
  deadline = options.deadline ?? Infinity;
  const result = {sent: false, pulled: 0, unreachable: '', signedOut: '', unchecked: '', tidied: [], problems: []};
  const branch = git('symbolic-ref', '--short', '-q', 'HEAD').out;
  if (branch !== 'main') result.problems.push(branch
    ? `This copy is on branch \`${branch}\`: land its work on main, switch to main, and delete the branch.`
    : 'This copy is not on a branch (detached HEAD): bring any commits made there onto main, then switch to main.');
  localBranches(result, branch);
  if (!git('remote', 'get-url', 'origin').ok) return result;
  const fetched = net('fetch', '--prune', '-q', 'origin');
  if (!fetched.ok) {
    const quiet = OFFLINE.test(fetched.all) && !unsent(); // offline with nothing waiting: nothing to report
    if (!quiet) trouble(result, fetched, 'Checking GitHub');
    return result;
  }
  if (branch === 'main') syncMain(result);
  const prs = openPullRequests(result);
  if (!prs) return result; // without the list, a pull request's branch could look like a stray: check next time
  for (const pr of prs) {
    result.problems.push(`Open pull request #${pr.number} "${pr.title}" by ${pr.author?.login || 'someone'} ` +
      `(branch \`${pr.headRefName}\`): review it, then take it into main or close it (AGENTS.md, "Saving work").`);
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
