// Every element id the game's scripts create or look up, read statically from src/: literal ids (a string the reader
// can search for) and computed ones (built from data, e.g. 'dev-' + key). tests/unit/dom-ids.test.js compares them
// with the ids written in index.html (including <template> contents).
import * as acorn from 'acorn';
import * as walk from 'acorn-walk';
import { readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';

// Calls whose argument at this index is an element id, and whether they look it up or create an element with it.
const ID_ARGS = {
  $: [[0], 'queried'],
  getElementById: [[0], 'queried'],
  menuButton: [[0], 'created'],
  menuNewOverlay: [[0], 'created'],
  menuHeader: [[2], 'created'],
};
const SELECTOR_CALLS = new Set(['querySelector', 'querySelectorAll', 'closest', 'matches']);

export function htmlIds(html) {
  return new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
}

// { created: Map(id -> [file:line]), queried: Map(id -> [file:line]), computed: [file:line] }
export function scriptIds(root) {
  const files = readdirSync(join(root, 'src'), { recursive: true })
    .map((f) => `src/${f}`.split(sep).join('/'))
    .filter((f) => f.endsWith('.js') && !f.startsWith('src/testing/'));
  const found = { created: new Map(), queried: new Map() };
  const computed = [];
  for (const f of files) {
    const text = readFileSync(join(root, f), 'utf8');
    const ast = acorn.parse(text, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
    const at = (node) => `${f}:${node.loc.start.line}`;
    const add = (kind, id, node) => {
      if (!found[kind].has(id)) found[kind].set(id, []);
      found[kind].get(id).push(at(node));
    };
    const idValue = (kind, node) => {
      if (node.type === 'Literal' && typeof node.value === 'string') add(kind, node.value, node);
      else if (node.type === 'TemplateLiteral' && !node.expressions.length) add(kind, node.quasis[0].value.cooked, node);
      else computed.push(at(node));
    };
    // id="..." inside HTML strings; a ${...} or a string join inside the value makes it computed.
    const htmlString = (s, node) => {
      for (const m of s.matchAll(/\bid=(["'])([^"']*)\1/g)) add('created', m[2], node);
      if (/\bid=["'][^"']*$/.test(s)) computed.push(at(node));
    };
    walk.full(ast, (node) => {
      if (node.type === 'CallExpression') {
        const callee = node.callee;
        const name = callee.type === 'Identifier' ? callee.name : callee.type === 'MemberExpression' ? callee.property.name : null;
        if (Object.hasOwn(ID_ARGS, name)) {
          const [indexes, kind] = ID_ARGS[name];
          for (const i of indexes) if (node.arguments[i]) idValue(kind, node.arguments[i]);
        }
        if (name === 'setAttribute' && node.arguments[0]?.value === 'id') idValue('created', node.arguments[1]);
        if (SELECTOR_CALLS.has(name) && node.arguments[0]?.type === 'Literal' && typeof node.arguments[0].value === 'string')
          for (const m of node.arguments[0].value.matchAll(/#([\w-]+)/g)) add('queried', m[1], node);
      } else if (node.type === 'AssignmentExpression' && node.left.type === 'MemberExpression' && node.left.property.name === 'id') {
        idValue('created', node.right);
      } else if (node.type === 'Literal' && typeof node.value === 'string' && node.value.includes('id=')) {
        htmlString(node.value, node);
      } else if (node.type === 'TemplateLiteral') {
        for (const q of node.quasis) if (q.value.cooked.includes('id=')) htmlString(q.value.cooked, node);
      }
    });
  }
  const literal = new Map([...found.queried, ...found.created]);
  for (const [id, sites] of found.queried) if (found.created.has(id)) literal.set(id, [...found.created.get(id), ...sites]);
  return { ...found, literal, computed };
}
