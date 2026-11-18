// "On Air": the route rooms. D dorian, 128 BPM, a 60 s loop (A then B, 16 bars each) after a two-bar fanfare that
// plays once when a run starts. Its riff answers the title's hook in the show's key, so the show sounds like itself.
// Layers by intensity: 0 calm (half-time kick, shaker, a soft bass, keys and strings), 1 full (four on the floor,
// claps, the busy bass, horn riffs and stabs, guitar scratch), 2 hot (a pushier kick, open hats, cowbell, toms,
// arpeggios and a second horn a third below).
import type {SongData} from './music-types.ts';

const REST = '. . . . . . . . . . . . . . . .';
const NONE = '................';

// One bar of the calm bass per chord, and of the busy one.
const CALM = {
  Dm9: 'D3! - - . . . D3? . . . A2 . . . C3 .', G9: 'G2! - - . . . G2? . . . D3 . . . F3 .',
  Fmaj7: 'F2! - - . . . F2? . . . C3 . . . E3 .', Em7: 'E2! - - . . . E2? . . . B2 . . . D3 .',
  Am7: 'A2! - - . . . A2? . . . E3 . . . G2 .', A7sus4: 'A2! - - . . . A2? . . . E3 . . . G3 .',
  Cmaj7: 'C3! - - . . . C3? . . . G2 . . . B2 .',
} as const;
const BUSY = {
  Dm9: 'D2! . . D3? . . A2 C3 . . D3 D2? . . C3 .', Dm9b: 'D2! . D3 . . D2 . A2 . C3 . D3 . . F3? E3?',
  G9: 'G2! . . G3? . . D3 F3 . . G3 G2? . . E2 .', Fmaj7: 'F2! . . F3? . . C3 E3 . . F3 F2? . . E2 .',
  Em7: 'E2! . . E3? . . B2 D3 . . E3 E2? . . B2? .', Am7: 'A2! . . A3? . . E3 G3 . . A3 A2? . . C3 .',
  Am7b: 'A2! . A3 . . A2 . E3 . G3 . A3 . . C4? B3?', A7sus4: 'A2! . . A3? . . E3 G3 . . A3 . G3 . E3 .',
  A7walk: 'A2! . A3 . G3 . E3 . D3 . E3 . G3 . A3 .', Cmaj7: 'C3! . . C4? . . G3 B3 . . C4 C3? . . B2 .',
} as const;

