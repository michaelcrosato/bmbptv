// ESLint formatter: one line per problem, `file:line:col: message [rule]`, paths relative to the repo.
import {relative} from 'node:path';

export default function format(results) {
  const lines = [];
  for (const r of results) {
    for (const m of r.messages) lines.push(`${relative(process.cwd(), r.filePath)}:${m.line}:${m.column}: ${m.message} [${m.ruleId || 'parse'}]`);
  }
  return lines.length ? `${lines.join('\n')}\n${lines.length} problem(s)` : 'lint ok';
}
