// The music's clock maths, on the AudioContext's time: steps to seconds, the swing, the loop, which steps fall in the
// look-ahead window, where a song is, and when a change of song should land. Pure functions, tested without a
// browser. "Absolute" steps count from a song's start without wrapping; the score step is what they play.
import {STEPS_PER_BAR, STEPS_PER_BEAT} from './music-notation.ts';

const EPSILON = 1e-9;

// Seconds per 16th step.
export function stepSeconds(bpm: number): number { return 60 / bpm / STEPS_PER_BEAT; }

// The score step absolute step `k` plays: the intro once, then the loop again and again. -1 before the start, and
// past the end of a song that plays once.
export function scoreStep(k: number, intro: number, loop: number): number {
  if (k < 0) return -1;
  if (k < intro) return k;
  if (loop <= 0) return -1;
  return intro + ((k - intro) % loop);
}

// When absolute step `k` sounds, for a song whose step 0 is at t0: the off-16ths come late by the swing.
export function stepTime(t0: number, k: number, step: number, swing: number): number {
  return t0 + (k + (k % 2 !== 0 ? swing : 0)) * step;
}

// The first absolute step at or after `seconds` into a song.
export function stepAfter(seconds: number, step: number): number { return Math.ceil(seconds / step - EPSILON); }

export interface StepWindow { from: number; to: number }

// The steps to schedule now: from `next` (or, after a stall, the first step not yet more than `late` seconds gone) up
// to, not including, the first step at or after `horizon`.
export function dueSteps(next: number, t0: number, step: number, swing: number, now: number, horizon: number,
  late: number): StepWindow {
  const from = Math.max(next, stepAfter(now - late - t0, step));
  let to = from;
  while (stepTime(t0, to, step, swing) < horizon && to - from < 256) to++;
  return {from, to};
}

// Seconds into a song `elapsed` seconds after its start: through the intro, then around the loop.
export function songSeconds(elapsed: number, intro: number, loop: number): number {
  if (elapsed < intro) return Math.max(0, elapsed);
  if (loop <= 0) return intro;
  return intro + ((elapsed - intro) % loop);
}

// Seconds between two places in a song, measured around the loop when both are in it (the last second of the loop
// and its first are one second apart).
export function songDistance(a: number, b: number, intro: number, loop: number): number {
  const gap = Math.abs(a - b);
  if (loop <= 0 || a < intro || b < intro) return gap;
  const around = gap % loop;
  return Math.min(around, loop - around);
}

// The next line of a grid `every` seconds wide that started at t0, at or after `now`.
export function nextLine(t0: number, now: number, every: number): number {
  return t0 + Math.max(0, Math.ceil((now - t0) / every - EPSILON)) * every;
}

// When a change of song lands: the next bar line of the song playing when it comes within `wait` seconds, else its
// next beat (a slow bar would keep the new room waiting).
export function changeTime(t0: number, now: number, step: number, wait: number): number {
  const bar = nextLine(t0, now, STEPS_PER_BAR * step);
  return bar - now <= wait ? bar : nextLine(t0, now, STEPS_PER_BEAT * step);
}
