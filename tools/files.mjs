// Shared helpers for the repo tools: the repo root and a recursive file list (repo-relative, sorted).
import {readdirSync, statSync} from 'node:fs';
import {join} from 'node:path';

export const root = new URL('..', import.meta.url).pathname;
process.chdir(root);

export function listFiles(dir, keep = () => true) {
  const out = [];
  const walk = d => {
    let names;
    try { names = readdirSync(d); } catch { return; }
    for (const name of names.sort()) {
      const path = join(d, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (keep(path)) out.push(path);
    }
  };
  walk(dir);
  return out;
}

// Rough token count for budgets: dense TypeScript averages about 3.2 bytes per token (decision 0002).
export const BYTES_PER_TOKEN = 3.2;
export const tokens = bytes => Math.ceil(bytes / BYTES_PER_TOKEN);
