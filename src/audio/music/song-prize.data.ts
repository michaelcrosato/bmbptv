// "Grab It All": prize rooms and The Vault. E major, 128 BPM, a 30 s loop after a one-bar sparkle. Bells count the
// money over a plucked bass while a clock ticks and tocks; intensity 1 or more is the hurry (time running out):
// sixteenth ticks, a shaker, glittering arpeggios and a snare roll into each eight bars.
import type {SongData} from './music-types.ts';

const NONE = '................';

export const PRIZE_SONG: SongData = {
  bpm: 128, swing: 0, key: 'E', mode: 'major',
  parts: {
    melody: {kind: 'notes', sound: 'bell', layer: 0},
    bass: {kind: 'notes', sound: 'pluck', layer: 0},
    keys: {kind: 'chords', sound: 'keys', layer: 0, low: 'E4', level: 0.8},
    glitter: {kind: 'arp', sound: 'blip', layer: 1, low: 'E5', span: 2, order: 'updown', level: 0.7},
    tick: {kind: 'drum', sound: 'tick', layer: 0},
    tock: {kind: 'drum', sound: 'tock', layer: 0},
    hurry: {kind: 'drum', sound: 'tick', layer: 1, level: 0.7},
    kick: {kind: 'drum', sound: 'kick', layer: 0, level: 0.8},
    rim: {kind: 'drum', sound: 'rim', layer: 0},
    shaker: {kind: 'drum', sound: 'shaker', layer: 1},
    roll: {kind: 'drum', sound: 'snare', layer: 1, level: 0.8},
    crash: {kind: 'drum', sound: 'crash', layer: 0, level: 0.8},
  },
  patterns: {
    sparkle: ['B4 E5 G#5 B5 E6 G#6 B6! - - - - - - - - -'],
    sparkleCrash: ['X...............'],

    // A: the bells count up and tumble down.
    countA: [
      'E6! . B5 . G#5 . B5 . D#6 - - . C#6 . B5 .', 'G#5 - - . E5 . G#5 . B5 . C#6 . E6 - - .',
      'F#6! . E6 . C#6 . A5 . . . C#6 . E6 . F#6 .', 'D#6 - - . C#6 . B5 . A5 - - . F#5 . D#5 .',
      'E6! . B5 . G#5 . B5 . D#6 - - . C#6 . B5 .', 'G#5 - - . E5 . G#5 . B5 . C#6 . E6 - - .',
      'A5 . C#6 . E6 . G#6! - - . F#6 . E6 . C#6 .', 'B5 - - - - - . . A5 . G#5 . F#5 . D#5 .',
    ],
    // B: longer notes in threes over the turnaround, climbing to the top.
    countB: [
      'C#6 - - E6 - - G#6 - E6 - - C#6 - - A5 -', 'B5 - - D#6 - - F#6 - D#6 - - B5 - - G#5 -',
      'A5 - - C#6 - - E6 - C#6 - - A5 - - F#5 -', 'G#5 - - B5 - - D#6 - E6! - - - - - . .',
      'E6 - - C#6 - - A5 - C#6 - - E6 - - A6 -', 'F#6 - - D#6 - - B5 - D#6 - - F#6 - - B6 -',
      'A6 - - F#6 - - C#6 - B5 - - D#6 - - F#6 -', 'E6! - - - - - - - . . . . . . . .',
    ],
    bassA: [
      'E3! . B3 . E4 . B3 . E3 . B3 . E4 . D#4 .', 'C#3! . G#3 . C#4 . G#3 . C#3 . G#3 . C#4 . B3 .',
      'F#3! . C#4 . F#4 . C#4 . F#3 . C#4 . F#4 . E4 .', 'B2! . F#3 . B3 . F#3 . B2 . F#3 . A3 . D#3 .',
      'E3! . B3 . E4 . B3 . E3 . B3 . E4 . D#4 .', 'C#3! . G#3 . C#4 . G#3 . C#3 . G#3 . C#4 . B3 .',
      'A2! . E3 . A3 . E3 . A2 . E3 . A3 . G#3 .', 'B2! . F#3 . B3 . E3 . B2 . F#3 . A3 . D#3 .',
    ],
    bassB: [
      'A2! . E3 . A3 . E3 . A2 . E3 . A3 . G#3 .', 'G#2! . D#3 . G#3 . D#3 . G#2 . D#3 . G#3 . F#3 .',
      'F#3! . C#4 . F#4 . C#4 . F#3 . C#4 . F#4 . E4 .', 'E3! . B3 . E4 . B3 . E3 . B3 . E4 . D#4 .',
      'A2! . E3 . A3 . E3 . A2 . E3 . A3 . G#3 .', 'G#2! . D#3 . G#3 . D#3 . G#2 . D#3 . G#3 . F#3 .',
      'F#3! . C#4 . F#3 . A3 . B2! . F#3 . A3 . D#3 .', 'E3! . B3 . E4 . B3 . E3 . . . B2 . . .',
    ],
    keys: ['x-------x-------'],
    glitter: ['xxxxxxxxxxxxxxxx'],
    tick: ['x...x...x...x...'],
    tock: ['..x...x...x...x.'],
    hurry: ['.x.x.x.x.x.x.x.x'],
    kick: ['X.......X.......'],
    rim: ['....x.......x...'],
    shaker: ['xoxoxoxoxoxoxoxo'],
    roll: [NONE, NONE, NONE, NONE, NONE, NONE, NONE, 'o.o.o.o.x.x.xxXX'],
    crash: ['X...............', NONE, NONE, NONE, NONE, NONE, NONE, NONE],
  },
  sections: {
    intro: {bars: 1, chords: 'Emaj7', play: {melody: 'sparkle', crash: 'sparkleCrash', keys: 'keys', tick: 'tick',
      tock: 'tock'}},
    A: {bars: 8, chords: 'Emaj7 | C#m7 | F#m7 | B7 | Emaj7 | C#m7 | Amaj7 | B7sus4 B7', play: {melody: 'countA',
      bass: 'bassA', keys: 'keys', glitter: 'glitter', tick: 'tick', tock: 'tock', hurry: 'hurry', kick: 'kick',
      rim: 'rim', shaker: 'shaker', roll: 'roll', crash: 'crash'}},
    B: {bars: 8, chords: 'Amaj7 | G#m7 | F#m7 | Emaj7 | Amaj7 | G#m7 | F#m7 B7 | Emaj7', play: {melody: 'countB',
      bass: 'bassB', keys: 'keys', glitter: 'glitter', tick: 'tick', tock: 'tock', hurry: 'hurry', kick: 'kick',
      rim: 'rim', shaker: 'shaker', roll: 'roll', crash: 'crash'}},
  },
  order: ['intro', 'A', 'B'],
  loopFrom: 1,
};
