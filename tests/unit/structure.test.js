import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const FRAGMENTS = readdirSync('src/game').filter((f) => f.endsWith('.js'));

test('game code lives in src/game fragments, not a root game.js', () => {
  assert.equal(existsSync('game.js'), false, 'game.js is built from src/game/*.js; edit the fragments instead');
  assert.ok(FRAGMENTS.length > 10);
  for (const f of FRAGMENTS) assert.match(f, /^\d{3}-[a-z0-9-]+\.js$/, `${f}: fragments are named NNN-name.js`);
});

test('every fragment fits in one agent read (at most 1000 lines)', () => {
  for (const f of FRAGMENTS) {
    const lines = readFileSync(`src/game/${f}`, 'utf8').split('\n').length - 1;
    assert.ok(lines <= 1000, `src/game/${f} has ${lines} lines; split it at a top-level statement boundary`);
  }
});

test('only setMode() and setPhase() assign state.mode and state.phase', async () => {
  const acorn = await import('acorn');
  const walk = await import('acorn-walk');
  // `state` or `world.state` (the run state moved into the world container).
  const isState = (o) => (o.type === 'Identifier' && o.name === 'state') || (o.type === 'MemberExpression' && !o.computed && o.property.name === 'state');
  for (const f of FRAGMENTS.filter((f) => f !== '018-state.js')) {
    const ast = acorn.parse(readFileSync(`src/game/${f}`, 'utf8'), { ecmaVersion: 'latest', allowReturnOutsideFunction: true, locations: true });
    walk.full(ast, (n) => {
      if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && isState(n.left.object) && ['mode', 'phase'].includes(n.left.property.name))
        assert.fail(`src/game/${f}:${n.loc.start.line} assigns state.${n.left.property.name} directly; call setMode()/setPhase() (MODES/PHASES list the valid ones)`);
    });
  }
});

// Load-time side effects run only from BOOT_STEPS (990-boot.js), so fragment order never decides what runs first.
// Allowed exceptions: devBuildSchema() (the dev panel's state is initialized from the schema) and the test hook.
test('fragments hold only declarations; load-time work runs from BOOT_STEPS', async () => {
  const acorn = await import('acorn');
  const ALLOWED = new Set(['devBuildSchema();']);
  for (const f of FRAGMENTS.filter((f) => !f.startsWith('990-') && !f.startsWith('999-'))) {
    const src = readFileSync(`src/game/${f}`, 'utf8');
    for (const st of acorn.parse(src, { ecmaVersion: 'latest', locations: true }).body) {
      if (['FunctionDeclaration', 'ClassDeclaration', 'VariableDeclaration', 'EmptyStatement'].includes(st.type)) continue;
      const text = src.slice(st.start, st.end);
      assert.ok(ALLOWED.has(text), `src/game/${f}:${st.loc.start.line} runs code at load; wrap it in a setup function and add it to BOOT_STEPS in 990-boot.js`);
    }
  }
});

// Keys are routed in one ordered list (keyRoute in 550-menu-input.js) instead of competing window listeners whose
// registration order decided who wins. Allowed window keydown listeners: the router, the flight recorder, and the
// play controls' bubble listener.
test('window key handlers go through keyRoute()', async () => {
  const acorn = await import('acorn');
  const walk = await import('acorn-walk');
  const found = [];
  for (const f of FRAGMENTS) {
    const src = readFileSync(`src/game/${f}`, 'utf8');
    walk.full(acorn.parse(src, { ecmaVersion: 'latest', locations: true, allowReturnOutsideFunction: true }), (n) => {
      if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === 'window' && n.callee.property.name === 'addEventListener' && n.arguments[0]?.value === 'keydown')
        found.push(`${f}:${n.loc.start.line}`);
      if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === 'window' && n.callee.property.name === 'addEventListener' && n.arguments[0]?.type === 'Identifier' && n.arguments[0].name === 'type')
        found.push(`${f}:${n.loc.start.line} (recorder)`);
    });
  }
  assert.ok(found.length <= 3, `window keydown listeners: ${found.join(', ')}. Add key handlers with keyRoute(handler) instead.`);
});

// Changing state lives in world/pres/settings (018-state.js, 010-core.js): an ES module cannot reassign a binding
// another module owns, and one owner object per kind of state keeps co-op snapshots and resets explicit.
test('no top-level let: changing state is a field of world, pres or settings', async () => {
  const acorn = await import('acorn');
  for (const f of FRAGMENTS) {
    const src = readFileSync(`src/game/${f}`, 'utf8');
    for (const st of acorn.parse(src, { ecmaVersion: 'latest', locations: true, allowReturnOutsideFunction: true }).body)
      if (st.type === 'VariableDeclaration' && st.kind !== 'const')
        assert.fail(`src/game/${f}:${st.loc.start.line} declares a top-level ${st.kind}; add a field to world/pres (018-state.js) or settings instead`);
  }
});
