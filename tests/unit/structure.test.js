import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { sep } from 'node:path';
import * as acorn from 'acorn';
import * as walk from 'acorn-walk';

// Every game module (src/main.js is the entry, src/testing/ the test hook).
const MODULES = readdirSync('src', { recursive: true })
  .map((f) => `src/${f}`.split(sep).join('/'))
  .filter((f) => f.endsWith('.js') && f !== 'src/main.js' && !f.startsWith('src/testing/'));
const parse = (f) => acorn.parse(readFileSync(f, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module', locations: true });
const unwrap = (st) => (st.type === 'ExportNamedDeclaration' && st.declaration ? st.declaration : st);

test('game code lives in ES modules under src/, not a root game.js', () => {
  assert.equal(existsSync('game.js'), false, 'the game is the modules under src/; edit them instead');
  assert.ok(MODULES.length > 10);
  for (const f of MODULES) assert.match(f.split('/').at(-1), /^[a-z0-9-]+\.js$/, `${f}: module file names are lowercase-with-dashes.js`);
});

// Import lines are generated (npm run fix-imports), so only the code after them counts.
test('every module fits in one agent read (at most 1000 lines after its imports)', () => {
  for (const f of MODULES) {
    const ast = parse(f);
    const imports = ast.body.filter((s) => s.type === 'ImportDeclaration');
    const from = imports.length ? imports.at(-1).loc.end.line : 0;
    const lines = readFileSync(f, 'utf8').split('\n').length - 1 - from;
    assert.ok(lines <= 1000, `${f} has ${lines} lines of code; move some declarations to another module and run npm run fix-imports`);
  }
});

test('only setMode() and setPhase() assign state.mode and state.phase', () => {
  // `state` or `world.state` (the run state lives in the world container).
  const isState = (o) => (o.type === 'Identifier' && o.name === 'state') || (o.type === 'MemberExpression' && !o.computed && o.property.name === 'state');
  for (const f of MODULES.filter((f) => f !== 'src/sim/state.js'))
    walk.full(parse(f), (n) => {
      if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && isState(n.left.object) && ['mode', 'phase'].includes(n.left.property.name))
        assert.fail(`${f}:${n.loc.start.line} assigns state.${n.left.property.name} directly; call setMode()/setPhase() (MODES/PHASES list the valid ones)`);
    });
});

// Load-time side effects run only from BOOT_STEPS (src/boot.js, started by src/main.js), so the order modules load in
// never decides what runs first.
test('modules hold only imports and declarations; load-time work runs from BOOT_STEPS', () => {
  for (const f of MODULES)
    for (const st of parse(f).body) {
      if (['ImportDeclaration', 'EmptyStatement'].includes(st.type)) continue;
      if (['FunctionDeclaration', 'ClassDeclaration', 'VariableDeclaration'].includes(unwrap(st).type)) continue;
      assert.fail(`${f}:${st.loc.start.line} runs code at load; wrap it in a setup function and add it to BOOT_STEPS in src/boot.js`);
    }
});

// Keys are routed in one ordered list (keyRoute in 550-menu-input.js) instead of competing window listeners whose
// registration order decided who wins. Allowed window keydown listeners: the router, the flight recorder, and the
// play controls' bubble listener.
test('window key handlers go through keyRoute()', () => {
  const found = [];
  const isWindowListen = (n) => n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === 'window' && n.callee.property.name === 'addEventListener';
  for (const f of MODULES)
    walk.full(parse(f), (n) => {
      if (isWindowListen(n) && n.arguments[0]?.value === 'keydown') found.push(`${f}:${n.loc.start.line}`);
      if (isWindowListen(n) && n.arguments[0]?.type === 'Identifier' && n.arguments[0].name === 'type') found.push(`${f}:${n.loc.start.line} (recorder)`);
    });
  assert.ok(found.length <= 3, `window keydown listeners: ${found.join(', ')}. Add key handlers with keyRoute(handler) instead.`);
});

// Changing state lives in world/pres/settings (sim/state.js, ui/state.js, core/storage.js): an ES module cannot reassign a binding
// another module owns, and one owner object per kind of state keeps co-op snapshots and resets explicit.
test('no top-level let: changing state is a field of world, pres or settings', () => {
  for (const f of MODULES)
    for (const st of parse(f).body) {
      const d = unwrap(st);
      if (d.type === 'VariableDeclaration' && d.kind !== 'const')
        assert.fail(`${f}:${st.loc.start.line} declares a top-level ${d.kind}; add a field to world (sim/state.js), pres (ui/state.js) or settings instead`);
    }
});
