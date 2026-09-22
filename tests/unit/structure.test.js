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
  for (const f of FRAGMENTS.filter((f) => f !== '018-state.js')) {
    const ast = acorn.parse(readFileSync(`src/game/${f}`, 'utf8'), { ecmaVersion: 'latest', allowReturnOutsideFunction: true, locations: true });
    walk.full(ast, (n) => {
      if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && n.left.object.name === 'state' && ['mode', 'phase'].includes(n.left.property.name))
        assert.fail(`src/game/${f}:${n.loc.start.line} assigns state.${n.left.property.name} directly; call setMode()/setPhase() (MODES/PHASES list the valid ones)`);
    });
  }
});
