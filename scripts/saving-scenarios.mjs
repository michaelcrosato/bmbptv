#!/usr/bin/env node
// `npm run test:saving`: scenario tests for the saving tools (checkpoint, github, undo, rollback) in throwaway repos
// with a local stand-in for GitHub and stub checks. A few minutes; run it after changing any of those scripts.
// It never changes directory: every git call names its repo, so nothing can land in this project by accident.
// It ends by checking this project is exactly as it was.
import {execFileSync, spawnSync} from 'node:child_process';
import {cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, chmodSync, utimesSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const REAL = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const BASE = mkdtempSync(join(tmpdir(), 'saving-scenarios-'));
const BIN = join(BASE, 'bin');
mkdirSync(BIN);
writeFileSync(join(BASE, 'gitconfig'), '[user]\n\tname = t\n\temail = t@t\n[init]\n\tdefaultBranch = main\n[advice]\n\tdetachedHead = false\n');
writeFileSync(join(BIN, 'gh'), '#!/bin/sh\nif [ -n "$GH_EXIT" ]; then echo "gh: not signed in" >&2; exit "$GH_EXIT"; fi\necho "${GH_JSON:-[]}"\n');
chmodSync(join(BIN, 'gh'), 0o755);
const ENV = {...process.env, GIT_CONFIG_GLOBAL: join(BASE, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1', PATH: `${BIN}:${process.env.PATH}`};
const realState = () => [git(REAL, 'rev-parse', 'HEAD'), git(REAL, 'status', '--porcelain'), git(REAL, 'branch', '-a'),
  git(REAL, 'remote', 'get-url', 'origin')].join('\n');
function git(cwd, ...args) { return execFileSync('git', args, {cwd, env: ENV, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']}).trim(); }
const tryGit = (cwd, ...args) => spawnSync('git', args, {cwd, env: ENV, encoding: 'utf8'});
const BEFORE = realState();

let n = 0;
const results = [];
// A fresh repo with the scripts, stub tools, a bare origin with main pushed.
function repo(name) {
  const dir = join(BASE, `${String(++n).padStart(2, '0')}-${name}`);
  const work = join(dir, 'work'), origin = join(dir, 'origin.git');
  mkdirSync(join(work, 'scripts'), {recursive: true});
  git(dir, 'init', '-q', '--bare', origin);
  git(dir, 'init', '-q', work);
  for (const f of ['checkpoint.mjs', 'github.mjs', 'undo.mjs', 'rollback.mjs']) cpSync(join(REAL, 'scripts', f), join(work, 'scripts', f));
  cpSync(join(REAL, '.gitignore'), join(work, '.gitignore'));
  mkdirSync(join(work, 'tools'));
  writeFileSync(join(work, 'tools/gate.mjs'), `import {appendFileSync, writeFileSync} from 'node:fs';
appendFileSync(${JSON.stringify(join(dir, 'gate.log'))}, 'gate\\n');
if (process.env.WRITE_DURING_GATE) writeFileSync('late.txt', String(Math.random()));
console.log('3 passed'); process.exit(Number(process.env.GATE_EXIT || 0));\n`);
  writeFileSync(join(work, 'tools/readme-facts.mjs'), '');
  mkdirSync(join(work, 'node_modules/@playwright/test'), {recursive: true});
  mkdirSync(join(work, 'node_modules/typescript'));
  writeFileSync(join(work, 'node_modules/@playwright/test/cli.js'), 'process.exit(0)');
  writeFileSync(join(work, 'a.txt'), 'a\n');
  git(work, 'add', '-A'); git(work, 'commit', '-qm', 'init');
  git(work, 'remote', 'add', 'origin', origin); git(work, 'push', '-q', '-u', 'origin', 'main');
  return {dir, work, origin, gates: () => (existsSync(join(dir, 'gate.log')) ? readFileSync(join(dir, 'gate.log'), 'utf8').split('\n').filter(Boolean).length : 0)};
}
// Another clone that pushes to origin, standing in for GitHub activity.
function other(r) {
  const o = join(r.dir, 'other');
  if (!existsSync(o)) git(r.dir, 'clone', '-q', r.origin, o);
  else git(o, 'pull', '-q', '--ff-only');
  return o;
}
function hook(r, opts = {}) {
  const started = Date.now();
  const res = spawnSync(process.execPath, [join(r.work, 'scripts/checkpoint.mjs'), '--hook'], {
    cwd: r.dir, env: {...ENV, ...opts.env}, encoding: 'utf8', timeout: 120_000,
    input: JSON.stringify({last_assistant_message: opts.msg ?? 'Added a thing.', stop_hook_active: !!opts.active})});
  return {code: res.status, out: res.stdout, err: res.stderr, secs: (Date.now() - started) / 1000};
}
function script(r, file, args = [], env = {}) {
  const res = spawnSync(process.execPath, [join(r.work, 'scripts', file), ...args], {cwd: r.dir, env: {...ENV, ...env}, encoding: 'utf8', timeout: 120_000});
  return {code: res.status, out: res.stdout, err: res.stderr};
}
const head = (cwd, ref = 'HEAD') => git(cwd, 'rev-parse', ref);
const originMain = r => git(r.origin, 'rev-parse', 'main');
const subject = r => git(r.work, 'log', '-1', '--format=%s');
function check(name, fn) {
  try { const why = fn(); results.push({name, ok: !why, why: why || ''}); }
  catch (e) { results.push({name, ok: false, why: `threw: ${e.message.split('\n').slice(0, 3).join(' | ')}`}); }
}
const expect = (cond, what) => (cond ? '' : what);
const all = (...whys) => whys.filter(Boolean).join('; ');
const show = h => `code=${h.code} out=${JSON.stringify(h.out.slice(0, 300))} err=${JSON.stringify(h.err.slice(0, 400))}`;

check('clean and in sync: silent, exit 0', () => {
  const r = repo('clean'); const h = hook(r);
  return all(expect(h.code === 0 && !h.out && !h.err, show(h)), expect(r.gates() === 0, 'gate ran'));
});
check('dirty, green: commit exactly once, pushed, notice', () => {
  const r = repo('dirty'); writeFileSync(join(r.work, 'b.txt'), 'b'); const h = hook(r, {msg: 'Added the b file.\nMore text.'});
  return all(expect(h.code === 0, show(h)), expect(subject(r) === 'Added the b file.', `subject ${subject(r)}`),
    expect(originMain(r) === head(r.work), 'not pushed'), expect(/Checkpoint saved \(\w+\): Added the b file\. Sent to GitHub\./.test(h.out), show(h)),
    expect(git(r.work, 'status', '--porcelain') === '', 'tree not clean'));
});
check('subject from a numbered list, and a trailing colon', () => {
  const r = repo('listsubj'); writeFileSync(join(r.work, 'b.txt'), 'b'); hook(r, {msg: '1. Fixed the wheel.\n2. Fixed the timer.'});
  const s1 = subject(r); writeFileSync(join(r.work, 'c.txt'), 'c'); const h = hook(r, {msg: '- Fixed three bugs:\n- one'});
  return all(expect(s1 === 'Fixed the wheel.', `got ${s1}`), expect(subject(r) === 'Fixed three bugs:', `got ${subject(r)}`),
    expect(!/bugs:\./.test(h.out), show(h)));
});
check('hand commit waiting (clean tree): checked, then sent', () => {
  const r = repo('handcommit'); writeFileSync(join(r.work, 'b.txt'), 'b'); git(r.work, 'add', '-A'); git(r.work, 'commit', '-qm', 'hand');
  const h = hook(r);
  const h2 = hook(r);
  return all(expect(h.code === 0 && originMain(r) === head(r.work), show(h)), expect(r.gates() === 1, `gates ${r.gates()}`),
    expect(h2.code === 0 && r.gates() === 1, 'second run re-gated or failed'));
});
check('hand commit waiting, checks red: not sent, exit 2', () => {
  const r = repo('handred'); writeFileSync(join(r.work, 'b.txt'), 'b'); git(r.work, 'add', '-A'); git(r.work, 'commit', '-qm', 'hand');
  const before = originMain(r); const h = hook(r, {env: {GATE_EXIT: '1'}});
  return all(expect(h.code === 2 && /waiting for GitHub, so they were not sent/.test(h.err), show(h)), expect(originMain(r) === before, 'pushed anyway'));
});
check('green checkpoint offline, then online: not re-gated before sending', () => {
  const r = repo('greenoffline'); git(r.work, 'remote', 'set-url', 'origin', 'https://127.0.0.1:1/x.git');
  writeFileSync(join(r.work, 'b.txt'), 'b'); const h1 = hook(r);
  git(r.work, 'remote', 'set-url', 'origin', r.origin); const h2 = hook(r);
  return all(expect(h1.code === 0 && /couldn't be reached/.test(h1.out), show(h1)), expect(h2.code === 0 && originMain(r) === head(r.work), show(h2)),
    expect(r.gates() === 1, `gates ${r.gates()}`));
});
check('behind only: fast-forwarded', () => {
  const r = repo('behind'); const o = other(r); writeFileSync(join(o, 'x.txt'), 'x'); git(o, 'add', '-A'); git(o, 'commit', '-qm', 'x'); git(o, 'push', '-q');
  const h = hook(r);
  return all(expect(h.code === 0 && /Brought in 1 newer/.test(h.out), show(h)), expect(head(r.work) === originMain(r) && existsSync(join(r.work, 'x.txt')), 'not ff'));
});
check('diverged: exit 2, nothing forced', () => {
  const r = repo('diverged'); const o = other(r); writeFileSync(join(o, 'x.txt'), 'x'); git(o, 'add', '-A'); git(o, 'commit', '-qm', 'x'); git(o, 'push', '-q');
  const before = originMain(r); writeFileSync(join(r.work, 'b.txt'), 'b'); const h = hook(r);
  return all(expect(h.code === 2 && /git pull --rebase origin main/.test(h.err), show(h)), expect(originMain(r) === before, 'origin changed'),
    expect(/Checkpoint saved/.test(h.err), 'saved news missing from the message'));
});
check('push refused by the server: sent back, not called offline', () => {
  const r = repo('refused'); writeFileSync(join(r.origin, 'hooks/pre-receive'), '#!/bin/sh\necho "protected branch" >&2\nexit 1\n');
  chmodSync(join(r.origin, 'hooks/pre-receive'), 0o755); writeFileSync(join(r.work, 'b.txt'), 'b'); const h = hook(r);
  return expect(h.code === 2 && /GitHub refused the push/.test(h.err) && !/couldn't be reached/.test(h.err), show(h));
});
check('offline, dirty: saved locally, notice, fast', () => {
  const r = repo('offline'); git(r.work, 'remote', 'set-url', 'origin', 'https://127.0.0.1:1/x.git');
  writeFileSync(join(r.work, 'b.txt'), 'b'); const h = hook(r);
  return all(expect(h.code === 0 && /couldn't be reached/.test(h.out) && /Checkpoint saved/.test(h.out), show(h)), expect(h.secs < 20, `took ${h.secs}s`));
});
check('offline, nothing waiting: silent', () => {
  const r = repo('offlinequiet'); git(r.work, 'remote', 'set-url', 'origin', 'https://127.0.0.1:1/x.git'); const h = hook(r);
  return expect(h.code === 0 && !h.out && !h.err, show(h));
});
check('offline with a stray local branch: still sent back', () => {
  const r = repo('offlinestray'); git(r.work, 'switch', '-q', '-c', 'stray'); writeFileSync(join(r.work, 's.txt'), 's'); git(r.work, 'add', '-A');
  git(r.work, 'commit', '-qm', 's'); git(r.work, 'switch', '-q', 'main'); git(r.work, 'remote', 'set-url', 'origin', 'https://127.0.0.1:1/x.git');
  const h = hook(r);
  return expect(h.code === 2 && /Local branch `stray`/.test(h.err), show(h));
});
check('gate red: blocked 3 times in a turn, then a warning; nothing saved', () => {
  const r = repo('red'); writeFileSync(join(r.work, 'b.txt'), 'b'); const env = {GATE_EXIT: '1'};
  const hs = [hook(r, {env}), hook(r, {env, active: true}), hook(r, {env, active: true}), hook(r, {env, active: true})];
  const fresh = hook(r, {env});
  return all(expect(hs.slice(0, 3).every(h => h.code === 2), hs.map(h => h.code).join(',')),
    expect(hs[3].code === 0 && /still fail after 3/.test(hs[3].out), show(hs[3])), expect(fresh.code === 0 && /still fail after 3/.test(fresh.out), show(fresh)),
    expect(git(r.work, 'rev-list', '--count', 'HEAD') === '1', 'committed'), expect(git(r.work, 'diff', '--cached', '--name-only') === '', 'real index touched'));
});
check('loose end that stays while Claude keeps making green edits: capped at 3', () => {
  const r = repo('loop'); git(r.work, 'switch', '-q', '-c', 'stray'); writeFileSync(join(r.work, 's.txt'), 's'); git(r.work, 'add', '-A');
  git(r.work, 'commit', '-qm', 's'); git(r.work, 'switch', '-q', 'main');
  const codes = [];
  for (let i = 0; i < 5; i++) { writeFileSync(join(r.work, `e${i}.txt`), 'e'); codes.push(hook(r, {active: i > 0}).code); }
  return expect(codes.join(',') === '2,2,2,0,0', `codes ${codes.join(',')}`);
});
check('no origin at all: commits, exit 0', () => {
  const r = repo('noorigin'); git(r.work, 'remote', 'remove', 'origin'); writeFileSync(join(r.work, 'b.txt'), 'b'); const h = hook(r);
  return expect(h.code === 0 && subject(r) === 'Added a thing.', show(h));
});
check('empty origin: first push creates main', () => {
  const r = repo('emptyorigin'); rmSync(r.origin, {recursive: true}); git(r.dir, 'init', '-q', '--bare', r.origin);
  git(r.work, 'update-ref', '-d', 'refs/remotes/origin/main'); writeFileSync(join(r.work, 'b.txt'), 'b'); const h = hook(r);
  return expect(h.code === 0 && originMain(r) === head(r.work), show(h));
});
check('local branches: merged deleted, unmerged reported, worktree skipped, prunable pruned', () => {
  const r = repo('localbr'); git(r.work, 'branch', 'done'); git(r.work, 'branch', 'feat/x');
  git(r.work, 'worktree', 'add', '-q', '-b', 'busy', join(r.dir, 'wt-busy'));
  git(r.work, 'worktree', 'add', '-q', '-b', 'gone', join(r.dir, 'wt-gone')); writeFileSync(join(r.dir, 'wt-gone/g.txt'), 'g');
  git(join(r.dir, 'wt-gone'), 'add', '-A'); git(join(r.dir, 'wt-gone'), 'commit', '-qm', 'g'); rmSync(join(r.dir, 'wt-gone'), {recursive: true});
  const h = hook(r); const branches = git(r.work, 'branch', '--format=%(refname:short)').split('\n');
  return all(expect(h.code === 2, show(h)), expect(!branches.includes('done') && !branches.includes('feat/x'), `left ${branches}`),
    expect(branches.includes('busy') && !/`busy`/.test(h.err), 'worktree branch touched or reported'),
    expect(/Local branch `gone`/.test(h.err) && branches.includes('gone'), 'prunable worktree branch not reported/kept'));
});
check('branch and tag with the same name, merged: branch deleted, tag kept', () => {
  const r = repo('tagbr'); git(r.work, 'tag', 'v1'); git(r.work, 'branch', 'v1'); const h = hook(r);
  return all(expect(h.code === 0 && /local branch v1/.test(h.out), show(h)), expect(git(r.work, 'tag') === 'v1', 'tag lost'));
});
check('GitHub branches: merged deleted, unmerged reported', () => {
  const r = repo('remotebr'); git(r.work, 'push', '-q', 'origin', 'main:old'); const o = other(r);
  git(o, 'switch', '-q', '-c', 'wip'); writeFileSync(join(o, 'w.txt'), 'w'); git(o, 'add', '-A'); git(o, 'commit', '-qm', 'w'); git(o, 'push', '-q', 'origin', 'wip');
  const h = hook(r); const heads = git(r.origin, 'branch', '--format=%(refname:short)').split('\n');
  return all(expect(h.code === 2 && /GitHub branch `wip` has work/.test(h.err) && /GitHub branch old/.test(h.err), show(h)),
    expect(!heads.includes('old') && heads.includes('wip'), `origin ${heads}`));
});
check('GitHub branch in local main only (unsent): not deleted from GitHub', () => {
  const r = repo('remotelocal'); const o = other(r);
  git(o, 'switch', '-q', '-c', 'fix'); writeFileSync(join(o, 'f.txt'), 'f'); git(o, 'add', '-A'); git(o, 'commit', '-qm', 'f'); git(o, 'push', '-q', 'origin', 'fix');
  git(r.work, 'fetch', '-q'); git(r.work, 'merge', '-q', '--ff-only', 'origin/fix');
  writeFileSync(join(r.origin, 'hooks/pre-receive'), '#!/bin/sh\nwhile read o n ref; do [ "$ref" = refs/heads/main ] && exit 1; done\nexit 0\n');
  chmodSync(join(r.origin, 'hooks/pre-receive'), 0o755);
  hook(r); const heads = git(r.origin, 'branch', '--format=%(refname:short)').split('\n');
  return expect(heads.includes('fix'), `origin ${heads}`);
});
check('open PR: listed once, its branch not listed or deleted', () => {
  const r = repo('pr'); git(r.work, 'push', '-q', 'origin', 'main:feature');
  const h = hook(r, {env: {GH_JSON: '[{"number":7,"title":"Fix","author":{"login":"bot"},"headRefName":"feature"}]'}});
  return all(expect(h.code === 2 && /#7 "Fix" by bot/.test(h.err) && !/GitHub branch `feature`/.test(h.err), show(h)),
    expect(git(r.origin, 'branch', '--format=%(refname:short)').includes('feature'), 'PR branch deleted'));
});
check('gh missing or signed out: notice, exit 0, no GitHub branch deleted', () => {
  const r = repo('ghfail'); git(r.work, 'push', '-q', 'origin', 'main:old'); const h = hook(r, {env: {GH_EXIT: '1'}});
  const h2 = hook(r, {env: {GH_JSON: 'null'}});
  return all(expect(h.code === 0 && /couldn't be checked \(gh: not signed in\)/.test(h.out), show(h)),
    expect(git(r.origin, 'branch', '--format=%(refname:short)').includes('old'), 'deleted without the PR list'),
    expect(h2.code === 0 && /couldn't be checked/.test(h2.out), show(h2)));
});
check('on another branch: sent back, nothing pushed', () => {
  const r = repo('offmain'); git(r.work, 'switch', '-q', '-c', 'side'); writeFileSync(join(r.work, 'b.txt'), 'b');
  const before = originMain(r); const h = hook(r);
  return all(expect(h.code === 2 && /on branch `side`/.test(h.err), show(h)), expect(originMain(r) === before, 'pushed'));
});
check('detached HEAD with changes: nothing committed', () => {
  const r = repo('detached'); git(r.work, 'switch', '-q', '--detach'); writeFileSync(join(r.work, 'b.txt'), 'b'); const before = head(r.work);
  const h = hook(r);
  return all(expect(h.code === 2 && /not on a branch/.test(h.err), show(h)), expect(head(r.work) === before, 'committed'));
});
check('rebase stopped on a conflict: nothing committed', () => {
  const r = repo('rebase'); const o = other(r); writeFileSync(join(o, 'a.txt'), 'theirs\n'); git(o, 'commit', '-qam', 't'); git(o, 'push', '-q');
  writeFileSync(join(r.work, 'a.txt'), 'ours\n'); git(r.work, 'commit', '-qam', 'o'); tryGit(r.work, 'pull', '-q', '--rebase', 'origin', 'main');
  const before = head(r.work); const h = hook(r);
  return all(expect(h.code === 2 && /rebase is unfinished/.test(h.err), show(h)), expect(head(r.work) === before, 'committed mid-rebase'));
});
check('merge commit waiting: not sent', () => {
  const r = repo('mergecommit'); git(r.work, 'switch', '-q', '-c', 't'); writeFileSync(join(r.work, 't.txt'), 't'); git(r.work, 'add', '-A');
  git(r.work, 'commit', '-qm', 't'); git(r.work, 'switch', '-q', 'main'); writeFileSync(join(r.work, 'm.txt'), 'm'); git(r.work, 'add', '-A');
  git(r.work, 'commit', '-qm', 'm'); git(r.work, 'merge', '-q', '--no-edit', 't'); const before = originMain(r); const h = hook(r);
  return all(expect(h.code === 2 && /merge commit is waiting/.test(h.err), show(h)), expect(originMain(r) === before, 'pushed'));
});
check('a join of a separate history (with merges of its own) is sent; a merge after it is not', () => {
  const r = repo('join'); const o = join(r.dir, 'separate');
  git(r.dir, 'init', '-q', o); writeFileSync(join(o, 'n.txt'), 'n'); git(o, 'add', '-A'); git(o, 'commit', '-qm', 'n');
  git(o, 'switch', '-q', '-c', 's'); writeFileSync(join(o, 's.txt'), 's'); git(o, 'add', '-A'); git(o, 'commit', '-qm', 's');
  git(o, 'switch', '-q', 'main'); writeFileSync(join(o, 'm.txt'), 'm'); git(o, 'add', '-A'); git(o, 'commit', '-qm', 'm');
  git(o, 'merge', '-q', '--no-edit', 's'); git(r.work, 'fetch', '-q', o, 'main');
  const joined = git(r.work, 'commit-tree', 'HEAD^{tree}', '-p', 'origin/main', '-p', 'FETCH_HEAD', '-m', 'join');
  git(r.work, 'merge', '-q', '--ff-only', joined); const h = hook(r);
  git(r.work, 'switch', '-q', '-c', 't'); writeFileSync(join(r.work, 't.txt'), 't'); git(r.work, 'add', '-A'); git(r.work, 'commit', '-qm', 't');
  git(r.work, 'switch', '-q', 'main'); writeFileSync(join(r.work, 'u.txt'), 'u'); git(r.work, 'add', '-A'); git(r.work, 'commit', '-qm', 'u');
  git(r.work, 'merge', '-q', '--no-edit', 't'); const h2 = hook(r);
  return all(expect(h.code === 0 && originMain(r) === joined, show(h)),
    expect(h2.code === 2 && /merge commit is waiting/.test(h2.err) && originMain(r) === joined, show(h2)));
});
check('files changing during the checks: nothing committed', () => {
  const r = repo('racy'); writeFileSync(join(r.work, 'b.txt'), 'b'); const h = hook(r, {env: {WRITE_DURING_GATE: '1'}});
  return all(expect(h.code === 2 && /changed while the checks ran/.test(h.err), show(h)), expect(git(r.work, 'rev-list', '--count', 'HEAD') === '1', 'committed'));
});
check('in a linked worktree under .claude/worktrees: no crash; main tree ignores it', () => {
  const r = repo('linked'); git(r.work, 'add', '-A'); const wt = join(r.work, '.claude/worktrees/task');
  git(r.work, 'worktree', 'add', '-q', '-b', 'task', wt); mkdirSync(join(wt, 'node_modules/@playwright/test'), {recursive: true});
  mkdirSync(join(wt, 'node_modules/typescript')); writeFileSync(join(wt, 'node_modules/@playwright/test/cli.js'), '');
  writeFileSync(join(wt, 'w.txt'), 'w');
  const res = spawnSync(process.execPath, [join(wt, 'scripts/checkpoint.mjs'), '--hook'], {cwd: r.dir, env: ENV, encoding: 'utf8', input: '{}'});
  const main = hook(r);
  return all(expect(res.status === 2 && /on branch `task`/.test(res.stderr), `code=${res.status} ${res.stderr.slice(0, 300)}`),
    expect(main.code === 0 && git(r.work, 'status', '--porcelain') === '', show(main)));
});
check('by hand: message, plain text, pushed; nothing to do; loose end exits 1', () => {
  const r = repo('manual'); writeFileSync(join(r.work, 'b.txt'), 'b'); const m = script(r, 'checkpoint.mjs', ['Save', 'b']);
  const m2 = script(r, 'checkpoint.mjs'); git(r.work, 'switch', '-q', '-c', 'x'); writeFileSync(join(r.work, 'x.txt'), 'x'); git(r.work, 'add', '-A');
  git(r.work, 'commit', '-qm', 'x'); git(r.work, 'switch', '-q', 'main'); const m3 = script(r, 'checkpoint.mjs');
  return all(expect(m.code === 0 && /^Checkpoint saved .*: Save b\. Sent to GitHub\./.test(m.out) && originMain(r) === head(r.work), `${m.code} ${m.out}${m.err}`),
    expect(m2.code === 0 && /Nothing to save/.test(m2.out), m2.out), expect(m3.code === 1 && /Some loose ends/.test(m3.out), `${m3.code} ${m3.out}`));
});
check('undo: reverts and sends; twice; with changes it stashes', () => {
  const r = repo('undo'); writeFileSync(join(r.work, 'b.txt'), 'b'); hook(r); const u = script(r, 'undo.mjs');
  const afterUndo = existsSync(join(r.work, 'b.txt')); const u2 = script(r, 'undo.mjs');
  writeFileSync(join(r.work, 'c.txt'), 'c'); const u3 = script(r, 'undo.mjs');
  return all(expect(u.code === 0 && /Sent the latest commits to GitHub/.test(u.out) && !afterUndo, u.out + u.err), expect(u2.code === 0 && existsSync(join(r.work, 'b.txt')), u2.out),
    expect(originMain(r) === head(r.work), 'undo not sent'), expect(/set aside/.test(u3.out) && git(r.work, 'stash', 'list') !== '', u3.out));
});
check('undo of a merge commit, and when GitHub is ahead', () => {
  const r = repo('undomerge'); const o = other(r); git(o, 'switch', '-q', '-c', 's'); writeFileSync(join(o, 's.txt'), 's'); git(o, 'add', '-A');
  git(o, 'commit', '-qm', 's'); git(o, 'switch', '-q', 'main'); writeFileSync(join(o, 'm.txt'), 'm'); git(o, 'add', '-A'); git(o, 'commit', '-qm', 'm');
  git(o, 'merge', '-q', '--no-edit', 's'); git(o, 'push', '-q', 'origin', 'main');
  const u = script(r, 'undo.mjs');
  return all(expect(u.code === 0 && /Undid: Merge branch 's'/.test(u.out), u.out + u.err), expect(!existsSync(join(r.work, 's.txt')) && existsSync(join(r.work, 'm.txt')), 'wrong files'),
    expect(originMain(r) === head(r.work), 'not sent'));
});
check('undo when both sides changed: nothing undone', () => {
  const r = repo('undodiv'); const o = other(r); writeFileSync(join(o, 'x.txt'), 'x'); git(o, 'add', '-A'); git(o, 'commit', '-qm', 'x'); git(o, 'push', '-q');
  writeFileSync(join(r.work, 'b.txt'), 'b'); git(r.work, 'add', '-A'); git(r.work, 'commit', '-qm', 'b'); const before = head(r.work);
  const u = script(r, 'undo.mjs');
  return expect(/Nothing was undone/.test(u.out) && head(r.work) === before, u.out + u.err);
});
check('rollback recipe: restore to an old commit, hook saves one commit', () => {
  const r = repo('rollback'); const start = head(r.work);
  writeFileSync(join(r.work, 'b.txt'), 'b'); hook(r); writeFileSync(join(r.work, 'a.txt'), 'changed\n'); hook(r);
  const rb = script(r, 'rollback.mjs', [start]); const h = hook(r, {msg: 'Nothing.'});
  return all(expect(rb.code === 0 && /Roll back to/.test(subject(r)) && h.code === 0, `${rb.out}${rb.err} ${show(h)}`),
    expect(git(r.work, 'rev-parse', 'HEAD^{tree}') === git(r.work, 'rev-parse', `${start}^{tree}`), 'tree differs'),
    expect(originMain(r) === head(r.work), 'not sent'));
});


// Found by review.
{
check('rollback to before a tools change: tools stay current, GitHub still updated', () => {
  const r = repo('rollbacktools'); const real = readFileSync(join(r.work, 'scripts/checkpoint.mjs'), 'utf8');
  writeFileSync(join(r.work, 'scripts/checkpoint.mjs'), "import {execSync} from 'node:child_process';\nprocess.chdir(new URL('..', import.meta.url).pathname);\nexecSync('git add -A && git commit -qm old || true');\n");
  git(r.work, 'commit', '-qam', 'older tools: commit only'); git(r.work, 'push', '-q', 'origin', 'main'); const old = head(r.work);
  writeFileSync(join(r.work, 'scripts/checkpoint.mjs'), real); git(r.work, 'commit', '-qam', 'tools that push'); git(r.work, 'push', '-q', 'origin', 'main');
  writeFileSync(join(r.work, 'b.txt'), 'b'); hook(r);
  script(r, 'rollback.mjs', [old]); writeFileSync(join(r.work, 'c.txt'), 'c'); const h = hook(r, {msg: 'Added c.'});
  return all(expect(readFileSync(join(r.work, 'scripts/checkpoint.mjs'), 'utf8') === real, 'rollback replaced the saving tools'),
    expect(!existsSync(join(r.work, 'b.txt')), 'game files not rolled back'),
    expect(originMain(r) === head(r.work), `later work never reached GitHub: ${show(h)}`));
});
check('pull request of two commits taken in: one undo takes all of it out', () => {
  const r = repo('amundo'); const base = head(r.work); const o = other(r);
  git(o, 'switch', '-q', '-c', 'pr'); writeFileSync(join(o, 'p1.txt'), '1'); git(o, 'add', '-A'); git(o, 'commit', '-qm', 'half');
  writeFileSync(join(o, 'p2.txt'), '2'); git(o, 'add', '-A'); git(o, 'commit', '-qm', 'rest');
  git(o, 'push', '-q', 'origin', 'pr:refs/pull/7/head');
  git(r.work, 'fetch', '-q', 'origin', 'pull/7/head'); git(r.work, 'merge', '--squash', '-q', 'FETCH_HEAD'); // the AGENTS.md recipe
  const h = hook(r); const u = script(r, 'undo.mjs');
  return all(expect(h.code === 0 && originMain(r) !== base, show(h)),
    expect(git(r.work, 'rev-parse', 'HEAD^{tree}') === git(r.work, 'rev-parse', `${base}^{tree}`), `undo left part of the PR, unchecked, on GitHub: ${u.out}`));
});
check('attempt count starts over after a clean pass (a /goal keeps stop_hook_active true)', () => {
  const r = repo('triesreset'); const red = {GATE_EXIT: '1'};
  writeFileSync(join(r.work, 'b.txt'), 'b'); const h1 = hook(r, {env: red}); const h2 = hook(r, {active: true});
  writeFileSync(join(r.work, 'c.txt'), 'c');
  const hs = [hook(r, {env: red, active: true}), hook(r, {env: red, active: true}), hook(r, {env: red, active: true})];
  return all(expect(h1.code === 2 && h2.code === 0, `${show(h1)} ${show(h2)}`),
    expect(hs.map(h => h.code).join(',') === '2,2,2' && /Attempt 1 of 3/.test(hs[0].err), `codes ${hs.map(h => h.code).join(',')} ${show(hs[0])}`));
});
check('worktree whose work already landed on main: flagged once idle, never removed by the hook', () => {
  const r = repo('landedwt'); const wt = join(r.work, '.claude/worktrees/task');
  git(r.work, 'worktree', 'add', '-q', '-b', 'task', wt); writeFileSync(join(wt, 't.txt'), 't'); git(wt, 'add', '-A');
  execFileSync('git', ['commit', '-qm', 't'], {cwd: wt, env: {...ENV, GIT_COMMITTER_DATE: '2000-01-01T00:00:00'}});
  git(r.work, 'merge', '-q', '--ff-only', 'task'); const busy = hook(r);
  const old = new Date(Date.now() - 2 * 3600_000);
  utimesSync(git(wt, 'rev-parse', '--path-format=absolute', '--git-path', 'index'), old, old); utimesSync(join(wt, 't.txt'), old, old);
  const h = hook(r);
  return all(expect(busy.code === 0 && existsSync(wt), `touched while fresh: ${show(busy)}`),
    expect(h.code === 2 && /`task`/.test(h.err) && /already in main: remove it/.test(h.err) && existsSync(wt), show(h)));
});
check('test tools missing: sent back to Claude, not left to the owner', () => {
  const r = repo('notools'); rmSync(join(r.work, 'node_modules'), {recursive: true, force: true});
  writeFileSync(join(r.work, 'b.txt'), 'b'); const h = hook(r);
  return expect(h.code === 2 && /npm install/.test(h.err), show(h));
});
check('checks that never finish: stopped and sent back before the hook time limit', () => {
  const r = repo('slowchecks');
  writeFileSync(join(r.work, 'tools/gate.mjs'), 'setTimeout(() => process.exit(0), 100_000);\n');
  const h = hook(r, {env: {CHECKPOINT_SECONDS: '20'}});
  return all(expect(h.secs < 60, `took ${h.secs}s`), expect(h.code === 2 && /didn't finish|too long/.test(h.err), show(h)),
    expect(git(r.work, 'rev-list', '--count', 'HEAD') === '1', 'committed unchecked'));
});
check('a push that needs more than 30 s still reaches GitHub', () => {
  const r = repo('slowpush');
  writeFileSync(join(r.origin, 'hooks/pre-receive'), '#!/bin/sh\nsleep 35\nexit 0\n');
  chmodSync(join(r.origin, 'hooks/pre-receive'), 0o755);
  writeFileSync(join(r.work, 'b.txt'), 'b'); const h = hook(r);
  return expect(h.code === 0 && /Sent to GitHub/.test(h.out) && !/ETIMEDOUT|couldn't be reached/.test(h.out), show(h));
});
check('hand commits still red after 3 tries: notice is true, undo does not send them', () => {
  const r = repo('handredundo'); const before = originMain(r);
  for (const f of ['b', 'c']) { writeFileSync(join(r.work, `${f}.txt`), f); git(r.work, 'add', '-A'); git(r.work, 'commit', '-qm', f); }
  const env = {GATE_EXIT: '1'};
  const hs = [hook(r, {env}), hook(r, {env, active: true}), hook(r, {env, active: true}), hook(r, {env, active: true})];
  const u = script(r, 'undo.mjs', [], env);
  return all(expect(hs[3].code === 0 && !/unsaved|set it aside/.test(hs[3].out), show(hs[3])),
    expect(originMain(r) === before, `undo sent unchecked commits: ${u.out}`));
});
check('hand commit waiting with a staged-then-undone edit: still checked before sending', () => {
  const r = repo('mmhand'); writeFileSync(join(r.work, 'b.txt'), 'b'); git(r.work, 'add', '-A'); git(r.work, 'commit', '-qm', 'hand');
  writeFileSync(join(r.work, 'a.txt'), 'x\n'); git(r.work, 'add', 'a.txt'); writeFileSync(join(r.work, 'a.txt'), 'a\n');
  const before = originMain(r); const h = hook(r, {env: {GATE_EXIT: '1'}});
  return expect(h.code === 2 && originMain(r) === before, show(h));
});
check('nothing changed and GitHub hangs: the turn is not held up', () => {
  const r = repo('idlehang'); git(r.work, 'remote', 'set-url', 'origin', 'ssh://git.invalid/x.git');
  const h = hook(r, {env: {GIT_SSH_COMMAND: 'exec sleep 60 #', GIT_SSH_VARIANT: 'simple'}});
  return expect(h.code === 0 && !h.out && h.secs < 12, `${show(h)} secs=${h.secs}`);
});
check('a task worktree left with work in it is mentioned, not kept silently', () => {
  const r = repo('staletree'); const wt = join(r.work, '.claude/worktrees/old-task');
  git(r.work, 'worktree', 'add', '-q', '-b', 'old-task', wt); writeFileSync(join(wt, 'w.txt'), 'w');
  git(wt, 'add', '-A'); const fresh = hook(r);
  execFileSync('git', ['commit', '-qm', 'w'], {cwd: wt, env: {...ENV, GIT_COMMITTER_DATE: '2000-01-01T00:00:00'}});
  const old = new Date(Date.now() - 2 * 3600_000);
  utimesSync(git(wt, 'rev-parse', '--path-format=absolute', '--git-path', 'index'), old, old); utimesSync(join(wt, 'w.txt'), old, old);
  const h = hook(r);
  return all(expect(fresh.code === 0 && !/old-task/.test(fresh.out + fresh.err), `in-progress worktree reported: ${show(fresh)}`),
    expect(h.code === 2 && /old-task/.test(h.err), show(h)));
});
check('a refusal Claude cannot fix: not blocked 3 more times on every later turn', () => {
  const r = repo('stuckrefusal');
  writeFileSync(join(r.origin, 'hooks/pre-receive'), '#!/bin/sh\necho "GH006: Protected branch update failed" >&2\nexit 1\n');
  chmodSync(join(r.origin, 'hooks/pre-receive'), 0o755); writeFileSync(join(r.work, 'b.txt'), 'b');
  const turn1 = [hook(r), hook(r, {active: true}), hook(r, {active: true}), hook(r, {active: true})].map(h => h.code);
  const turn2 = hook(r);
  return expect(turn1.join(',') === '2,2,2,0' && turn2.code === 0 && /refused/.test(turn2.out), `turn1 ${turn1} turn2 ${show(turn2)}`);
});
check('undo with unsent unchecked commits: nothing unchecked sent', () => {
  const r = repo('undounsent');
  for (const f of ['b', 'c']) { writeFileSync(join(r.work, `${f}.txt`), f); git(r.work, 'add', '-A'); git(r.work, 'commit', '-qm', f); }
  const before = originMain(r); const u = script(r, 'undo.mjs', [], {GATE_EXIT: '1'});
  return expect(originMain(r) === before, `sent unchecked: ${u.out}${u.err}`);
});
check('hand commit in a browser area plus another edit: browser tests still run', () => {
  const r = repo('hande2e'); writeFileSync(join(r.work, 'node_modules/@playwright/test/cli.js'), 'process.exit(1)');
  mkdirSync(join(r.work, 'src/ui'), {recursive: true}); writeFileSync(join(r.work, 'src/ui/x.ts'), 'x'); git(r.work, 'add', '-A'); git(r.work, 'commit', '-qm', 'pr');
  writeFileSync(join(r.work, 'notes.md'), 'n'); const before = originMain(r); const h = hook(r);
  return all(expect(h.code === 2, show(h)), expect(originMain(r) === before, 'sent without browser tests'));
});
check('hand commit plus edits that cancel out: still checked before sending', () => {
  const r = repo('handzero'); writeFileSync(join(r.work, 'b.txt'), 'b'); git(r.work, 'add', '-A'); git(r.work, 'commit', '-qm', 'hand');
  writeFileSync(join(r.work, 'a.txt'), 'x\n'); git(r.work, 'add', 'a.txt'); writeFileSync(join(r.work, 'a.txt'), 'a\n');
  const before = originMain(r); const h = hook(r, {env: {GATE_EXIT: '1'}});
  return all(expect(h.code === 2 && r.gates() === 1, show(h)), expect(originMain(r) === before, 'unchecked hand commit sent'));
});
check('settings: no pre-approved way to send unchecked work to GitHub', () => {
  // reads the real settings file, read-only
  const p = JSON.parse(readFileSync(join(REAL, '.claude/settings.json'), 'utf8')).permissions;
  return all(expect(p.deny.some(d => d.startsWith('Bash(gh pr merge')), 'gh pr merge not denied'),
    expect(!p.allow.includes('Bash(git push origin main)'), 'manual push of main pre-approved'));
});
check('names with spaces, and files moved out of a browser area: browser tests run', () => {
  const r = repo('quoted'); writeFileSync(join(r.work, 'node_modules/@playwright/test/cli.js'), 'process.exit(1)');
  mkdirSync(join(r.work, 'src/ui'), {recursive: true}); writeFileSync(join(r.work, 'src/ui/new menu.ts'), 'x');
  const before = originMain(r); const h = hook(r);
  const r2 = repo('moved'); writeFileSync(join(r2.work, 'node_modules/@playwright/test/cli.js'), 'process.exit(1)');
  mkdirSync(join(r2.work, 'src/ui'), {recursive: true}); mkdirSync(join(r2.work, 'src/core'), {recursive: true});
  writeFileSync(join(r2.work, 'src/ui/menu.ts'), 'export const m = 1;\n'); git(r2.work, 'add', '-A'); git(r2.work, 'commit', '-qm', 'm'); git(r2.work, 'push', '-q');
  git(r2.work, 'mv', 'src/ui/menu.ts', 'src/core/menu.ts'); const before2 = originMain(r2); const h2 = hook(r2);
  return all(expect(h.code === 2 && originMain(r) === before, show(h)), expect(h2.code === 2 && originMain(r2) === before2, show(h2)));
});
check('first push to an empty GitHub repo: hand commits checked first', () => {
  const r = repo('emptyhand'); rmSync(r.origin, {recursive: true}); git(r.dir, 'init', '-q', '--bare', r.origin);
  git(r.work, 'update-ref', '-d', 'refs/remotes/origin/main');
  writeFileSync(join(r.work, 'b.txt'), 'b'); git(r.work, 'add', '-A'); git(r.work, 'commit', '-qm', 'hand');
  const h = hook(r, {env: {GATE_EXIT: '1'}});
  return all(expect(h.code === 2, show(h)), expect(tryGit(r.origin, 'rev-parse', '--verify', '-q', 'refs/heads/main').status !== 0, 'unchecked commits sent'));
});
check('a git copy inside the folder is not saved as a link', () => {
  const r = repo('gitlink'); git(r.work, 'worktree', 'add', '-q', '-b', 'inner', join(r.work, 'inner')); const h = hook(r);
  return expect(!/^160000 /m.test(git(r.origin, 'ls-tree', 'main')), `gitlink sent to GitHub; ${show(h)}`);
});
check('rollback recipe keeps unsaved work and the save scripts', () => {
  const r = repo('rollbackkeep'); const start = head(r.work);
  writeFileSync(join(r.work, 'scripts/github.mjs'), readFileSync(join(r.work, 'scripts/github.mjs'), 'utf8') + '// newer\n'); hook(r);
  writeFileSync(join(r.work, 'a.txt'), 'unsaved\n');
  script(r, 'rollback.mjs', [start]);
  const kept = readFileSync(join(r.work, 'a.txt'), 'utf8') === 'unsaved\n' || git(r.work, 'stash', 'list') !== '';
  return all(expect(kept, 'unsaved edit destroyed with no copy'),
    expect(readFileSync(join(r.work, 'scripts/github.mjs'), 'utf8').includes('// newer'), 'save scripts rolled back with the game'));
});
check('signed out of GitHub: not reported as offline', () => {
  const r = repo('signedout');
  writeFileSync(join(r.dir, 'git-remote-authfail'), "#!/bin/sh\necho \"fatal: Authentication failed for 'https://github.com/o/r.git/'\" >&2\nexit 128\n");
  chmodSync(join(r.dir, 'git-remote-authfail'), 0o755); git(r.work, 'config', 'remote.origin.pushurl', 'authfail::x');
  writeFileSync(join(r.work, 'b.txt'), 'b'); const h = hook(r, {env: {PATH: `${r.dir}:${ENV.PATH}`}});
  return expect(!/couldn't be reached/.test(h.out + h.err) && /sign|log ?in|auth/i.test(h.out + h.err), show(h));
});
check('sparse checkout: saving does not turn hidden files into deletions', () => {
  const r = repo('sparse'); mkdirSync(join(r.work, 'hid')); writeFileSync(join(r.work, 'hid/h.txt'), 'h');
  git(r.work, 'add', '-A'); git(r.work, 'commit', '-qm', 'h'); git(r.work, 'push', '-q');
  git(r.work, 'sparse-checkout', 'set', '--no-cone', '/*', '!/hid/');
  writeFileSync(join(r.work, 'b.txt'), 'b'); hook(r); writeFileSync(join(r.work, 'c.txt'), 'c'); hook(r);
  return expect(git(r.origin, 'ls-tree', '-r', '--name-only', 'main').split('\n').includes('hid/h.txt'), 'hidden file deleted on GitHub');
});

// Found by the final review.
check('red checks with changing output (timings): a later turn is not blocked 3 more times', () => {
  const r = repo('redtimes');
  writeFileSync(join(r.work, 'tools/gate.mjs'), "console.log(`FAIL unit\\ngate failed: 1 stage(s), ${Math.random().toFixed(4)}s`); process.exit(1);\n");
  writeFileSync(join(r.work, 'b.txt'), 'b');
  const hs = [hook(r), hook(r, {active: true}), hook(r, {active: true}), hook(r, {active: true})];
  const fresh = hook(r); writeFileSync(join(r.work, 'c.txt'), 'c'); const edited = hook(r);
  return all(expect(hs[3].code === 0, show(hs[3])), expect(fresh.code === 0 && /still fail after 3/.test(fresh.out), show(fresh)),
    expect(edited.code === 2, `new edits got no fresh attempts: ${show(edited)}`));
});
check('settings: every way to push by hand or merge on GitHub is denied; what the rules need is not', () => {
  const p = JSON.parse(readFileSync(join(REAL, '.claude/settings.json'), 'utf8')).permissions;
  const esc = t => t.replace(/[.+?^$(){}|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  const denied = cmd => p.deny.some(d => d.startsWith('Bash(') && new RegExp('^' + esc(d.slice(5, -1)) + '$').test(cmd));
  const open = ['git push', 'git push origin', 'git push origin HEAD', 'git push origin HEAD:main', 'git push -u origin main',
    'git push --set-upstream origin main', 'git push origin main:main', 'git push -q origin main', 'gh pr merge 7 --squash',
    'gh pr create --fill'].filter(c => !denied(c));
  const needed = ['git merge --squash task', 'git merge --abort', 'gh pr close 7 --delete-branch --comment "x"',
    'gh api -X DELETE repos/{owner}/{repo}/git/refs/heads/x', 'git fetch origin pull/7/head'].filter(c => denied(c));
  return all(expect(!open.length, `not denied: ${open.join(' | ')}`), expect(!needed.length, `needed but denied: ${needed.join(' | ')}`));
});
check('rollback to before the rollback command existed: the saving commands stay', () => {
  const r = repo('rollbackpkg');
  writeFileSync(join(r.work, 'package.json'), JSON.stringify({scripts: {undo: 'node scripts/undo.mjs'}}));
  git(r.work, 'add', '-A'); git(r.work, 'commit', '-qm', 'old package'); git(r.work, 'push', '-q'); const old = head(r.work);
  writeFileSync(join(r.work, 'package.json'), JSON.stringify({scripts: {undo: 'node scripts/undo.mjs', rollback: 'node scripts/rollback.mjs', 'test:saving': 'node scripts/saving-scenarios.mjs'}}));
  writeFileSync(join(r.work, 'b.txt'), 'b'); hook(r); script(r, 'rollback.mjs', [old]);
  const s = JSON.parse(readFileSync(join(r.work, 'package.json'), 'utf8')).scripts;
  return all(expect(s.rollback && s['test:saving'], `package.json lost the saving commands: ${JSON.stringify(s)}`),
    expect(!existsSync(join(r.work, 'b.txt')), 'game not rolled back'));
});
check('the rulebook: a taken-in pull request is closed only once its work is on GitHub', () => {
  // AGENTS.md is the rulebook every agent reads; CLAUDE.md imports it (plan 0.1).
  const t = ['AGENTS.md', 'CLAUDE.md'].map(f => readFileSync(join(REAL, f), 'utf8')).join('\n');
  return expect(/close it (once|after|when)[^.]*(sent|GitHub|hook)/i.test(t), 'the rulebook closes a taken-in PR before the checks pass');
});
check('squash merge stopped on conflicts: the advice works', () => {
  const r = repo('squashconflict'); git(r.work, 'switch', '-q', '-c', 't'); writeFileSync(join(r.work, 'a.txt'), 'theirs\n'); git(r.work, 'commit', '-qam', 't');
  git(r.work, 'switch', '-q', 'main'); writeFileSync(join(r.work, 'a.txt'), 'ours\n'); git(r.work, 'commit', '-qam', 'o');
  tryGit(r.work, 'merge', '--squash', 't'); const h = hook(r);
  const drop = tryGit(r.work, 'restore', '--source=HEAD', '--staged', '--worktree', '--', 'a.txt');
  return all(expect(h.code === 2 && /unresolved conflicts/.test(h.err) && !/abort it/.test(h.err), show(h)),
    expect(drop.status === 0 && readFileSync(join(r.work, 'a.txt'), 'utf8') === 'ours\n', `advised restore failed: ${drop.stderr}`));
});
check('pull request taken in: its author and number are on record in the commit', () => {
  const r = repo('prcredit'); const o = other(r);
  git(o, 'switch', '-q', '-c', 'pr'); writeFileSync(join(o, 'p.txt'), 'p'); git(o, 'add', '-A'); git(o, 'commit', '-qm', 'p');
  git(o, 'push', '-q', 'origin', 'pr:refs/pull/7/head');
  git(r.work, 'fetch', '-q', 'origin', 'pull/7/head'); git(r.work, 'merge', '--squash', '-q', 'FETCH_HEAD');
  hook(r, {msg: 'Took in the timer fix from pull request #7 by alice.\n\nDetails.'}); // the AGENTS.md wording
  const body = git(r.work, 'log', '-1', '--format=%B');
  return expect(/alice/.test(body) && /#7/.test(body) && existsSync(join(r.work, 'p.txt')), `credit lost: ${body}`);
});
check('agent worktree that caught up with main before starting: not removed under it', () => {
  const r = repo('catchup'); const wt = join(r.work, '.claude/worktrees/task');
  git(r.work, 'worktree', 'add', '-q', '-b', 'task', wt);
  writeFileSync(join(r.work, 'b.txt'), 'b'); hook(r);
  git(wt, 'merge', '-q', '--ff-only', 'main');
  const h = hook(r);
  return expect(existsSync(wt) && git(r.work, 'branch', '--format=%(refname:short)').split('\n').includes('task'),
    `in-use worktree removed: ${show(h)}`);
});
check('idle worktree holding only uncommitted work: sent back', () => {
  const r = repo('idleedits');
  execFileSync('git', ['commit', '--allow-empty', '-qm', 'older'], {cwd: r.work, env: {...ENV, GIT_COMMITTER_DATE: '2000-01-01T00:00:00'}});
  git(r.work, 'push', '-q', 'origin', 'main');
  const wt = join(r.work, '.claude/worktrees/lost'); git(r.work, 'worktree', 'add', '-q', '-b', 'lost', wt);
  writeFileSync(join(wt, 'w.txt'), 'never committed'); const old = new Date(Date.now() - 2 * 3600_000);
  utimesSync(join(wt, 'w.txt'), old, old);
  utimesSync(git(wt, 'rev-parse', '--path-format=absolute', '--git-path', 'index'), old, old);
  tryGit(r.work, 'merge', '--squash', 'lost'); // nothing committed there, so this lands nothing
  const h = hook(r);
  return expect(h.code === 2 && /`lost`/.test(h.err) && /commit it there first/.test(h.err), `idle unsaved worktree kept silently: ${show(h)}`);
});
check('rollback that fails the checks: game and unsaved work left as they were', () => {
  const r = repo('rollbackred'); const start = head(r.work);
  writeFileSync(join(r.work, 'b.txt'), 'b'); hook(r); writeFileSync(join(r.work, 'a.txt'), 'unsaved\n');
  const rb = script(r, 'rollback.mjs', [start], {GATE_EXIT: '1'});
  return all(expect(rb.code !== 0 && /was not saved/.test(rb.out), `${rb.out}${rb.err}`),
    expect(existsSync(join(r.work, 'b.txt')), 'game left half rolled back, uncommitted'),
    expect(readFileSync(join(r.work, 'a.txt'), 'utf8') === 'unsaved\n', 'unsaved edit left in a stash'),
    expect(/failed the checks/.test(git(r.work, 'stash', 'list')), 'rolled-back files not kept'));
});
check('an agent busy inside a new folder of its worktree is not called idle', () => {
  const r = repo('busyfolder'); const wt = join(r.work, '.claude/worktrees/room');
  git(r.work, 'worktree', 'add', '-q', '-b', 'room', wt); writeFileSync(join(wt, 'w.txt'), 'w'); git(wt, 'add', '-A');
  execFileSync('git', ['commit', '-qm', 'w'], {cwd: wt, env: {...ENV, GIT_COMMITTER_DATE: '2000-01-01T00:00:00'}});
  mkdirSync(join(wt, 'rooms/new'), {recursive: true}); writeFileSync(join(wt, 'rooms/new/room.ts'), 'edited just now');
  const old = new Date(Date.now() - 2 * 3600_000);
  for (const p of ['rooms/new', 'rooms']) utimesSync(join(wt, p), old, old);
  utimesSync(git(wt, 'rev-parse', '--path-format=absolute', '--git-path', 'index'), old, old);
  const h = hook(r);
  return expect(h.code === 0 && !/`room`/.test(h.err), `busy worktree reported idle: ${show(h)}`);
});
check('stalled push (curl 28) and GitHub 5xx on an idle turn: unreachable, not sent back', () => {
  const r = repo('stall');
  writeFileSync(join(r.dir, 'git-remote-stall'), "#!/bin/sh\necho 'error: RPC failed; curl 28 Operation too slow. Less than 1000 bytes/sec transferred the last 20 seconds' >&2\necho 'fatal: the remote end hung up unexpectedly' >&2\nexit 128\n");
  chmodSync(join(r.dir, 'git-remote-stall'), 0o755); git(r.work, 'config', 'remote.origin.pushurl', 'stall::x');
  writeFileSync(join(r.work, 'b.txt'), 'b'); const h = hook(r, {env: {PATH: `${r.dir}:${ENV.PATH}`}});
  const r2 = repo('down5xx');
  writeFileSync(join(r2.dir, 'git-remote-down'), "#!/bin/sh\necho \"fatal: unable to access 'https://github.com/o/r.git/': The requested URL returned error: 503\" >&2\nexit 128\n");
  chmodSync(join(r2.dir, 'git-remote-down'), 0o755); git(r2.work, 'remote', 'set-url', 'origin', 'down::x');
  const h2 = hook(r2, {env: {PATH: `${r2.dir}:${ENV.PATH}`}});
  return all(expect(h.code === 0 && /couldn't be reached/.test(h.out), show(h)), expect(h2.code === 0, show(h2)));
});
check('undo back to a middle commit never checked on its own: checked before sending', () => {
  const r = repo('undomiddle');
  writeFileSync(join(r.work, 'broken.txt'), 'x'); git(r.work, 'add', '-A'); git(r.work, 'commit', '-qm', 'half (breaks the checks)');
  rmSync(join(r.work, 'broken.txt')); writeFileSync(join(r.work, 'b.txt'), 'b'); git(r.work, 'add', '-A'); git(r.work, 'commit', '-qm', 'rest');
  const h = hook(r); const gates = r.gates(); const before = originMain(r);
  const u = script(r, 'undo.mjs', [], {GATE_EXIT: '1'});
  return all(expect(h.code === 0 && gates === 1, show(h)), expect(originMain(r) === before, `never-checked state sent: ${u.out}${u.err}`));
});
check('idle turn, slow GitHub, several merged GitHub branches: not sent back for running out of time', () => {
  const r = repo('idledelete'); git(r.work, 'push', '-q', 'origin', 'main:old1', 'main:old2', 'main:old3');
  writeFileSync(join(r.origin, 'hooks/pre-receive'), '#!/bin/sh\nwhile read o n ref; do [ "$n" = 0000000000000000000000000000000000000000 ] && sleep 4; done\nexit 0\n');
  chmodSync(join(r.origin, 'hooks/pre-receive'), 0o755);
  const h = hook(r);
  return expect(h.code === 0 && !/ran out of time/.test(h.err), show(h));
});
check('a local permission error is not reported as signed out', () => {
  const r = repo('localperm'); const fh = git(r.work, 'rev-parse', '--path-format=absolute', '--git-path', 'FETCH_HEAD');
  // Root reads and writes a mode-000 file all the same, so there the local failure is a folder where git writes
  // FETCH_HEAD ("cannot open '.git/FETCH_HEAD': Is a directory"): a local file error either way.
  const asRoot = process.getuid?.() === 0;
  if (asRoot) { rmSync(fh, {force: true}); mkdirSync(fh); } else { writeFileSync(fh, ''); chmodSync(fh, 0o000); }
  writeFileSync(join(r.work, 'b.txt'), 'b'); const h = hook(r);
  if (asRoot) rmSync(fh, {recursive: true, force: true}); else chmodSync(fh, 0o644);
  return expect(h.code === 2 && !/sign-in|gh auth login/.test(h.out + h.err), show(h));
});
check('the gate\'s unit tests get a temp folder of their own, removed afterwards', () => {
  const r = repo('gatetmp'); const seen = join(r.dir, 'tmpdir.txt');
  for (const f of ['gate.mjs', 'files.mjs']) cpSync(join(REAL, 'tools', f), join(r.work, 'tools', f));
  mkdirSync(join(r.work, 'node_modules/vitest'), {recursive: true});
  writeFileSync(join(r.work, 'node_modules/vitest/vitest.mjs'), `import {mkdirSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
mkdirSync(tmpdir() + '/left-behind'); writeFileSync(${JSON.stringify(seen)}, tmpdir());\n`);
  const res = spawnSync(process.execPath, ['tools/gate.mjs', 'unit'], {cwd: r.work, env: ENV, encoding: 'utf8'});
  const used = existsSync(seen) ? readFileSync(seen, 'utf8') : '';
  return all(expect(res.status === 0, `${res.stdout}${res.stderr}`),
    expect(used.startsWith(join(r.work, '.agent/cache/tmp-')), `vitest's temp folder was ${used || 'not recorded'}`),
    expect(used && !existsSync(used), 'its temp folder was left behind'));
});
// A stopped stage may stay a zombie until something reaps it (a container whose first process reaps nothing): a
// zombie runs nothing, so only a stage still running counts.
check('gate stopped by a hangup to its process group: no stage keeps running', () => {
  const r = repo('gatehup'); const pid = join(r.dir, 'stage.pid');
  for (const f of ['gate.mjs', 'files.mjs']) cpSync(join(REAL, 'tools', f), join(r.work, 'tools', f));
  mkdirSync(join(r.work, 'node_modules/typescript/bin'), {recursive: true});
  writeFileSync(join(r.work, 'node_modules/typescript/bin/tsc'), `require('fs').writeFileSync(${JSON.stringify(pid)}, String(process.pid)); setInterval(() => {}, 1000);\n`);
  const res = spawnSync('bash', ['-c', `setsid node tools/gate.mjs types & g=$!\nfor i in $(seq 100); do [ -s '${pid}' ] && break; sleep 0.1; done\nkill -HUP -- -$g; sleep 1; p=$(cat '${pid}')\nif kill -0 "$p" 2>/dev/null && [ "$(ps -o stat= -p "$p" | cut -c1)" != Z ]; then kill -9 "$p"; echo ALIVE; fi`], {cwd: r.work, encoding: 'utf8', timeout: 30_000});
  return expect(!/ALIVE/.test(res.stdout) && existsSync(pid), `a gate stage outlived its gate: ${res.stdout}${res.stderr}`);
});
}

const AFTER = realState();
for (const t of results) console.log(`${t.ok ? 'PASS' : 'FAIL'}  ${t.name}${t.ok ? '' : `\n      ${t.why}`}`);
const passed = results.filter(t => t.ok).length;
console.log(`\n${passed}/${results.length} passed. This project untouched: ${BEFORE === AFTER}`);
if (BEFORE !== AFTER) console.log(`BEFORE:\n${BEFORE}\nAFTER:\n${AFTER}`);
if (passed === results.length && BEFORE === AFTER) rmSync(BASE, {recursive: true, force: true});
else console.log(`Throwaway repos kept for a look: ${BASE}`);
process.exit(passed === results.length && BEFORE === AFTER ? 0 : 1);
