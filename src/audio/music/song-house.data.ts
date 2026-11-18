// "The House Always Wins": the final boss. E minor with a dark flat second (F) and a leading tone (D#), 136 BPM, a
// galloping octave bass under a held organ; about 42 s (A, B, C) after two bars of booms. Layers: 0 the drive
// (kick, hats, bass, organ), 1 The House's next phase (horns, stabs, snare, booms, open hats), 2 its last stand
// (arpeggios, rolls, toms).
import type {SongData} from './music-types.ts';

const NONE = '................';

// The gallop, one bar per chord root.
const RIDE = {
  E: 'E2! . E2 E3 . E2 E2 . E2! . E2 E3 . E2 D3 .', F: 'F2! . F2 F3 . F2 F2 . F2! . F2 F3 . F2 E3 .',
  C: 'C2! . C2 C3 . C2 C2 . C2! . C2 C3 . C2 B2 .', A: 'A1! . A1 A2 . A1 A1 . A1! . A1 A2 . A1 G2 .',
  B: 'B1! . B1 B2 . B1 B1 . B1! . B1 B2 . B1 A2 .', D: 'D2! . D2 D3 . D2 D2 . D2! . D2 D3 . D2 C3 .',
} as const;

export const HOUSE_SONG: SongData = {
  bpm: 136, swing: 0, key: 'E', mode: 'minor', extra: ['F', 'D#'],
  parts: {
    gong: {kind: 'drum', sound: 'boom', layer: 0, level: 0.6},
    organ: {kind: 'chords', sound: 'organ', layer: 0, low: 'E3'},
    bass: {kind: 'notes', sound: 'bass', layer: 0, level: 0.75},
    kick: {kind: 'drum', sound: 'kick', layer: 0},
    hat: {kind: 'drum', sound: 'hat', layer: 0},
    horns: {kind: 'notes', sound: 'brass', layer: 1},
    stab: {kind: 'chords', sound: 'stab', layer: 1, low: 'E4'},
    snare: {kind: 'drum', sound: 'snare', layer: 1},
    boom: {kind: 'drum', sound: 'boom', layer: 1, level: 0.45},
    ohat: {kind: 'drum', sound: 'ohat', layer: 1},
    crash: {kind: 'drum', sound: 'crash', layer: 1},
    arp: {kind: 'arp', sound: 'blip', layer: 2, low: 'E5', span: 2, order: 'up', level: 0.75},
    roll: {kind: 'drum', sound: 'snare', layer: 2, level: 0.8},
    tom: {kind: 'drum', sound: 'tom', layer: 2},
  },
  patterns: {
    introGong: ['X.......X.......', 'X...X...X.X.XXXX'],
    introBass: ['E2! - - - - - - - E2! - - - - - - -', 'B1! - - - B1! - - - B1! - B1! - B1 B1 B1 B1'],
    organ: ['X-------X-------'],
    hornsA: [
      'E4! - - . . . G4 - - . . . B4 - - .', 'C5! - - - - - B4 . A4 - - . . . . .',
      'E4! - - . . . G4 - - . . . B4 - D5 -', 'E5! - - - - - D5 . C5 - - . B4 - - .',
      'A4! - - . . . C5 - - . . . E5 - - .', 'G5! - - - - - E5 . D5 - - . C5 . B4 .',
      'B4! - - . D#5 - - . F#5 - - . A5 - - .', 'B5! - - - - - - - A5 . F#5 . D#5 . B4 .',
    ],
    hornsB: [
      'A4! . . A4 . . C5 . . E5 . . A5 - - .', 'G5 . . E5 . . C5 . . A4 - - - - - .',
      'B4! . . B4 . . E5 . . G5 . . B5 - - .', 'A5 . . G5 . . E5 . . B4 - - - - - .',
      'C5! . . E5 . . G5 . . B5 - - - - - .', 'A5 - - F#5 - - D5 - - A4 - - - - - .',
      'B4! . D#5 . F#5 . A5 . B5 . A5 . F#5 . D#5 .', 'B4! - - - - - - - - - - - . . . .',
    ],
    hornsC: [
      'B5! - - . G5 . E5 . B5 - - . D6 - - .', 'E6! - - . D6 . C6 . B5 - - . G5 - - .',
      'A5! - - . C6 . A5 . E5 - - . G5 - - .', 'F#5! - - . A5 . F#5 . D#5 - - . B4 - - .',
      'B5! - - . G5 . E5 . B5 - - . D6 - - .', 'E6! - - . D6 . C6 . B5 - - . G5 - - .',
      'A5! - - . C6 . A5 . F5 - - . E5 - - .', 'D#5! - - - - - F#5 . A5 - - . B5 - - .',
    ],
    bassA: [RIDE.E, RIDE.F, RIDE.E, RIDE.F, RIDE.A, RIDE.C, RIDE.B, RIDE.B],
    bassB: [RIDE.A, RIDE.A, RIDE.E, RIDE.E, RIDE.C, RIDE.D, RIDE.B, RIDE.B],
    bassC: [RIDE.E, RIDE.C, RIDE.A, RIDE.B, RIDE.E, RIDE.C, RIDE.F, RIDE.B],
    stab: ['X.....X.....X...', 'X.....X.........'],
    kick: ['X...x...X...x...'],
    hat: ['xoxoxoxoxoxoxoxo'],
    snare: [
      '....X.......X...', '....X.......X...', '....X.......X...', '....X.......X..x',
      '....X.......X...', '....X.......X...', '....X.......X...', '....X...x.xxXXXX',
    ],
    boom: ['X...............', NONE],
    ohat: ['..x...x...x...x.'],
    crash: ['X...............', NONE, NONE, NONE, NONE, NONE, NONE, NONE],
    arp: ['xxxxxxxxxxxxxxxx'],
    roll: [NONE, NONE, NONE, 'o.o.o.o.x.x.xxxx'],
    tom: [NONE, '........x..x.x..'],
  },
  sections: {
    intro: {bars: 2, chords: 'Em | B7', play: {gong: 'introGong', bass: 'introBass', organ: 'organ'}},
    A: {bars: 8, chords: 'Em | Fmaj7 | Em | Fmaj7 | Am | Cmaj7 | B7 | B7', play: {horns: 'hornsA', bass: 'bassA',
      organ: 'organ', stab: 'stab', kick: 'kick', hat: 'hat', snare: 'snare', boom: 'boom', ohat: 'ohat',
      crash: 'crash', arp: 'arp', roll: 'roll', tom: 'tom'}},
    B: {bars: 8, chords: 'Am | Am | Em | Em | Cmaj7 | D | B7 | B7', play: {horns: 'hornsB', bass: 'bassB',
      organ: 'organ', stab: 'stab', kick: 'kick', hat: 'hat', snare: 'snare', boom: 'boom', ohat: 'ohat',
      crash: 'crash', arp: 'arp', roll: 'roll', tom: 'tom'}},
    C: {bars: 8, chords: 'Em | Cmaj7 | Am | B7 | Em | Cmaj7 | Fmaj7 | B7', play: {horns: 'hornsC', bass: 'bassC',
      organ: 'organ', stab: 'stab', kick: 'kick', hat: 'hat', snare: 'snare', boom: 'boom', ohat: 'ohat',
      crash: 'crash', arp: 'arp', roll: 'roll', tom: 'tom'}},
  },
  order: ['intro', 'A', 'B', 'C'],
  loopFrom: 1,
};
