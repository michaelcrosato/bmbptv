// The songs as data: every one present, readable, in time, in range and in key, with loops of a sensible length and
// every layer holding something.
import {readdirSync, readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import type {MusicSting, MusicTrack} from '../audio-api.ts';
import {stepSeconds} from './music-clock.ts';
import {MUSIC_DRUMS, MUSIC_INSTRUMENTS} from './music-instruments.data.ts';
import {ROOM_TINTS} from './music-mix.data.ts';
import {chordClasses, chordTimeline, scaleClasses, STEPS_PER_BAR} from './music-notation.ts';
import {compileSong, parsePattern, type Score} from './music-score.ts';
import {MUSIC_SONGS, MUSIC_STINGS} from './music-songs.data.ts';
import type {SongData} from './music-types.ts';

const TRACKS: MusicTrack[] = ['title', 'show', 'prize', 'themed', 'house', 'results-win', 'results-lose'];
const STINGS: MusicSting[] = ['bingo', 'secret', 'gift', 'star', 'round-clear'];
const ALL: [string, SongData][] = [...Object.entries(MUSIC_SONGS), ...Object.entries(MUSIC_STINGS)];
const LAYERED: MusicTrack[] = ['show', 'themed', 'house'];

// Every problem with a song's text: patterns that do not read, do not fit their section, name what does not exist.
function songProblems(song: SongData): string[] {
  const out: string[] = [];
  for (const [name, part] of Object.entries(song.parts)) {
    const known = part.kind === 'drum' ? MUSIC_DRUMS[part.sound] : MUSIC_INSTRUMENTS[part.sound];
    if (!known) out.push(`${name}: no ${part.sound}`);
  }
  for (const name of song.order) if (!song.sections[name]) out.push(`no section ${name}`);
  for (const [sname, section] of Object.entries(song.sections)) {
    out.push(...chordTimeline(section.chords, section.bars).problems.map(p => `${sname} chords: ${p}`));
    for (const [pname, patternName] of Object.entries(section.play)) {
      const part = song.parts[pname], lines = song.patterns[patternName];
      if (!part || !lines) { out.push(`${sname}: ${pname} plays ${patternName}, which is missing`); continue; }
      const parsed = parsePattern(part, lines);
      out.push(...parsed.problems.map(p => `${patternName}: ${p}`));
      const bars = parsed.steps / STEPS_PER_BAR;
      if (!Number.isInteger(bars) || section.bars % bars) out.push(`${patternName}: ${bars} bars in ${section.bars}`);
      if (!parsed.hits.length && part.kind !== 'drum') out.push(`${patternName}: empty`);
    }
  }
  return out;
}

function inPlay(song: SongData): Set<string> {
  return new Set(Object.values(song.sections).flatMap(s => Object.keys(s.play)));
}

describe('the songs', () => {
  it('cover every track and every sting', () => {
    expect(Object.keys(MUSIC_SONGS).sort()).toEqual([...TRACKS].sort());
    expect(Object.keys(MUSIC_STINGS).sort()).toEqual([...STINGS].sort());
  });

  it.each(ALL)('%s reads cleanly: every pattern fits its section and names what exists', (_name, song) => {
    expect(songProblems(song)).toEqual([]);
  });

  it.each(ALL)('%s uses every part and every pattern it defines', (_name, song) => {
    expect([...inPlay(song)].sort()).toEqual(Object.keys(song.parts).sort());
    const used = new Set(Object.values(song.sections).flatMap(s => Object.values(s.play)));
    expect([...used].sort()).toEqual(Object.keys(song.patterns).sort());
  });

  it.each(ALL)('%s keeps to its key: every note and chord tone in its scale', (_name, song) => {
    const scale = scaleClasses(song.key, song.mode, song.extra), score = compileSong(song), outside = new Set<string>();
    for (const [s, events] of score.steps.entries()) {
      for (const ev of events) {
        for (const n of ev.notes) if (!scale.includes(n % 12)) outside.add(`${score.parts[ev.part]?.name}@${s}:${n}`);
      }
    }
    for (const section of Object.values(song.sections)) {
      for (const symbol of section.chords.split(/[|\s]+/).filter(Boolean)) {
        for (const pc of chordClasses(symbol) ?? []) if (!scale.includes(pc)) outside.add(symbol);
      }
    }
    expect([...outside]).toEqual([]);
  });

  it.each(ALL)('%s plays every note within its instrument\'s range', (_name, song) => {
    expect(rangeProblems(compileSong(song))).toEqual([]);
  });

  it.each(ALL)('%s loops on a bar line at a tempo for the show', (_name, song) => {
    const score = compileSong(song);
    expect(score.intro % STEPS_PER_BAR).toBe(0);
    expect(score.loop % STEPS_PER_BAR).toBe(0);
    expect(song.bpm).toBeGreaterThanOrEqual(96);
    expect(song.bpm).toBeLessThanOrEqual(140);
    expect(song.swing).toBeGreaterThanOrEqual(0);
    expect(song.swing).toBeLessThanOrEqual(0.3);
  });

  it.each(TRACKS)('%s loops for 30 to 60 seconds, with any intro under 5 s', track => {
    const score = compileSong(MUSIC_SONGS[track]), step = stepSeconds(score.bpm);
    expect(score.loop * step).toBeGreaterThanOrEqual(29.9);
    expect(score.loop * step).toBeLessThanOrEqual(60.1);
    expect(score.intro * step).toBeLessThan(5);
  });

  it.each(LAYERED)('%s: each intensity holds something of its own, and something always plays', track => {
    const parts = Object.values(MUSIC_SONGS[track].parts);
    for (const intensity of [0, 1, 2]) {
      const here = parts.filter(p => p.layer <= intensity && intensity <= (p.upTo ?? 2));
      expect(here.some(p => p.kind === 'drum'), `drums at ${intensity}`).toBe(true);
      expect(here.some(p => p.kind !== 'drum'), `notes at ${intensity}`).toBe(true);
      expect(parts.some(p => p.layer === intensity), `new parts at ${intensity}`).toBe(true);
    }
  });

  it('stings are one bar or less and play once', () => {
    for (const [name, song] of Object.entries(MUSIC_STINGS)) {
      const score = compileSong(song);
      expect(score.loop, name).toBe(0);
      expect(score.intro, name).toBeLessThanOrEqual(STEPS_PER_BAR);
      for (const shift of [-6, 5]) {
        for (const events of compileSong(song, {transpose: shift, tempo: 1}).steps) {
          for (const ev of events) for (const n of ev.notes) expect(n, name).toBeLessThanOrEqual(104);
        }
      }
    }
  });
});

function rangeProblems(score: Score): string[] {
  const out: string[] = [];
  for (const events of score.steps) {
    for (const ev of events) {
      const part = score.parts[ev.part], inst = part && MUSIC_INSTRUMENTS[part.sound];
      if (!inst) continue;
      const [lo, hi] = inst.range;
      for (const n of ev.notes) if (n < lo || n > hi) out.push(`${part.name} (${part.sound}): ${n}`);
    }
  }
  return [...new Set(out)];
}

describe('room tints', () => {
  it('name parts the songs have and sounds the band has, and stay in range', () => {
    for (const [room, tint] of Object.entries(ROOM_TINTS)) {
      const song = room === 'vault' ? MUSIC_SONGS.prize : MUSIC_SONGS.themed;
      for (const [part, sound] of Object.entries(tint.swap ?? {})) {
        expect(song.parts[part], `${room}: ${part}`).toBeDefined();
        expect(MUSIC_INSTRUMENTS[sound], `${room}: ${sound}`).toBeDefined();
      }
      expect(Math.abs(tint.transpose), room).toBeLessThanOrEqual(6);
      expect(song.bpm * tint.tempo, room).toBeLessThanOrEqual(140);
      expect(rangeProblems(compileSong(song, tint)), room).toEqual([]);
    }
  });

  it('cover every themed room and The Vault', () => {
    const rooms = readdirSync('src/rooms', {withFileTypes: true}).filter(d => d.isDirectory() && d.name !== 'kit' &&
      d.name !== 'house').map(d => d.name);
    expect(Object.keys(ROOM_TINTS).sort()).toEqual([...rooms, 'vault'].sort());
  });
});

describe('the music is made in code', () => {
  it('loads no file: nothing in music/ fetches, decodes or names a recording', () => {
    for (const file of readdirSync('src/audio/music').filter(f => !f.endsWith('.test.ts'))) {
      const text = readFileSync(`src/audio/music/${file}`, 'utf8');
      expect(text, file).not.toMatch(/fetch\(|decodeAudioData|new Audio\(|\.(mp3|ogg|wav)\b/);
    }
  });
});
