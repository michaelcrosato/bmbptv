// Lists every dv(key, fallback) call: literal keys grouped with their fallbacks, runtime-built keys, and
// expression fallbacks. Usage: node tools/tuning-report.mjs [--json]
import * as acorn from 'acorn';
import * as walk from 'acorn-walk';
import { buildGame } from '../scripts/build.mjs';

export function dvCalls() {
  const { code, lines } = buildGame();
  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script', locations: true });
  const at = (n) => {
    const hit = lines[n.loc.start.line - 1];
    return `${hit.file.replace('src/game/', '')}:${hit.line}`;
  };
  const calls = [];
  walk.full(ast, (n) => {
    if (n.type !== 'CallExpression' || n.callee.type !== 'Identifier' || n.callee.name !== 'dv') return;
    const [k, f] = n.arguments;
    const literalKey = k?.type === 'Literal' && typeof k.value === 'string' ? k.value : null;
    let literal;
    let isLiteral = false;
    if (!f) {
      isLiteral = true;
      literal = undefined;
    } else if (f.type === 'Literal') {
      isLiteral = true;
      literal = f.value;
    } else if (f.type === 'UnaryExpression' && f.operator === '-' && f.argument.type === 'Literal') {
      isLiteral = true;
      literal = -f.argument.value;
    }
    calls.push({
      key: literalKey,
      keySource: literalKey ? null : code.slice(k.start, k.end),
      fallbackSource: f ? code.slice(f.start, f.end) : '(none)',
      isLiteral,
      literal,
      at: at(n),
      start: n.start,
      end: n.end,
    });
  });
  return calls;
}

if (process.argv[1]?.endsWith('tuning-report.mjs')) {
  const calls = dvCalls();
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(calls, null, 1));
  } else {
    const byKey = new Map();
    for (const c of calls.filter((c) => c.key)) byKey.set(c.key, [...(byKey.get(c.key) || []), c]);
    const conflicts = [...byKey].filter(([, cs]) => new Set(cs.map((c) => (c.isLiteral ? JSON.stringify(c.literal) : c.fallbackSource))).size > 1);
    const expr = calls.filter((c) => c.key && !c.isLiteral);
    const dynamic = calls.filter((c) => !c.key);
    console.log(`${calls.length} dv calls, ${byKey.size} literal keys, ${dynamic.length} runtime-built keys, ${expr.length} expression fallbacks`);
    console.log(`\nKeys whose call sites disagree (${conflicts.length}):`);
    for (const [k, cs] of conflicts) console.log(`  ${k}: ${cs.map((c) => `${c.fallbackSource} @${c.at}`).join(' | ')}`);
    console.log(`\nExpression fallbacks (${expr.length}):`);
    for (const c of expr) console.log(`  ${c.key}: ${c.fallbackSource.slice(0, 90)} @${c.at}`);
    console.log(`\nRuntime-built keys (${dynamic.length}):`);
    for (const c of dynamic) console.log(`  ${c.keySource.slice(0, 60)} -> ${c.fallbackSource.slice(0, 60)} @${c.at}`);
  }
}
