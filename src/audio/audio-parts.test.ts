import {existsSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {SOUND_RECIPES} from './sound-recipes.data.ts';
import {loopDistance} from './music-player.ts';
import {Throttle} from './synth.ts';
import {evenVoice, joinClips, voiceGain} from './voice-buffers.ts';
import {MUSIC_FILE, VOICE_FILES} from './voice-files.data.ts';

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

describe('music', () => {
  it('a co-op guest measures its distance from the host around the loop', () => {
    expect(loopDistance(347, 1, 348)).toBeCloseTo(2, 9);
    expect(loopDistance(10, 14, 348)).toBe(4);
    expect(loopDistance(0, 348, 348)).toBe(0);
    expect(loopDistance(347, 1, Number.NaN)).toBe(346);  // length not known yet
  });
});

describe('voice recordings', () => {
  it('even out loudness toward RMS 0.10, never past a 0.86 peak or 5x gain', () => {
    const quiet = new Float32Array(1000).map((_, i) => (i % 2 ? 0.01 : -0.01));
    expect(voiceGain([quiet])).toBe(5);
    const loud = new Float32Array(1000).map((_, i) => (i % 2 ? 0.5 : -0.5));
    expect(voiceGain([loud])).toBeCloseTo(0.2, 6);
    const spiky = new Float32Array(1000);
    spiky[10] = 0.9;
    expect(voiceGain([spiky])).toBeCloseTo(0.86 / 0.9, 6);
  });

  it('fade in and out over 3 ms, so lines never click', () => {
    const data = new Float32Array(48000).fill(0.1);
    evenVoice([data], 48000);
    expect(data[0]).toBe(0);
    expect(data[47999]).toBe(0);
    expect(data[72]).toBeCloseTo(0.5 * data[24000]!, 6);
  });

  it('join a cue\'s clips with silence between them', () => {
    const joined = joinClips([new Float32Array([1, 1]), new Float32Array([2]), new Float32Array([3])], 2);
    expect([...joined]).toEqual([1, 1, 0, 0, 2, 0, 0, 3]);
  });

  it('every recording and the music ship with the game', () => {
    for (const id of VOICE_FILES) expect(existsSync(`public/assets/audio/${id}.mp3`), id).toBe(true);
    expect(existsSync(`public/assets/${MUSIC_FILE}`)).toBe(true);
  });
});
