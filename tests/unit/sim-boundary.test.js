// The simulation (src/sim/) never touches the page itself: screens, the HUD, the screen-reader line and the page's
// classes are changed by functions in ui/ and render/ that it calls. Keeps what the game does separate from how it
// shows it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

test('simulation files make no direct page access ($(), document, window, browser storage)', () => {
  const problems = [];
  for (const f of readdirSync('src/sim').filter((f) => f.endsWith('.js'))) {
    // Strings and comments may mention these words.
    const code = readFileSync(`src/sim/${f}`, 'utf8')
      .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
      .replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g, "''");
    code.split('\n').forEach((line, i) => {
      if (/(^|[^\w$.])\$\(|\bdocument\.|\bwindow\.|\b(localStorage|sessionStorage)\b/.test(line)) problems.push(`src/sim/${f}:${i + 1}`);
    });
  }
  assert.deepEqual(problems, [], 'Move the page access into a function in src/ui/ or src/render/ and call that instead');
});
