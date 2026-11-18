// The host's lines are timed by their clip table: each line shows for as long as its recording once played (the
// recordings are gone since November 2026, plan D3; the timing stays, so the show's pacing and old replays don't
// change).
import {describe, expect, it} from 'vitest';
import {HOST_POOLS, VEHICLE_INTROS, VOICE_CLIPS, VOICE_LINES} from './voice.data.ts';

describe('the voice clip table', () => {
  it('stores each played length in steps: ceil(seconds / rate x 60)', () => {
    for (const [id, clip] of Object.entries(VOICE_CLIPS)) {
      expect(clip.steps, id).toBe(Math.ceil(clip.seconds / clip.rate * 60));
      expect(clip.rate, id).toBe(id.startsWith('voices/') ? 0.94 : 1);
    }
  });

  it('builds every line and pool from known clips and lines, and uses every clip', () => {
    const used = new Set<string>();
    for (const [name, line] of Object.entries(VOICE_LINES)) {
      expect(line.variants.length, name).toBeGreaterThan(0);
      for (const id of line.variants.flat()) {
        expect(VOICE_CLIPS[id], `${name}: ${id}`).toBeDefined();
        used.add(id);
      }
    }
    expect([...used].sort()).toEqual(Object.keys(VOICE_CLIPS).sort());
    for (const key of [...Object.values(HOST_POOLS).flat(), ...Object.values(VEHICLE_INTROS)]) {
      expect(VOICE_LINES[key], key).toBeDefined();
    }
  });
});
