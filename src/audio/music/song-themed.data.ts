// "Change of Scenery": the themed rooms. G minor, 122 BPM with a lazy swing, a broken beat instead of the show's four
// on the floor, about 47 s (A, A2, B). Each room tints it (music-mix.data.ts): its own key, tempo and lead sound.
// Layers: 0 the groove (kick, rim, hats, bass, keys), 1 adds the snare, the lead and the horns' answers, 2 adds open
// hats, toms and arpeggios.
import type {SongData} from './music-types.ts';

const NONE = '................';

// One bar of bass per chord, two shapes each (the second a little busier).
const BASS = {
  Gm9: 'G2! . . G2 . . Bb2 . C3 . . D3 . F3? D3 .', Gm9b: 'G2! . G3 . . G2 . F2 . . G2 . Bb2 . A2 .',
  Eb: 'Eb2! . . Eb2 . . G2 . Bb2 . . D3 . Eb3? D3 .', Ebb: 'Eb2! . Eb3 . . Eb2 . D2 . . Eb2 . G2 . F2 .',
  Cm9: 'C2! . . C2 . . Eb2 . G2 . . Bb2 . C3? Bb2 .', Cm9b: 'C2! . C3 . . C2 . Bb1 . . C2 . Eb2 . D2 .',
  D7sus4: 'D2! . . D2 . . A2 . C3 . . D3 . . A2 .', D7: 'D2! . . D3 . . F#2 . A2 . . C3 . F#2? D2 .',
  F6: 'F2! . . F2 . . A2 . C3 . . D3 . F3? C3 .', Dm7: 'D2! . . D2 . . F2 . A2 . . C3 . D3? A2 .',
  Am7b5: 'A2! . . A2 . . C3 . Eb3 . . G2 . . Eb2 .',
} as const;

export const THEMED_SONG: SongData = {
  bpm: 122, swing: 0.14, key: 'G', mode: 'minor', extra: ['F#'],
  parts: {
    lead: {kind: 'notes', sound: 'lead', layer: 1},
    answer: {kind: 'chords', sound: 'stab', layer: 1, low: 'Eb4'},
    comp: {kind: 'chords', sound: 'keys', layer: 0, low: 'D4'},
    bass: {kind: 'notes', sound: 'bass', layer: 0},
    arp: {kind: 'arp', sound: 'blip', layer: 2, low: 'G5', span: 1, order: 'updown', level: 0.8},
    kick: {kind: 'drum', sound: 'kick', layer: 0},
    rim: {kind: 'drum', sound: 'rim', layer: 0, upTo: 0},
    snare: {kind: 'drum', sound: 'snare', layer: 1},
    hat: {kind: 'drum', sound: 'hat', layer: 0},
    ohat: {kind: 'drum', sound: 'ohat', layer: 2},
    tom: {kind: 'drum', sound: 'tom', layer: 2},
    crash: {kind: 'drum', sound: 'crash', layer: 1},
  },
  patterns: {
    // A: a sax line that takes its time.
    leadA: [
      '. . . . . . D5 . F5 . G5 - - . F5 .', 'D5 - - . Bb4 . C5 . D5 - - - - - . .',
      '. . . . . . G5 . Bb5 . D6 - - . C6 .', 'Bb5 - - . G5 . F5 . G5 - - - - - . .',
      '. . . . . . Eb5 . G5 . Bb5 - - . A5 .', 'G5 - - . Eb5 . D5 . C5 - - - . . . .',
      '. . D5 . G5 . A5 - - - C6 - - . A5 .', 'F#5! - - - - - - - . . A4 . C5 . D5 .',
    ],
    // A2: the same harmony, livelier.
    leadA2: [
      'G5! . . F5 . D5 . F5 . G5 . Bb5 - - . .', 'A5 . G5 . F5 . D5 - - - . . . . . .',
      'G5! . . F5 . Eb5 . F5 . G5 . Bb5 - - . .', 'D6 . C6 . Bb5 . G5 - - - . . . . . .',
      'Eb6! - - D6 . C6 . Bb5 - - . G5 . Bb5 . .', 'A5 - - G5 . Eb5 . D5 - - - . . . . .',
      'C5 . D5 . G5 . A5 . C6 . A5 . G5 . D5 .', 'F#5 - - . A5 . C6 - - . A5 - F#5 - D5 -',
    ],
    // B: up to the relative major and back through the dark turn.
    leadB: [
      'Bb5 - - - - - G5 . Bb5 . C6 . D6 - - .', 'C6 - - - - - A5 . F5 - - . . . . .',
      'F5 . A5 . C6 - - . A5 . F5 . D5 - - .', 'Bb4 - - - - - - - . . . . . . . .',
      'G5 . Bb5 . D6 - - . Eb6 . D6 . Bb5 - - .', 'A5 - - . C6 - - . D6 - - . F6 - - .',
      'Eb6 - - . C6 . A5 . G5 - - . Eb5 . . .', 'F#5 - - - - - . . . . . . . . . .',
    ],
    bassA: [BASS.Gm9, BASS.Gm9b, BASS.Eb, BASS.Ebb, BASS.Cm9, BASS.Cm9b, BASS.D7sus4, BASS.D7],
    bassB: [BASS.Eb, BASS.F6, BASS.Dm7, BASS.Gm9b, BASS.Eb, BASS.F6, BASS.Am7b5, BASS.D7],
    comp: ['X--...x-..x-....'],
    answer: ['x.........x.....', '....x.....x..x..'],
    arp: ['xxx.xxx.xxx.xxx.'],
    kick: ['X.....x...X..x..', 'X.x...x...X.....'],
    rim: ['....x.......x...'],
    snare: [
      '....X.......X...', '....X..o....X..o', '....X.......X...', '....X..o....X.o.',
      '....X.......X...', '....X..o....X..o', '....X.......X...', '....X..o.o.oXxXX',
    ],
    hat: ['x.xox.xox.xox.xo'],
    ohat: ['......x.......x.'],
    tom: [NONE, NONE, NONE, NONE, NONE, NONE, NONE, '........x.x.x.x.'],
    crash: ['X...............', NONE, NONE, NONE, NONE, NONE, NONE, NONE],
  },
  sections: {
    A: {bars: 8, chords: 'Gm9 | Gm9 | Ebmaj7 | Ebmaj7 | Cm9 | Cm9 | D7sus4 | D7', play: {lead: 'leadA',
      bass: 'bassA', comp: 'comp', answer: 'answer', arp: 'arp', kick: 'kick', rim: 'rim', snare: 'snare', hat: 'hat',
      ohat: 'ohat', tom: 'tom', crash: 'crash'}},
    A2: {bars: 8, chords: 'Gm9 | Gm9 | Ebmaj7 | Ebmaj7 | Cm9 | Cm9 | D7sus4 | D7', play: {lead: 'leadA2',
      bass: 'bassA', comp: 'comp', answer: 'answer', arp: 'arp', kick: 'kick', rim: 'rim', snare: 'snare', hat: 'hat',
      ohat: 'ohat', tom: 'tom', crash: 'crash'}},
    B: {bars: 8, chords: 'Ebmaj7 | F6 | Dm7 | Gm9 | Ebmaj7 | F6 | Am7b5 | D7', play: {lead: 'leadB', bass: 'bassB',
      comp: 'comp', answer: 'answer', arp: 'arp', kick: 'kick', rim: 'rim', snare: 'snare', hat: 'hat', ohat: 'ohat',
      tom: 'tom', crash: 'crash'}},
  },
  order: ['A', 'A2', 'B'],
  loopFrom: 0,
};
