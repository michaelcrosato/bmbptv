// Which top-level statements do work at load time? Declarations with call-free initializers are "pure";
// everything else (calls, listeners, assignments, loops, initializers that call functions) runs code.
// Usage: node tools/boot-report.mjs [--all]   (prints counts per fragment; --all lists every statement)
import * as walk from 'acorn-walk';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FRAGMENT_DIR, fragmentNames } from '../scripts/build.mjs';
import { parse } from './codemod.mjs';

function runsCode(node) {
  let effect = false;
  walk.recursive(node, null, {
    Function() {},
    Class(n, st, c) {
      if (n.superClass) c(n.superClass, st);
    },
    CallExpression() {
      effect = true;
    },
    NewExpression() {
      effect = true;
    },
    TaggedTemplateExpression() {
      effect = true;
    },
    AssignmentExpression() {
      effect = true;
    },
    UpdateExpression() {
      effect = true;
    },
  });
  return effect;
}

export function bootReport() {
  const out = [];
  for (const file of fragmentNames()) {
    const code = readFileSync(join(FRAGMENT_DIR, file), 'utf8');
    for (const st of parse(code).body) {
      let kind;
      if (st.type === 'FunctionDeclaration' || st.type === 'ClassDeclaration') kind = 'pure';
      else if (st.type === 'VariableDeclaration') kind = st.declarations.some((d) => d.init && runsCode(d.init)) ? 'init-runs-code' : 'pure';
      else if (st.type === 'EmptyStatement') kind = 'pure';
      else kind = 'statement';
      if (kind !== 'pure') out.push({ file, line: st.loc.start.line, kind, text: code.slice(st.start, Math.min(st.end, st.start + 100)).replace(/\s+/g, ' ') });
    }
  }
  return out;
}

if (process.argv[1]?.endsWith('boot-report.mjs')) {
  const rows = bootReport();
  const byFile = new Map();
  for (const r of rows) byFile.set(r.file, [...(byFile.get(r.file) || []), r]);
  for (const [file, rs] of byFile) {
    console.log(`${file}: ${rs.filter((r) => r.kind === 'statement').length} statements, ${rs.filter((r) => r.kind !== 'statement').length} code-running initializers`);
    if (process.argv.includes('--all')) for (const r of rs) console.log(`   ${r.line} ${r.kind === 'statement' ? 'STMT' : 'INIT'} ${r.text}`);
  }
  console.log(`total: ${rows.filter((r) => r.kind === 'statement').length} statements, ${rows.filter((r) => r.kind !== 'statement').length} code-running initializers`);
}
