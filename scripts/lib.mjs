// Shared helpers for the repo scripts (git, process-tree kill, the test port).
import { execFileSync, spawn } from 'node:child_process';

export const TEST_PORT = Number(process.env.BMBP_TEST_PORT || 47317);

export function git(args, opts = {}) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts }).trim();
}

export function gitOk(args) {
  try {
    git(args);
    return true;
  } catch {
    return false;
  }
}

// Millisecond stamp; two rollbacks in the same second must not collide on tag names.
export function stamp() {
  return new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 17);
}

// WHY: on Windows a timeout that kills only the shell leaves the Playwright web server running and holding the port.
export function killTree(pid) {
  if (!pid) return;
  try {
    if (process.platform === 'win32') execFileSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore' });
    else process.kill(-pid, 'SIGKILL');
  } catch {}
}

// Runs a shell command, streaming nothing; resolves {status, output, timedOut}. Kills the whole tree on timeout.
export function runCommand(command, { timeoutMs = 280_000, echo = false } = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, { shell: true, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    const onData = (d) => {
      output += d;
      if (echo) process.stdout.write(d);
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      killTree(child.pid);
    }, timeoutMs);
    child.on('close', (status) => {
      clearTimeout(timer);
      resolve({ status: timedOut ? 124 : status, output, timedOut });
    });
  });
}
