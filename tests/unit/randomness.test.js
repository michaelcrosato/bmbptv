import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { sep } from 'node:path';

// WHY: gameplay must only draw from simRandom (via rnd/irnd), drawing from fxRandom, host quips from hostRandom
// and sound from audioRandom,
// so sound on/off, screen shake and frame rate can never change a replay. Only the stream definitions touch Math.random.
test('only the random stream definitions call Math.random', () => {
  const files = readdirSync('src', { recursive: true }).map((f) => f.split(sep).join('/'));
  for (const f of files.filter((f) => f.endsWith('.js') && !f.startsWith('testing/'))) {
    const hits = readFileSync(`src/${f}`, 'utf8').split('\n').filter((l) => l.includes('Math.random'));
    if (f === 'game/010-core.js') assert.ok(hits.length <= 5, '010-core.js: Math.random only seeds the three streams');
    else assert.deepEqual(hits, [], `src/${f} calls Math.random; use rnd/irnd/simRandom (gameplay), fxRnd/fxRandom (visuals) or audioRnd/audioRandom (sound)`);
  }
});

test('sound code never draws from the gameplay stream', () => {
  const audio = readFileSync('src/game/020-audio.js', 'utf8');
  assert.equal(/\b(rnd|irnd|simRandom)\(/.test(audio), false, 'src/game/020-audio.js must use audioRnd/audioRandom');
});
