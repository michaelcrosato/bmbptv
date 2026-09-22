import * as acorn from 'acorn';
import { readFileSync, writeFileSync } from 'node:fs';
const src = readFileSync(process.argv[2], 'utf8');
const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', locations: true });
const iife = ast.body[0].expression.callee.body.body;
const out = { functions: [], lets: [], consts: [], other: 0 };
for (const st of iife) {
  if (st.type === 'FunctionDeclaration') out.functions.push([st.id.name, st.loc.start.line]);
  else if (st.type === 'VariableDeclaration') {
    for (const d of st.declarations) {
      const names = d.id.type === 'Identifier' ? [d.id.name] : [];
      const kind = d.init ? d.init.type : 'none';
      for (const n of names) (st.kind === 'const' ? out.consts : out.lets).push([n, st.loc.start.line, kind]);
    }
  } else out.other++;
}
console.log('functions', out.functions.length, 'lets', out.lets.length, 'consts', out.consts.length, 'other stmts', out.other);
writeFileSync(process.argv[3], JSON.stringify(out));
