// The results screen. A win: a two-bar horn fanfare, then an easy 32 s loop in B flat where bells hum the theme's
// rhythm. A loss: a trombone's sorry droop (falling a fifth, then sagging), then a quiet 38 s loop in D minor.
import type {SongData} from './music-types.ts';

const NONE = '................';

// The win loop's bass, one bar per chord.
const WALK = {
  Bbmaj7: 'Bb2! . . . . . F2 . Bb2 . . . A2 . . .', Gm7: 'G2! . . . . . D3 . G2 . . . F2 . . .',
  Cm7: 'C3! . . . . . G2 . C3 . . . Bb2 . . .', F7: 'F2! . . . . . C3 . F2 . . . Eb3 . . .',
  Ebmaj7: 'Eb3! . . . . . Bb2 . Eb3 . . . D3 . . .', F7sus4: 'F2! . . . . . C3 . F2 . . . A2 . . .',
} as const;

export const WIN_SONG: SongData = {
  bpm: 120, swing: 0.1, key: 'Bb', mode: 'major',
  parts: {
    horn: {kind: 'notes', sound: 'brass', layer: 0},
    stab: {kind: 'chords', sound: 'stab', layer: 0, low: 'F4'},
    bell: {kind: 'notes', sound: 'bell', layer: 0, level: 0.8},
    keys: {kind: 'chords', sound: 'keys', layer: 0, low: 'D4'},
    bass: {kind: 'notes', sound: 'bass', layer: 0, level: 0.85},
    kick: {kind: 'drum', sound: 'kick', layer: 0, level: 0.85},
    snare: {kind: 'drum', sound: 'snare', layer: 0},
    clap: {kind: 'drum', sound: 'clap', layer: 0, level: 0.6},
    hat: {kind: 'drum', sound: 'hat', layer: 0, level: 0.8},
    crash: {kind: 'drum', sound: 'crash', layer: 0},
  },
  patterns: {
    fanfare: ['F4! . F4 . Bb4! - - . D5 . F5 . D5 . F5 .', 'Bb5! - - - - - - - - - - - - - - .'],
    fanfareStab: ['X...X-..x.x.x.x.', 'X---------------'],
    fanfareRoll: ['x.x.x.x.xxxxXXXX', NONE],
    fanfareKick: ['X...X...X.x.x.x.', 'X...............'],
    fanfareCrash: [NONE, 'X...............'],
    // The theme's rhythm, at home in B flat.
    tune: [
      'F5! . Bb5 . . . D6! - - . C6 . D6 . . F6', '- - - . D6 . Bb5 . G5 - . . F5 . D5 .',
      '. . Eb5 . G5 . Bb5 - - . G5 . Eb5 . . G5', '- - - . F5 . Eb5 . C5 - . . A4 . . .',
      'F5! . Bb5 . . . D6! - - . C6 . D6 . . F6', '- - - . D6 . Bb5 . G5 - . . F5 . D5 .',
      '. . G5 . Bb5 . D6 . Eb6 - - . D6 . Bb5 .', 'C6 - - - - - . . A5 . . . F5 . . .',
    ],
    hum: [
      'D6 - - - - - . . F5 . A5 . C6 - - .', 'Bb5 - - - - - . . D5 . F5 . A5 - - .',
      'G5 - - - - - . . C5 . Eb5 . G5 - - .', 'A5 - - - - - . . C6 . A5 . F5 - - .',
      'D6 - - - - - . . C6 . Bb5 . A5 - - .', 'Bb5 - - - - - . . A5 . G5 . F5 - - .',
      'G5 - - . Bb5 - - . D6 - - . Eb6 - - .', 'F6 - - - - - - - Eb6 . C6 . A5 . . .',
    ],
    bass: [WALK.Bbmaj7, WALK.Gm7, WALK.Cm7, WALK.F7, WALK.Bbmaj7, WALK.Gm7, WALK.Ebmaj7, WALK.F7sus4],
    keys: ['X-----..x-----..'],
    kick: ['X.....x.X.......'],
    clap: ['....o.......o...'],
    hat: ['o.x.o.x.o.x.o.x.'],
  },
  sections: {
    fanfare: {bars: 2, chords: 'Bb | Bb', play: {horn: 'fanfare', stab: 'fanfareStab', snare: 'fanfareRoll',
      kick: 'fanfareKick', crash: 'fanfareCrash'}},
    A: {bars: 8, chords: 'Bbmaj7 | Gm7 | Cm7 | F7 | Bbmaj7 | Gm7 | Ebmaj7 | F7sus4 F7', play: {bell: 'tune',
      bass: 'bass', keys: 'keys', kick: 'kick', clap: 'clap', hat: 'hat'}},
    A2: {bars: 8, chords: 'Bbmaj7 | Gm7 | Cm7 | F7 | Bbmaj7 | Gm7 | Ebmaj7 | F7sus4 F7', play: {bell: 'hum',
      bass: 'bass', keys: 'keys', kick: 'kick', clap: 'clap', hat: 'hat'}},
  },
  order: ['fanfare', 'A', 'A2'],
  loopFrom: 1,
};

