// The band: pitched instruments (see MusicInstrument in music-types.ts) and the drum kit (layers of tones and noise).
// Levels are per oscillator; a chord sums its notes. The song data says which part plays which.
import type {DrumSound, MusicInstrument} from './music-types.ts';

export const MUSIC_INSTRUMENTS: Readonly<Record<string, MusicInstrument>> = {
  // The horn section's lead: two saws a few cents apart, the filter opening on every note ("bwah").
  brass: {wave: 'sawtooth', detune: 9, attack: 0.025, decay: 0.2, sustain: 0.62, release: 0.09, gain: 0.15,
    cutoff: 1250, q: 1.1, sweep: 2300, echo: 0.12, vibrato: 10, range: [50, 91]},
  // Brass stabs: short, bright chords with a snap.
  stab: {wave: 'sawtooth', detune: 14, attack: 0.006, decay: 0.15, sustain: 0.3, release: 0.08, gain: 0.055,
    cutoff: 1500, q: 1, sweep: 3000, echo: 0.16, range: [48, 89]},
  // The funk bass: one saw through a resonant filter that snaps shut.
  bass: {wave: 'sawtooth', attack: 0.004, decay: 0.15, sustain: 0.45, release: 0.05, gain: 0.2, cutoff: 380, q: 5,
    sweep: 1300, range: [28, 64]},
  // A rounder bass for the gentle songs.
  softbass: {wave: 'triangle', attack: 0.008, decay: 0.35, sustain: 0.55, release: 0.12, gain: 0.2, cutoff: 900,
    range: [28, 62]},
  // A plucked, pizzicato bass that bounces (the prize rooms).
  pluck: {wave: 'triangle', attack: 0.003, decay: 0.2, sustain: 0, release: 0.08, gain: 0.22, cutoff: 2400,
    range: [36, 76]},
  // The square lead: a reedy synth "sax".
  lead: {wave: 'square', attack: 0.012, decay: 0.2, sustain: 0.55, release: 0.1, gain: 0.07, cutoff: 2800, q: 0.7,
    sweep: 1400, echo: 0.24, vibrato: 9, range: [52, 96]},
  // A buzzier saw lead (Ringfall's).
  saw: {wave: 'sawtooth', detune: 6, attack: 0.01, decay: 0.2, sustain: 0.6, release: 0.1, gain: 0.065, cutoff: 2600,
    q: 1.4, sweep: 1600, echo: 0.24, vibrato: 12, range: [52, 96]},
  // Arpeggio blips.
  blip: {wave: 'square', attack: 0.002, decay: 0.07, sustain: 0, release: 0.04, gain: 0.045, cutoff: 3600,
    echo: 0.3, range: [55, 100]},
  // Bells: a triangle and its octave, ringing out.
  bell: {wave: 'triangle', detune: 1200, attack: 0.002, decay: 0.5, sustain: 0, release: 0.3, gain: 0.1,
    cutoff: 9000, echo: 0.32, range: [60, 102]},
  // Electric-piano keys for the chords.
  keys: {wave: 'triangle', detune: 7, attack: 0.008, decay: 0.8, sustain: 0.32, release: 0.22, gain: 0.026,
    cutoff: 2400, echo: 0.1, range: [48, 86]},
  // A funk guitar's scratch: very short square chords through a resonant filter.
  scratch: {wave: 'square', attack: 0.002, decay: 0.05, sustain: 0, release: 0.03, gain: 0.028, cutoff: 2100, q: 4,
    range: [52, 91]},
  // Strings: slow saws, filtered dark.
  pad: {wave: 'sawtooth', detune: 12, attack: 0.35, decay: 0.6, sustain: 0.75, release: 0.6, gain: 0.019,
    cutoff: 1100, echo: 0.15, range: [43, 86]},
  // The House's organ: squares an octave apart, dark.
  organ: {wave: 'square', detune: 1200, attack: 0.02, decay: 0.3, sustain: 0.8, release: 0.12, gain: 0.016,
    cutoff: 1500, range: [40, 88]},
  // A trombone: a slow-opening saw that can droop.
  trombone: {wave: 'sawtooth', attack: 0.05, decay: 0.25, sustain: 0.75, release: 0.16, gain: 0.1, cutoff: 650,
    q: 1.5, sweep: 900, vibrato: 28, droop: -3, range: [38, 70]},
};

export const MUSIC_DRUMS: Readonly<Record<string, DrumSound>> = {
  kick: [{src: 'sine', freq: 150, to: 47, slide: 0.07, decay: 0.32, gain: 0.23},
    {src: 'noise', freq: 2400, filter: 'lowpass', decay: 0.014, gain: 0.12}],
  snare: [{src: 'noise', freq: 2100, filter: 'bandpass', q: 0.8, decay: 0.15, gain: 0.36},
    {src: 'triangle', freq: 205, to: 168, slide: 0.05, decay: 0.08, gain: 0.22}],
  clap: [{src: 'noise', freq: 1250, filter: 'bandpass', q: 1.4, decay: 0.12, gain: 0.55, claps: 3}],
  rim: [{src: 'triangle', freq: 1650, decay: 0.025, gain: 0.07},
    {src: 'noise', freq: 3100, filter: 'bandpass', q: 2, decay: 0.02, gain: 0.07}],
  hat: [{src: 'noise', freq: 8000, filter: 'highpass', decay: 0.035, gain: 0.13}],
  ohat: [{src: 'noise', freq: 6800, filter: 'highpass', decay: 0.24, gain: 0.07}],
  shaker: [{src: 'noise', freq: 5600, filter: 'bandpass', q: 1.2, decay: 0.05, gain: 0.14}],
  tom: [{src: 'sine', freq: 210, to: 118, slide: 0.16, decay: 0.24, gain: 0.28}],
  cowbell: [{src: 'square', freq: 562, filter: 'bandpass', cut: 900, q: 2, decay: 0.09, gain: 0.12},
    {src: 'square', freq: 845, filter: 'bandpass', cut: 900, q: 2, decay: 0.07, gain: 0.09}],
  tick: [{src: 'square', freq: 2350, filter: 'highpass', cut: 1800, decay: 0.018, gain: 0.04},
    {src: 'noise', freq: 6000, filter: 'highpass', decay: 0.01, gain: 0.04}],
  tock: [{src: 'square', freq: 1480, filter: 'highpass', cut: 1100, decay: 0.022, gain: 0.04}],
  crash: [{src: 'noise', freq: 4200, filter: 'highpass', decay: 1.1, gain: 0.09}],
  boom: [{src: 'sine', freq: 95, to: 52, slide: 0.35, decay: 0.9, gain: 0.34},
    {src: 'noise', freq: 900, filter: 'lowpass', decay: 0.25, gain: 0.08}],
};
