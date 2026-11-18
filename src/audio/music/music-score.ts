// A song compiled for playing: every hit of every part placed on the song's grid of 16th steps, with its notes worked
// out (chords voiced, arpeggios walked, a room's tint applied). The intro plays once, then the loop again and again.
import {chordTimeline, midiNote, parseNotes, parseRhythm, pitchClass, STEPS_PER_BAR, voicing, type ChordSpan,
  type ParsedPattern, type PatternHit} from './music-notation.ts';
import type {MusicPart, MusicSection, MusicTint, PartKind, SongData} from './music-types.ts';

export interface ScoreEvent { part: number; notes: readonly number[]; len: number; vel: number; droop: boolean }
export interface ScorePart { name: string; kind: PartKind; sound: string; layer: number; upTo: number; level: number }
export interface Score {
  bpm: number;
  swing: number;
  tonic: number;                                  // the key's pitch class, after any transposing
  intro: number;                                  // steps that play once
  loop: number;                                   // steps that repeat after them (0: the song plays once)
  parts: readonly ScorePart[];
  steps: readonly (readonly ScoreEvent[])[];      // what starts on each step
}

const NO_TINT: MusicTint = {transpose: 0, tempo: 1};

// Arpeggios count their notes from each chord change.
class ArpWalk {
  private span: ChordSpan | null = null;
  private count = 0;
  next(span: ChordSpan): number {
    if (span !== this.span) { this.span = span; this.count = 0; }
    return this.count++;
  }
}

function chordAt(spans: readonly ChordSpan[], step: number): ChordSpan | null {
  for (const s of spans) if (step >= s.step && step < s.step + s.steps) return s;
  return null;
}

// The notes an arpeggio walks through: the chord's voicing over `span` octaves, in its order.
export function arpLadder(classes: readonly number[], low: number, span: number, order: MusicPart['order']): number[] {
  const base = voicing(classes, low, false), up: number[] = [];
  for (let o = 0; o < span; o++) for (const n of base) up.push(n + 12 * o);
  if (order === 'down') return up.reverse();
  if (order === 'updown') return [...up, ...up.slice(1, -1).reverse()];
  return up;
}

// A part's pattern, read as notes or as a rhythm.
export function parsePattern(part: MusicPart, lines: readonly string[]): ParsedPattern {
  const text = lines.join('|');
  return part.kind === 'notes' ? parseNotes(text) : parseRhythm(text);
}

function hitNotes(part: MusicPart, hit: PatternHit, span: ChordSpan | null, walk: ArpWalk): readonly number[] {
  if (part.kind === 'notes') return hit.notes;
  if (part.kind === 'drum' || !span) return [];
  const low = midiNote(part.low ?? 'C4') ?? 60;
  if (part.kind === 'chords') return voicing(span.classes, low);
  const ladder = arpLadder(span.classes, low, part.span ?? 2, part.order);
  return ladder.length ? [ladder[walk.next(span) % ladder.length] as number] : [];
}

function placeSection(song: SongData, section: MusicSection, at: number, steps: ScoreEvent[][], transpose: number,
  index: ReadonlyMap<string, number>): void {
  const length = section.bars * STEPS_PER_BAR, {spans} = chordTimeline(section.chords, section.bars);
  for (const [name, patternName] of Object.entries(section.play)) {
    const part = song.parts[name], lines = song.patterns[patternName], p = index.get(name);
    if (!part || !lines || p === undefined) continue;
    const parsed = parsePattern(part, lines), walk = new ArpWalk();
    if (!parsed.steps) continue;
    for (let rep = 0; rep * parsed.steps < length; rep++) {
      for (const hit of parsed.hits) {
        const local = rep * parsed.steps + hit.step;
        if (local >= length) break;
        const notes = hitNotes(part, hit, chordAt(spans, local), walk).map(n => n + transpose);
        if (part.kind !== 'drum' && !notes.length) continue;
        steps[at + local]?.push({part: p, notes, len: hit.len, vel: hit.vel, droop: hit.droop});
      }
    }
  }
}

export function compileSong(song: SongData, tint: MusicTint = NO_TINT): Score {
  const names = Object.keys(song.parts), index = new Map(names.map((n, i) => [n, i]));
  const parts: ScorePart[] = names.map(name => {
    const p = song.parts[name] as MusicPart;
    return {name, kind: p.kind, sound: tint.swap?.[name] ?? p.sound, layer: p.layer, upTo: p.upTo ?? 2,
      level: p.level ?? 1};
  });
  const sections = song.order.map(name => song.sections[name]);
  const total = sections.reduce((n, s) => n + (s ? s.bars * STEPS_PER_BAR : 0), 0);
  const steps: ScoreEvent[][] = Array.from({length: total}, () => []);
  let at = 0, intro = -1;
  sections.forEach((section, i) => {
    if (i === song.loopFrom) intro = at;
    if (!section) return;
    placeSection(song, section, at, steps, tint.transpose, index);
    at += section.bars * STEPS_PER_BAR;
  });
  if (intro < 0) intro = total;
  const tonic = ((pitchClass(song.key) ?? 0) + tint.transpose + 120) % 12;
  return {bpm: song.bpm * tint.tempo, swing: song.swing, tonic, intro, loop: total - intro, parts, steps};
}