export const SHOW_SONG: SongData = {
  bpm: 128, swing: 0.06, key: 'D', mode: 'dorian',
  parts: {
    fanfare: {kind: 'chords', sound: 'stab', layer: 0, low: 'F4'},
    hit: {kind: 'drum', sound: 'kick', layer: 0},
    roll: {kind: 'drum', sound: 'snare', layer: 0},
    ring: {kind: 'drum', sound: 'crash', layer: 0},
    kickCalm: {kind: 'drum', sound: 'kick', layer: 0, upTo: 0, level: 0.85},
    kick: {kind: 'drum', sound: 'kick', layer: 1, upTo: 1},
    kickHot: {kind: 'drum', sound: 'kick', layer: 2},
    shaker: {kind: 'drum', sound: 'shaker', layer: 0, upTo: 0},
    hat: {kind: 'drum', sound: 'hat', layer: 0, upTo: 0, level: 0.8},
    hat16: {kind: 'drum', sound: 'hat', layer: 1},
    snare: {kind: 'drum', sound: 'snare', layer: 1},
    clap: {kind: 'drum', sound: 'clap', layer: 1, level: 0.7},
    crash: {kind: 'drum', sound: 'crash', layer: 1},
    ohat: {kind: 'drum', sound: 'ohat', layer: 2},
    cowbell: {kind: 'drum', sound: 'cowbell', layer: 2, level: 0.7},
    tom: {kind: 'drum', sound: 'tom', layer: 2},
    bassCalm: {kind: 'notes', sound: 'bass', layer: 0, upTo: 0, level: 0.85},
    bass: {kind: 'notes', sound: 'bass', layer: 1},
    keys: {kind: 'chords', sound: 'keys', layer: 0, low: 'D4'},
    pad: {kind: 'chords', sound: 'pad', layer: 0, upTo: 0, low: 'A3'},
    stab: {kind: 'chords', sound: 'stab', layer: 1, low: 'F4'},
    comp: {kind: 'chords', sound: 'scratch', layer: 1, low: 'A4'},
    riff: {kind: 'notes', sound: 'brass', layer: 1},
    riffThirds: {kind: 'notes', sound: 'brass', layer: 2, level: 0.65},
    lead: {kind: 'notes', sound: 'lead', layer: 1},
    arp: {kind: 'arp', sound: 'blip', layer: 2, low: 'D5', span: 2, order: 'updown', level: 0.8},
  },
  patterns: {
    fanfare: ['X..X..X-----X-..', 'X-----..X-------'],
    hit: ['X..X..X.....X...', 'X.......X.......'],
    roll: [NONE, 'o.o.o.o.x.x.xxXX'],
    ring: ['X...............', NONE],

    // The riff: the title's call in D, an answer, then room for the stabs; a climbing variant at the end of A.
    riffA: [
      'D5! . F5 . . . A5! - - . G5 . A5 . . C6!', '- - - . B5 . A5 . G5 - . . F5 . D5 .', REST, REST,
      'C5! . F5 . . . A5! - - . G5 . E5 . . G5!', '- - - . E5 . D5 . B4 - . . . . . .', REST, REST,
      'D5! . F5 . . . A5! - - . G5 . A5 . . C6!', '- - - . B5 . A5 . G5 - . . F5 . D5 .', REST, REST,
      'F5! . A5 . . . C6! - - . B5 . A5 . . E5', '- - - . G5 . E5 . D5 - . . B4 . D5 .',
      'E5! - - - - - . . . . . . . . . .', '. . . . . . . . D5 . E5 . G5 . A5 .',
    ],
    riffAThirds: [
      'A4 . D5 . . . F5 - - . E5 . F5 . . A5', '- - - . G5 . F5 . E5 - . . D5 . B4 .', REST, REST,
      'A4 . D5 . . . F5 - - . E5 . C5 . . E5', '- - - . B4 . B4 . G4 - . . . . . .', REST, REST,
      'A4 . D5 . . . F5 - - . E5 . F5 . . A5', '- - - . G5 . F5 . E5 - . . D5 . B4 .', REST, REST,
      'D5 . F5 . . . A5 - - . G5 . F5 . . C5', '- - - . E5 . B4 . B4 - . . G4 . B4 .',
      'C5 - - - - - . . . . . . . . . .', REST,
    ],
    // B: the square lead takes a turn; the horns rest.
    leadB: [
      '. . A4 . C5 . E5 - - . D5 . C5 . A4 .', 'B4 - - - - - . . . . . . . . . .',
      '. . E5 . G5 . A5 - - . G5 . E5 . D5 .', 'E5 - - - - - . . . . . . . . . .',
      '. . A5 . G5 . F5 . E5 - - . C5 . D5 .', '- - - . B4 . D5 . F5 - - . A5 - - .',
      'G5 - - - - - . . E5 . D5 . . . . .', 'E5 - - - - - - - . . . . . . . .',
      'G5! - - . E5 . G5 . B5 - - . A5 . G5 .', 'A5 - - . F5 . E5 . C5 - - - . . . .',
      '. . B4 . D5 . E5 - - . G5 . B5 - - .', 'A5 - - - - - . . G5 . E5 . . . . .',
      '. . F5 . A5 . C6 - - . A5 . F5 . E5 .', 'D5 - - - - - . . B4 . D5 . F5 . A5 .',
      'G5 - - - - - . . E5 . D5 . B4 . . .', 'A4 - - - - - - - . . . . . . . .',
    ],
    calmA: [CALM.Dm9, CALM.G9, CALM.Dm9, CALM.G9, CALM.Fmaj7, CALM.Em7, CALM.Dm9, CALM.Am7,
      CALM.Dm9, CALM.G9, CALM.Dm9, CALM.G9, CALM.Fmaj7, CALM.Em7, CALM.Fmaj7, CALM.A7sus4],
    calmB: [CALM.Fmaj7, CALM.G9, CALM.Am7, CALM.Am7, CALM.Fmaj7, CALM.G9, CALM.A7sus4, CALM.A7sus4,
      CALM.Cmaj7, CALM.Fmaj7, CALM.Em7, CALM.Am7, CALM.Dm9, CALM.G9, CALM.Em7, CALM.A7sus4],
    busyA: [BUSY.Dm9, BUSY.G9, BUSY.Dm9b, BUSY.G9, BUSY.Fmaj7, BUSY.Em7, BUSY.Dm9, BUSY.Am7,
      BUSY.Dm9, BUSY.G9, BUSY.Dm9b, BUSY.G9, BUSY.Fmaj7, BUSY.Em7, BUSY.Fmaj7, BUSY.A7sus4],
    busyB: [BUSY.Fmaj7, BUSY.G9, BUSY.Am7, BUSY.Am7b, BUSY.Fmaj7, BUSY.G9, BUSY.A7sus4, BUSY.A7walk,
      BUSY.Cmaj7, BUSY.Fmaj7, BUSY.Em7, BUSY.Am7, BUSY.Dm9b, BUSY.G9, BUSY.Em7, BUSY.A7walk],
    keys: ['X-------..x-----', '..x-----..x-----'],
    pad: ['X--------------.'],
    stabA: ['X.........x..x..', '....x.....x.....', '..X..X.X..X-....', 'x.....x.X-..x.X.'],
    stabB: ['X...............', '........X..X.X-.', 'X...............', '........X.x.X.X.'],
    scratch: ['.x.xo.x..x.xo.x.'],
    arp: ['XxxxXxxxXxxxXxxx'],

    kickCalm: ['X.......x.......'],
    kick: ['X...x...X...x...', 'X...x...X...x.x.'],
    kickHot: ['X...x..xX...x...', 'X..xx...X.x.x.x.'],
    shaker: ['..x...x...x..xx.'],
    hat: ['o.x.o.x.o.x.o.x.'],
    hat16: ['xoxoxoxoxoxoxoxo'],
    snare: [
      '....X.......X...', '....X.......X..o', '....X.......X...', '....X......oX...',
      '....X.......X...', '....X.......X..o', '....X.......X...', '....X...o.x.XxXX',
    ],
    clap: ['....x.......x...'],
    ohat: ['..x...x...x...x.'],
    cowbell: ['x.....x...x.....', '..x.....x...x...'],
    tom: [NONE, NONE, NONE, NONE, NONE, NONE, NONE, '........x.x.x.xx'],
    crash: ['X...............', NONE, NONE, NONE, NONE, NONE, NONE, NONE],
  },
  sections: {
    intro: {bars: 2, chords: 'Dm9 | A7sus4', play: {fanfare: 'fanfare', hit: 'hit', roll: 'roll', ring: 'ring'}},
    A: {
      bars: 16,
      chords: 'Dm9 | G9 | Dm9 | G9 | Fmaj7 | Em7 | Dm9 | Am7 | Dm9 | G9 | Dm9 | G9 | Fmaj7 | Em7 | Fmaj7 | A7sus4',
      play: {riff: 'riffA', riffThirds: 'riffAThirds', bassCalm: 'calmA', bass: 'busyA', keys: 'keys', pad: 'pad',
        stab: 'stabA', comp: 'scratch', arp: 'arp', kickCalm: 'kickCalm', kick: 'kick', kickHot: 'kickHot',
        shaker: 'shaker', hat: 'hat', hat16: 'hat16', snare: 'snare', clap: 'clap', ohat: 'ohat', cowbell: 'cowbell',
        tom: 'tom', crash: 'crash'},
    },
    B: {
      bars: 16,
      chords: 'Fmaj7 | G9 | Am7 | Am7 | Fmaj7 | G9 | A7sus4 | A7sus4 | Cmaj7 | Fmaj7 | Em7 | Am7 | Dm9 | G9 | Em7 | A7sus4',
      play: {lead: 'leadB', bassCalm: 'calmB', bass: 'busyB', keys: 'keys', pad: 'pad', stab: 'stabB',
        comp: 'scratch', arp: 'arp', kickCalm: 'kickCalm', kick: 'kick', kickHot: 'kickHot', shaker: 'shaker',
        hat: 'hat', hat16: 'hat16', snare: 'snare', clap: 'clap', ohat: 'ohat', cowbell: 'cowbell', tom: 'tom',
        crash: 'crash'},
    },
  },
  order: ['intro', 'A', 'B'],
  loopFrom: 1,
};
