import {describe, expect, it} from 'vitest';
import {SOUND_RECIPES} from './sound-recipes.data.ts';
import {Throttle} from './synth.ts';

describe('sound recipes', () => {
  const LEGACY = ['minigun', 'flame', 'board', 'shot', 'laser', 'rocket', 'hit', 'boom', 'cash', 'power', 'death',
    'count', 'go', 'clear', 'warning', 'shield', 'click', 'nuke'];

  it('cover every legacy effect, the Tilt enemy shot (silent before) and the menu sounds', () => {
    for (const id of [...LEGACY, 'enemyShot', 'menu.click', 'menu.back', 'menu.move']) {
      expect(SOUND_RECIPES[id], id).toBeDefined();
    }
  });

  it('are well-formed: audible frequencies, short, and never louder than the loudest legacy sound', () => {
    for (const [id, r] of Object.entries(SOUND_RECIPES)) {
      expect(r.parts.length, id).toBeGreaterThan(0);
      for (const p of r.parts) {
        const [seconds, gain, at] = p[0] === 't' ? [p[2], p[4], p[6]] : [p[1], p[2], p[4]];
        expect(seconds, id).toBeGreaterThan(0);
        expect(seconds + at, id).toBeLessThanOrEqual(1.2);
        expect(gain, id).toBeLessThanOrEqual(0.44);
        if (p[0] === 't') expect(Math.min(p[1], p[5] || 20), id).toBeGreaterThanOrEqual(20);
      }
    }
  });

  it('the four gun sounds share one throttle', () => {
    for (const id of ['minigun', 'flame', 'shot', 'laser']) expect(SOUND_RECIPES[id]?.group).toBe('fire');
  });
});

describe('throttle', () => {
  it('lets a request through once its window has passed since the last accepted one', () => {
    const t = new Throttle();
    expect(t.allow('fire', 0.047, 1)).toBe(true);
    expect(t.allow('fire', 0.08, 1.05)).toBe(false);   // a flame 50 ms after a shot
    expect(t.allow('fire', 0.047, 1.05)).toBe(true);
    expect(t.allow('hit', 0.055, 1.05)).toBe(true);    // other keys are separate
  });
});
