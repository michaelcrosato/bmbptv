// "Big Money Theme": the show's own tune, for the title. F major, 126 BPM. A two-bar brass fanfare, then the hook
// (A: a rising call that answers itself a third lower), a cooler middle on the square lead with the horns answering
// (B), and the hook again with the full horn section, arpeggios and claps (A2). The loop is A B A2, about 46 s.
import type {SongData} from './music-types.ts';

const REST = '. . . . . . . . . . . . . . . .';
const NONE = '................';

export const TITLE_SONG: SongData = {
  bpm: 126, swing: 0.08, key: 'F', mode: 'major',
  parts: {
    lead: {kind: 'notes', sound: 'brass', layer: 0},
    harmony: {kind: 'notes', sound: 'brass', layer: 0, level: 0.65},
    counter: {kind: 'notes', sound: 'lead', layer: 0},
    bass: {kind: 'notes', sound: 'bass', layer: 0},
    stab: {kind: 'chords', sound: 'stab', layer: 0, low: 'F4'},
    comp: {kind: 'chords', sound: 'scratch', layer: 0, low: 'A4'},
    keys: {kind: 'chords', sound: 'keys', layer: 0, low: 'C4'},
    arp: {kind: 'arp', sound: 'blip', layer: 0, low: 'A5', span: 1, order: 'updown', level: 0.8},
    kick: {kind: 'drum', sound: 'kick', layer: 0},
    snare: {kind: 'drum', sound: 'snare', layer: 0},
    clap: {kind: 'drum', sound: 'clap', layer: 0, level: 0.75},
    hat: {kind: 'drum', sound: 'hat', layer: 0},
    ohat: {kind: 'drum', sound: 'ohat', layer: 0},
    cowbell: {kind: 'drum', sound: 'cowbell', layer: 0, level: 0.7},
    crash: {kind: 'drum', sound: 'crash', layer: 0},
  },
  patterns: {
    // The fanfare: four stabs, a held suspension, and a run up into the hook.
    introStab: ['X..X..X-----X-..', 'X-----..X-------'],
    introKick: ['X..X..X.....X...', 'X.......X.......'],
    introSnare: [NONE, 'o.o.o.o.x.x.xxXX'],
    introCrash: ['X...............', NONE],
    introBass: ['G2! . . G2 . . G2 - - - - - G2! - . .', 'C3! - - - - - . . C2! - - - - - - -'],
    pickup: [REST, '. . . . . . . . . . . . F4 G4 A4 Bb4'],

    // The hook: a call (bars 1-2), the same shape a third lower (3-4), the call again, and home (7-8).
    hook: [
      'C5! . F5 . . . A5! - - . G5 . A5 . . C6!', '- - - . Bb5 . A5 . G5 - . . F5 . D5 .',
      'Bb4 . D5 . . . F5! - - . E5 . F5 . . A5!', '- - - . G5 . F5 . E5 - . . C5 . D5 .',
      'C5! . F5 . . . A5! - - . G5 . A5 . . C6!', '- - - . Bb5 . A5 . G5 - . . F5 . D5 .',
      '. . D6 . C6 . Bb5 . A5 . G5 . . E5 . .', 'F5! - - - - - . . . . . . . . . .',
    ],
    hookThirds: [
      'A4 . D5 . . . F5 - - . E5 . F5 . . A5', '- - - . G5 . F5 . E5 - . . D5 . Bb4 .',
      'G4 . Bb4 . . . D5 - - . C5 . D5 . . F5', '- - - . E5 . D5 . C5 - . . A4 . Bb4 .',
      'A4 . D5 . . . F5 - - . E5 . F5 . . A5', '- - - . G5 . F5 . E5 - . . D5 . Bb4 .',
      '. . Bb5 . A5 . G5 . F5 . E5 . . C5 . .', 'A4 - - - - - . . . . . . . . . .',
    ],
    bassA: [
      'F2! . . F3? . . C3 . F2 . F3 F2? . . A2 .', 'Bb2! . . Bb3? . . F3 . Bb2 . Bb3 Bb2? . . A2 .',
      'G2! . . G3? . . D3 . G2 . G3 G2? . . D3 .', 'C3! . . C4? . . G3 . C3 . Bb2 . G2 . E2 .',
      'F2! . . F3? . . C3 . F2 . F3 F2? . . A2 .', 'Bb2! . . Bb3? . . F3 . Bb2 . Bb3 Bb2? . . A2 .',
      'G2! . . G3? . . D3 . C3! . . C4? . G2 . E2', 'F2! . . F3? . . C3 . F2 . A2 . C3 . E3 .',
    ],
    bassA2: [
      'F2! . . F3? . . C3 . F2 . F3 F2? . . A2 .', 'Bb2! . . Bb3? . . F3 . Bb2 . Bb3 Bb2? . . A2 .',
      'G2! . . G3? . . D3 . G2 . G3 G2? . . D3 .', 'C3! . . C4? . . G3 . C3 . Bb2 . G2 . E2 .',
      'F2! . . F3? . . C3 . F2 . F3 F2? . . A2 .', 'Bb2! . . Bb3? . . F3 . Bb2 . Bb3 Bb2? . . A2 .',
      'G2! . . G3? . . D3 . C3! . . C4? . G2 . E2', 'F2! . . F3? . . C3 . F2 . F3 . C3 . E2 .',
    ],
    scratch: ['.x.xo.x..x.xo.x.'],
    stabA2: ['X.....x...x.....', '....X-....x..x..'],

    // The middle: the square lead asks, the horns answer in the gaps.
    middle: [
      'D5 . . F5 . . A5! - - - - - G5 . F5 .', 'E5? . F5 - - - - - . . . . . . . .',
      'C5 . . E5 . . G5! - - - - - F5 . E5 .', 'D5 - - - - - - - . . . . . . . .',
      'Bb4 . . D5 . . F5! - - - - - E5 . D5 .', 'C5 - - - E5 - - - D5 - - - F5 - - -',
      'G5! - - - - - F5 . G5 . A5 - - . Bb5 .', 'C6! - - - - - - - Bb5 . G5 . E5 . . .',
    ],
    stabB: ['X...............', '........X..X.X-.'],
    keysB: ['x---------x-----', '..x-------......'],
    bassB: [
      'D3! . . . D3 . A2 . . . D3 . C3 . A2 .', 'Bb2! . . . Bb2 . F2 . . . Bb2 . A2 . F2 .',
      'A2! . . . A2 . E3 . . . A2 . G2 . E2 .', 'D3! . . . D3 . A2 . . . C3 . D3 . F3 .',
      'G2! . . . G2 . D3 . . . G2 . F2 . D2 .', 'A2! . . . E3 . A2 . Bb2! . . . F3 . Bb2 .',
      'G2! . . . G2 . D3 . . . G2 . Bb2 . A2 .', 'C3! - - . C3 . G2 . C3! . . . Bb2 . E2 .',
    ],
    arp16: ['XxxxXxxxXxxxXxxx'],

    kick4: ['X...x...X...x...', 'X...x...X...x.x.'],
    kickB: ['X.....x...X..x..', 'X..x..x...X.....'],
    snareA: [
      '....X.......X...', '....X.......X..o', '....X.......X...', '....X......oX...',
      '....X.......X...', '....X.......X..o', '....X.......X...', '....X...o.x.XxXX',
    ],
    snareB: [
      '....X.......X...', '....X..o.o..X...', '....X.......X...', '....X..o.o..X..o',
      '....X.......X...', '....X..o.o..X...', '....X.......X...', '....X...x.x.xxXX',
    ],
    clap: ['....x.......x...'],
    hat16: ['xoxoxoxoxoxoxoxo'],
    hat8: ['x.x.x.x.x.x.x.x.'],
    ohat: ['..x...x...x...x.'],
    bellB: ['......x.......x.', '..x.......x.....'],
    crash8: ['X...............', NONE, NONE, NONE, NONE, NONE, NONE, NONE],
  },
  sections: {
    intro: {bars: 2, chords: 'Gm7 | C7sus4 C7', play: {stab: 'introStab', kick: 'introKick', snare: 'introSnare',
      crash: 'introCrash', bass: 'introBass', lead: 'pickup'}},
    A: {bars: 8, chords: 'F6 | Bb6 | Gm7 | C9 | F6 | Bb6 | Gm7 C7 | F6', play: {lead: 'hook', bass: 'bassA',
      comp: 'scratch', kick: 'kick4', snare: 'snareA', hat: 'hat16', crash: 'crash8'}},
    B: {bars: 8, chords: 'Dm7 | Bbmaj7 | Am7 | Dm7 | Gm7 | Am7 Bbmaj7 | Gm7 | C7sus4 C7', play: {counter: 'middle',
      bass: 'bassB', stab: 'stabB', keys: 'keysB', kick: 'kickB', snare: 'snareB', clap: 'clap', hat: 'hat8',
      ohat: 'ohat', cowbell: 'bellB', crash: 'crash8'}},
    A2: {bars: 8, chords: 'F6 | Bb6 | Gm7 | C9 | F6 | Bb6 | Gm7 C7 | F6', play: {lead: 'hook', harmony: 'hookThirds',
      bass: 'bassA2', stab: 'stabA2', comp: 'scratch', arp: 'arp16', kick: 'kick4', snare: 'snareA', clap: 'clap',
      hat: 'hat16', ohat: 'ohat', crash: 'crash8'}},
  },
  order: ['intro', 'A', 'B', 'A2'],
  loopFrom: 1,
};
