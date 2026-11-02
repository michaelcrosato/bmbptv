import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {HOST_POOLS, VEHICLE_INTROS, VOICE_CLIPS, VOICE_LINES} from './voice.data.ts';

const file = (id: string): string => `public/assets/audio/${id}.mp3`;

// The length as played: decoded by ffmpeg (which drops the encoder's padding), not ffprobe's guess from the header,
// which some versions make up to 0.07 s longer.
const RATE = 48000;
function decodedSeconds(path: string): number | null {
  try {
    const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', path, '-f', 's16le', '-ac', '1', '-ar', String(RATE), '-'],
      {maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore']});
    return pcm.length / 2 / RATE;
  } catch {
    return null;
  }
}
const hasFfmpeg = decodedSeconds(file('announcer/go')) !== null;

describe('the voice clip table', () => {
  it('names a shipped file for every clip', () => {
    for (const id of Object.keys(VOICE_CLIPS)) expect(existsSync(file(id)), id).toBe(true);
  });

  it.skipIf(!hasFfmpeg)('stores each recording\'s length within 0.05 s (measured by decoding it with ffmpeg)', () => {
    for (const [id, clip] of Object.entries(VOICE_CLIPS)) {
      expect(Math.abs((decodedSeconds(file(id)) ?? -1) - clip.seconds), id).toBeLessThan(0.05);
    }
  });

  it('stores each played length in steps: ceil(seconds / rate x 60)', () => {
    for (const [id, clip] of Object.entries(VOICE_CLIPS)) {
      expect(clip.steps, id).toBe(Math.ceil(clip.seconds / clip.rate * 60));
      expect(clip.rate, id).toBe(id.startsWith('voices/') ? 0.94 : 1);
    }
  });

  it('matches the audio side\'s list of recordings to load', () => {
    const text = readFileSync('src/audio/voice-files.data.ts', 'utf8');
    const listed = [...text.matchAll(/'((?:announcer|voices)\/[\w-]+)'/g)].map(m => m[1]).sort();
    expect(listed).toEqual(Object.keys(VOICE_CLIPS).sort());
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
