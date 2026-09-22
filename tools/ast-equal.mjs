// Syntax-tree equality, ignoring positions, raw literal spellings and comments.
// Usage: node tools/ast-equal.mjs a.js b.js   (exit 0 when equal, else prints the first difference)
import * as acorn from 'acorn';
import { readFileSync } from 'node:fs';

const DROP = new Set(['start', 'end', 'loc', 'range', 'raw']);

export function normalizedAst(code) {
  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script', allowHashBang: true });
  return JSON.parse(
    JSON.stringify(ast, (k, v) => {
      if (DROP.has(k)) return undefined;
      if (typeof v === 'bigint') return `${v}n`;
      if (k === 'value' && v && typeof v === 'object' && 'cooked' in v) return { cooked: v.cooked };
      // WHY: Prettier deletes stray ';' statements; they are no-ops inside statement lists.
      if ((k === 'body' || k === 'consequent') && Array.isArray(v)) return v.filter((n) => n?.type !== 'EmptyStatement');
      return v;
    }),
  );
}

export function firstDifference(a, b, path = '') {
  if (a === b) return null;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') return { path, a, b };
  if (Array.isArray(a) !== Array.isArray(b)) return { path, a: 'array?', b: 'array?' };
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  if (Array.isArray(a) && a.length !== b.length) return { path: `${path}.length`, a: a.length, b: b.length };
  for (const k of keys) {
    const d = firstDifference(a[k], b[k], `${path}.${k}`);
    if (d) return d;
  }
  return null;
}

export function astEqual(codeA, codeB) {
  return firstDifference(normalizedAst(codeA), normalizedAst(codeB));
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('ast-equal.mjs')) {
  const [a, b] = process.argv.slice(2);
  if (a && b) {
    const diff = astEqual(readFileSync(a, 'utf8'), readFileSync(b, 'utf8'));
    if (diff) {
      console.error(`Syntax trees differ at ${diff.path}: ${JSON.stringify(diff.a)?.slice(0, 200)} vs ${JSON.stringify(diff.b)?.slice(0, 200)}`);
      process.exit(1);
    }
    console.log('Syntax trees identical.');
  }
}
