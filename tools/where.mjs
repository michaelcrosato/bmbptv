// Usage: npm run where -- <name>   -> where a function/binding is defined, every reassignment (override layer),
//                                     every alias, and every caller, as src/game/<fragment>:<line>.
import * as acorn from 'acorn';
import * as walk from 'acorn-walk';
import { buildGame } from '../scripts/build.mjs';

const name = process.argv[2];
if (!name) {
  console.error('Usage: npm run where -- <functionOrBindingName>');
  process.exit(2);
}
const { code, lines } = buildGame();
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script', locations: true });
const at = (node) => {
  const hit = lines[node.loc.start.line - 1];
  return hit?.file ? `${hit.file}:${hit.line}` : `dist:${node.loc.start.line}`;
};
const snippet = (node) => code.slice(node.start, Math.min(node.end, node.start + 110)).replace(/\s+/g, ' ');
const found = { definitions: [], reassignments: [], aliases: [], calls: [], values: [] };

walk.fullAncestor(ast, (node, _state, ancestors) => {
  const parent = ancestors[ancestors.length - 2];
  if (node.type === 'FunctionDeclaration' && node.id?.name === name) found.definitions.push(node);
  else if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier' && node.id.name === name) found.definitions.push(node);
  else if (node.type === 'AssignmentExpression' && node.left.type === 'Identifier' && node.left.name === name) found.reassignments.push(node);
  else if (node.type === 'VariableDeclarator' && node.init?.type === 'Identifier' && node.init.name === name) found.aliases.push(node);
  else if (node.type === 'Identifier' && node.name === name && parent) {
    if (parent.type === 'CallExpression' && parent.callee === node) found.calls.push(parent);
    else if (
      !(parent.type === 'FunctionDeclaration' && parent.id === node) &&
      !(parent.type === 'VariableDeclarator' && (parent.id === node || parent.init === node)) &&
      !(parent.type === 'AssignmentExpression' && parent.left === node) &&
      !(parent.type === 'MemberExpression' && parent.property === node && !parent.computed) &&
      !(parent.type === 'Property' && parent.key === node && !parent.shorthand)
    )
      found.values.push(node);
  }
});

for (const [label, list] of Object.entries(found)) {
  if (!list.length) continue;
  console.log(`${label} (${list.length}):`);
  for (const node of list.slice(0, 80)) console.log(`  ${at(node)}  ${snippet(label === 'values' ? ancestorsText(node) : node)}`);
  if (list.length > 80) console.log(`  ... ${list.length - 80} more`);
}
function ancestorsText(node) {
  return { start: Math.max(0, node.start - 40), end: node.end + 60 };
}