export const LOSE_SONG: SongData = {
  bpm: 100, swing: 0, key: 'D', mode: 'minor', extra: ['C#'],
  parts: {
    bone: {kind: 'notes', sound: 'trombone', layer: 0},
    bell: {kind: 'notes', sound: 'bell', layer: 0, level: 0.7},
    keys: {kind: 'chords', sound: 'keys', layer: 0, low: 'D4', level: 0.8},
    pad: {kind: 'chords', sound: 'pad', layer: 0, low: 'A3'},
    bass: {kind: 'notes', sound: 'softbass', layer: 0, level: 0.8},
    kick: {kind: 'drum', sound: 'kick', layer: 0, level: 0.6},
    rim: {kind: 'drum', sound: 'rim', layer: 0, level: 0.7},
    hat: {kind: 'drum', sound: 'hat', layer: 0, level: 0.6},
  },
  patterns: {
    // "Oh... no... oohhh": down a fifth, a half step up, and a long sag.
    sorry: ['D4! - - - . . A3 - - - - - . . . .', 'Bb3~ - - - - - - - - - - - - - . .'],
    sorryPad: ['X---------------', 'X-------------..'],
    quiet: [
      'A5 - - - - - - - F5 - - - - - - -', 'D5 - - - - - - - . . . . . . . .',
      'Bb5 - - - - - - - G5 - - - F5 - - -', 'E5 - - - - - - - . . . . . . . .',
      'A5 - - - - - - - D6 - - - C6 - - -', 'A5 - - - - - - - F5 - - - - - - -',
      'G5 - - - - - - - Bb5 - - - A5 - - -', 'E5 - - - - - - - C#5 - - - - - - -',
    ],
    quieter: [
      'F5 - - - - - - - . . . . . . . .', 'F5 - - - - - - - D5 - - - - - - -',
      'D5 - - - - - - - . . . . . . . .', 'D5 - - - - - - - E5 - - - - - - -',
      'F5 - - - - - - - A5 - - - - - - -', 'A5 - - - - - - - . . . . . . . .',
      'Bb5 - - - - - - - A5 - - - G5 - - -', 'A5 - - - - - - - . . . . . . . .',
    ],
    bass: [
      'D2 - - - - - - - A2 - - - - - - -', 'Bb1 - - - - - - - F2 - - - - - - -',
      'G2 - - - - - - - D2 - - - - - - -', 'A1 - - - - - - - E2 - - - - - - -',
    ],
    keys: ['x-------x-------'],
    pad: ['X---------------'],
    kick: ['X.........x.....'],
    rim: ['........x.......'],
    hat: ['o...o...o...o...'],
  },
  sections: {
    sting: {bars: 2, chords: 'Dm | Gm', play: {bone: 'sorry', pad: 'sorryPad'}},
    A: {bars: 8, chords: 'Dm | Bbmaj7 | Gm7 | A7sus4 | Dm | Bbmaj7 | Gm7 | A7', play: {bell: 'quiet', bass: 'bass',
      keys: 'keys', pad: 'pad', kick: 'kick', rim: 'rim', hat: 'hat'}},
    B: {bars: 8, chords: 'Dm | Bbmaj7 | Gm7 | A7sus4 | Dm | Bbmaj7 | Gm7 | A7', play: {bell: 'quieter',
      bass: 'bass', keys: 'keys', pad: 'pad', rim: 'rim', hat: 'hat'}},
  },
  order: ['sting', 'A', 'B'],
  loopFrom: 1,
};
