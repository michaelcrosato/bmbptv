// Reading the songs' text. Patterns have one token per 16th step and '|' between bars (16 steps each):
//   notes:  'C5! . F5 . . . A5 - - . G5 . A5 . . C6'   a note starts, '.' rests, '-' holds the note before;
//           a suffix '!' accents it, '?' plays it softly, '~' makes it droop; 'C4+E4' strikes two at once
//   rhythm: 'x..o x.X- ....'                          x hit, X accented, o soft, '-' holds, '.' rests (spaces ignored)
// Chords: one symbol per bar, '|' between bars; two in a bar take half each ('Gm7 C7').
import {CHORD_SHAPES, LETTER_CLASSES, MODE_STEPS} from './music-theory.data.ts';
import type {MusicMode} from './music-types.ts';

export const STEPS_PER_BEAT = 4;
export const STEPS_PER_BAR = 16;
const VELOCITY = {plain: 0.8, accent: 1, soft: 0.45} as const;

export interface PatternHit { step: number; len: number; vel: number; notes: readonly number[]; droop: boolean }
export interface ParsedPattern { steps: number; hits: PatternHit[]; problems: string[] }
export interface ChordSpan { step: number; steps: number; classes: readonly number[] }

const mod12 = (n: number): number => ((n % 12) + 12) % 12;
const shift = (sign: string | undefined): number => (sign === '#' ? 1 : sign === 'b' ? -1 : 0);

// A pitch class from a name without an octave: 'C' 0, 'Eb' 3, 'F#' 6. null when it is not one.
export function pitchClass(name: string): number | null {
  const m = /^([A-G])([#b]?)$/.exec(name);
  return m ? mod12((LETTER_CLASSES[m[1] as string] as number) + shift(m[2])) : null;
}

// A MIDI note from a name: 'C4' 60, 'Eb3' 51, 'F#2' 42. null when it is not one.
export function midiNote(name: string): number | null {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!m) return null;
  return (Number(m[3]) + 1) * 12 + (LETTER_CLASSES[m[1] as string] as number) + shift(m[2]);
}

// The pitch classes a song may use: its mode on its tonic, plus any extra notes.
export function scaleClasses(key: string, mode: MusicMode, extra: readonly string[] = []): number[] {
  const tonic = pitchClass(key) ?? 0;
  const out = MODE_STEPS[mode]?.map(s => mod12(tonic + s)) ?? [];
  for (const name of extra) { const pc = pitchClass(name); if (pc !== null && !out.includes(pc)) out.push(pc); }
  return out;
}

// A chord symbol's pitch classes, root first: 'Gm7' [7, 10, 2, 5]. null when the symbol is unknown.
export function chordClasses(symbol: string): number[] | null {
  const m = /^([A-G][#b]?)(.*)$/.exec(symbol);
  const root = m ? pitchClass(m[1] as string) : null, quality = m?.[2] ?? '';
  if (root === null || !Object.hasOwn(CHORD_SHAPES, quality)) return null;
  return (CHORD_SHAPES[quality] as readonly number[]).map(s => mod12(root + s));
}

// A voicing: each pitch class at its first note at or above `low`, lowest first. Struck together (`spread`), two
// notes a semitone apart (an m9's 9th and third, a maj7's seventh and root) are spread an octave, as they rub.
export function voicing(classes: readonly number[], low: number, spread = true): number[] {
  const notes = [...new Set(classes.map(pc => low + mod12(pc - low)))].sort((a, b) => a - b);
  for (let tries = 0; spread && tries < 4; tries++) {
    const i = notes.findIndex((n, j) => j + 1 < notes.length && (notes[j + 1] as number) - n === 1);
    if (i < 0) break;
    notes[i] = (notes[i] as number) + 12;
    notes.sort((a, b) => a - b);
  }
  return notes;
}

// A section's chords, step by step.
export function chordTimeline(text: string, bars: number): {spans: ChordSpan[]; problems: string[]} {
  const spans: ChordSpan[] = [], problems: string[] = [];
  const cells = text.split('|').map(c => c.trim().split(/\s+/).filter(Boolean));
  if (cells.length !== bars) problems.push(`${cells.length} bars of chords for a ${bars}-bar section`);
  cells.forEach((symbols, bar) => {
    if (!symbols.length || STEPS_PER_BAR % symbols.length) problems.push(`bar ${bar + 1}: ${symbols.length} chords`);
    const each = STEPS_PER_BAR / Math.max(1, symbols.length);
    symbols.forEach((symbol, i) => {
      const classes = chordClasses(symbol);
      if (!classes) problems.push(`unknown chord ${symbol}`);
      spans.push({step: bar * STEPS_PER_BAR + Math.round(i * each), steps: Math.round(each), classes: classes ?? []});
    });
  });
  return {spans, problems};
}

function bars(text: string): string[] { return text.split('|'); }

// A notes pattern: each token a 16th step.
export function parseNotes(text: string): ParsedPattern {
  const hits: PatternHit[] = [], problems: string[] = [];
  let step = 0, last: PatternHit | null = null;
  bars(text).forEach((bar, b) => {
    const tokens = bar.trim().split(/\s+/).filter(Boolean);
    if (tokens.length !== STEPS_PER_BAR) problems.push(`bar ${b + 1} has ${tokens.length} steps`);
    for (const token of tokens) {
      if (token === '-') { if (last) last.len++; }
      else if (token === '.') last = null;
      else last = noteHit(token, step, problems, hits);
      step++;
    }
  });
  return {steps: step, hits, problems};
}

function noteHit(token: string, step: number, problems: string[], hits: PatternHit[]): PatternHit | null {
  const m = /^([^!?~]+)([!?~]*)$/.exec(token);
  const notes = (m?.[1] ?? '').split('+').map(midiNote);
  if (!m || notes.some(n => n === null)) { problems.push(`not a note: ${token}`); return null; }
  const marks = m[2] as string;
  const vel = marks.includes('!') ? VELOCITY.accent : marks.includes('?') ? VELOCITY.soft : VELOCITY.plain;
  const hit = {step, len: 1, vel, notes: notes as number[], droop: marks.includes('~')};
  hits.push(hit);
  return hit;
}

// A rhythm pattern: each character a 16th step.
export function parseRhythm(text: string): ParsedPattern {
  const hits: PatternHit[] = [], problems: string[] = [];
  let step = 0, last: PatternHit | null = null;
  bars(text).forEach((bar, b) => {
    const chars = bar.replace(/\s+/g, '');
    if (chars.length !== STEPS_PER_BAR) problems.push(`bar ${b + 1} has ${chars.length} steps`);
    for (const c of chars) {
      if (c === '-') { if (last) last.len++; }
      else if (c === '.') last = null;
      else if (c === 'x' || c === 'X' || c === 'o') {
        last = {step, len: 1, vel: c === 'X' ? VELOCITY.accent : c === 'o' ? VELOCITY.soft : VELOCITY.plain,
          notes: [], droop: false};
        hits.push(last);
      } else problems.push(`not a hit: ${c}`);
      step++;
    }
  });
  return {steps: step, hits, problems};
}
