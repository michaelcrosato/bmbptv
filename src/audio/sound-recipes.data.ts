// Every synthesized sound, as data. A recipe is a list of parts that start together (plus an offset):
//   ['t', freq Hz, seconds, wave, peak gain, slide-to Hz (0: none), offset s]  an oscillator with a quick attack
//   ['h', seconds, gain, low-pass Hz, offset s]                               filtered white noise
// throttle: skip a request that comes sooner than this after the last accepted one of the same `group` (or name).
// crowd: also play the crowd cheer. Ported from the legacy audio.play (and the Paint and Ringfall room sounds).

export type Wave = 'sine' | 'square' | 'sawtooth' | 'triangle';
export type TonePart = readonly ['t', number, number, Wave, number, number, number];
export type HissPart = readonly ['h', number, number, number, number];
export interface SoundRecipe {
  parts: readonly (TonePart | HissPart)[];
  throttle?: number;
  group?: string;
  crowd?: boolean;
}

export const SOUND_RECIPES: Readonly<Record<string, SoundRecipe>> = {
  // Player fire. The four gun sounds share one throttle so rapid fire never becomes a buzz.
  minigun: {throttle: 0.047, group: 'fire', parts: [['t', 88, 0.07, 'sawtooth', 0.13, 46, 0],
    ['h', 0.065, 0.16, 3900, 0], ['t', 165, 0.045, 'square', 0.05, 100, 0]]},
  flame: {throttle: 0.08, group: 'fire', parts: [['h', 0.2, 0.18, 1250, 0], ['t', 61, 0.15, 'sawtooth', 0.07, 39, 0]]},
  shot: {throttle: 0.047, group: 'fire', parts: [['t', 900, 0.055, 'square', 0.07, 160, 0], ['h', 0.035, 0.07, 3600, 0]]},
  laser: {throttle: 0.07, group: 'fire', parts: [['t', 1300, 0.07, 'sawtooth', 0.065, 430, 0]]},
  rocket: {parts: [['t', 110, 0.2, 'sawtooth', 0.13, 35, 0], ['h', 0.14, 0.16, 1400, 0]]},
  // Enemy and boss shots (Tilt). New: the legacy game had no recipe, so they were silent. Kept soft and throttled.
  enemyShot: {throttle: 0.06, parts: [['t', 420, 0.06, 'square', 0.05, 200, 0]]},
  hit: {throttle: 0.055, parts: [['t', 180, 0.04, 'square', 0.07, 55, 0], ['h', 0.04, 0.075, 2400, 0]]},
  boom: {parts: [['h', 0.36, 0.35, 1500, 0], ['t', 95, 0.3, 'sawtooth', 0.2, 28, 0], ['t', 52, 0.4, 'sine', 0.2, 22, 0]]},
  cash: {parts: [['t', 1174, 0.07, 'square', 0.08, 0, 0], ['t', 1568, 0.14, 'square', 0.07, 0, 0.055]]},
  power: {parts: [['t', 392, 0.14, 'square', 0.14, 0, 0], ['t', 494, 0.14, 'square', 0.14, 0, 0.065],
    ['t', 587, 0.14, 'square', 0.14, 0, 0.13], ['t', 784, 0.14, 'square', 0.14, 0, 0.195]]},
  death: {parts: [['h', 0.3, 0.25, 2100, 0], ['t', 330, 0.17, 'sawtooth', 0.16, 0, 0],
    ['t', 260, 0.17, 'sawtooth', 0.16, 0, 0.09], ['t', 165, 0.17, 'sawtooth', 0.16, 0, 0.18],
    ['t', 82, 0.17, 'sawtooth', 0.16, 0, 0.27]]},
  count: {parts: [['t', 660, 0.09, 'square', 0.13, 0, 0]]},
  go: {parts: [['t', 1320, 0.3, 'square', 0.15, 660, 0]]},
  clear: {crowd: true, parts: [['t', 523, 0.24, 'square', 0.13, 0, 0], ['t', 659, 0.24, 'square', 0.13, 0, 0.12],
    ['t', 784, 0.24, 'square', 0.13, 0, 0.24], ['t', 1047, 0.24, 'square', 0.13, 0, 0.36]]},
  warning: {parts: [['t', 330, 0.22, 'sawtooth', 0.1, 500, 0]]},
  shield: {parts: [['t', 1400, 0.22, 'sine', 0.15, 300, 0]]},
  click: {parts: [['t', 600, 0.05, 'square', 0.08, 900, 0]]},
  board: {parts: [['t', 98, 0.25, 'sawtooth', 0.12, 220, 0], ['t', 523, 0.13, 'square', 0.1, 0, 0],
    ['t', 784, 0.13, 'square', 0.1, 0, 0.08], ['t', 1047, 0.13, 'square', 0.1, 0, 0.16]]},
  nuke: {crowd: true, parts: [['h', 0.9, 0.44, 2200, 0], ['t', 190, 0.7, 'sawtooth', 0.26, 23, 0]]},

  // Menus (new): a confirm click, a softer step back, and a tick when the highlight moves.
  'menu.click': {parts: [['t', 600, 0.05, 'square', 0.08, 900, 0]]},
  'menu.back': {parts: [['t', 900, 0.05, 'square', 0.06, 600, 0]]},
  'menu.move': {throttle: 0.03, parts: [['t', 520, 0.03, 'square', 0.035, 0, 0]]},

  // Paint the Town: ink weapons (legacy inkSound).
  'ink.charger': {parts: [['t', 670, 0.1, 'sine', 0.06, 110, 0], ['h', 0.06, 0.035, 700, 0]]},
  'ink.roller': {parts: [['t', 180, 0.1, 'sine', 0.06, 110, 0], ['h', 0.06, 0.035, 700, 0]]},
  ink: {parts: [['t', 320, 0.1, 'sine', 0.06, 110, 0], ['h', 0.06, 0.035, 700, 0]]},

  // Ringfall: its own arsenal (legacy hSound). Its rocket uses 'rocket'.
  'halo.assault': {parts: [['h', 0.045, 0.1, 2200, 0], ['t', 105, 0.065, 'sawtooth', 0.09, 48, 0]]},
  'halo.battle': {parts: [['h', 0.045, 0.1, 2200, 0], ['t', 105, 0.065, 'sawtooth', 0.09, 48, 0]]},
  'halo.magnum': {parts: [['h', 0.06, 0.13, 3300, 0], ['t', 190, 0.12, 'triangle', 0.13, 45, 0]]},
  'halo.needler': {parts: [['t', 1500, 0.09, 'triangle', 0.09, 520, 0], ['t', 2650, 0.04, 'sine', 0.04, 1300, 0]]},
  'halo.plasmaPistol': {parts: [['t', 560, 0.14, 'sawtooth', 0.07, 190, 0], ['t', 980, 0.1, 'sine', 0.08, 390, 0]]},
  'halo.plasmaRifle': {parts: [['t', 560, 0.14, 'sawtooth', 0.07, 190, 0], ['t', 980, 0.1, 'sine', 0.08, 390, 0]]},
  'halo.overcharge': {parts: [['t', 320, 0.35, 'sawtooth', 0.1, 55, 0], ['t', 1500, 0.22, 'sine', 0.09, 180, 0],
    ['h', 0.18, 0.09, 1800, 0]]},
  'halo.shotgun': {parts: [['h', 0.2, 0.2, 2200, 0], ['t', 90, 0.23, 'sawtooth', 0.14, 26, 0]]},
  'halo.sniper': {parts: [['h', 0.1, 0.13, 4900, 0], ['t', 240, 0.18, 'triangle', 0.12, 40, 0]]},
  'halo.sword': {parts: [['h', 0.15, 0.09, 3300, 0], ['t', 950, 0.18, 'triangle', 0.12, 220, 0]]},
  'halo.melee': {parts: [['h', 0.15, 0.09, 3300, 0], ['t', 150, 0.18, 'triangle', 0.12, 60, 0]]},
  'halo.reload': {parts: [['h', 0.035, 0.08, 2800, 0], ['t', 220, 0.05, 'square', 0.04, 120, 0],
    ['h', 0.05, 0.07, 1300, 0.13]]},
};

// The crowd cheer: a wash of noise and eight rising "whoops" at random pitches and times (presentation randomness).
export const CROWD = {
  hiss: ['h', 1.1, 0.13, 950, 0] as HissPart,
  whoops: 8, freq: [480, 790], seconds: [0.3, 0.7], gain: 0.028, slideTo: [900, 1250], offset: [0, 0.4],
} as const;

// Mixing: bus levels, the compressor, ducking under voices and how fast levels move (seconds).
export const MIX = {
  masterScale: 0.58, fxLevel: 0.55, voiceScale: 1.1,
  compressorThreshold: -15, compressorRatio: 5,
  musicDuck: 0.32, fxDuck: 0.85, duckAttack: 0.04, duckRelease: 0.16, fxDuckTime: 0.04, sliderTime: 0.025,
  voiceFade: 0.008,             // a cut line fades out this fast
  voiceTarget: {rms: 0.1, peak: 0.86, maxGain: 5, edge: 0.003}, // loudness evening of the recordings
  lateVoice: 0.25,              // a line whose recording is still loading may start this late, or is skipped
  musicFollow: 2,               // a co-op guest's music jumps to the host's when further apart than this
} as const;
