// The stings: one-bar jingles played once over the music, ducking it. Written in C at 130 BPM; each is moved into
// the key of the song playing (never more than a tritone).
import type {SongData} from './music-types.ts';

const ONCE = {bpm: 130, swing: 0, key: 'C', mode: 'major', order: ['hit'], loopFrom: 1} as const;

// Bingo!: two horn hits ("bin-GO"), the stab section with them, a run of blips up and a crash.
export const BINGO_STING: SongData = {
  ...ONCE,
  parts: {
    horn: {kind: 'notes', sound: 'brass', layer: 0},
    third: {kind: 'notes', sound: 'brass', layer: 0, level: 0.7},
    stab: {kind: 'chords', sound: 'stab', layer: 0, low: 'E4'},
    run: {kind: 'arp', sound: 'blip', layer: 0, low: 'C5', span: 2, order: 'up'},
    kick: {kind: 'drum', sound: 'kick', layer: 0},
    snare: {kind: 'drum', sound: 'snare', layer: 0},
    crash: {kind: 'drum', sound: 'crash', layer: 0},
  },
  patterns: {
    horn: ['E5! . G5! - - - - - - - . . . . . .'],
    third: ['C5 . E5 - - - - - - - . . . . . .'],
    stab: ['X.X-------......'],
    run: ['..xxxxxx........'],
    kick: ['X.X.............'],
    snare: ['x.X.............'],
    crash: ['..X.............'],
  },
  sections: {hit: {bars: 1, chords: 'C6', play: {horn: 'horn', third: 'third', stab: 'stab', run: 'run', kick: 'kick',
    snare: 'snare', crash: 'crash'}}},
};

// A secret found: bells climbing a bright, open chord, over a soft swell.
export const SECRET_STING: SongData = {
  ...ONCE,
  parts: {
    bell: {kind: 'notes', sound: 'bell', layer: 0},
    pad: {kind: 'chords', sound: 'pad', layer: 0, low: 'G3'},
    shimmer: {kind: 'drum', sound: 'ohat', layer: 0, level: 0.6},
  },
  patterns: {
    bell: ['E5 . G5 . B5 . D6 . E6 . G6 . B6 - - -'],
    pad: ['X---------------'],
    shimmer: ['x...........x...'],
  },
  sections: {hit: {bars: 1, chords: 'Cmaj9', play: {bell: 'bell', pad: 'pad', shimmer: 'shimmer'}}},
};

// A gift: a happy "ta-da", horns up the chord with a bell on top.
export const GIFT_STING: SongData = {
  ...ONCE,
  parts: {
    horn: {kind: 'notes', sound: 'brass', layer: 0},
    bell: {kind: 'notes', sound: 'bell', layer: 0},
    stab: {kind: 'chords', sound: 'stab', layer: 0, low: 'E4'},
    kick: {kind: 'drum', sound: 'kick', layer: 0},
    crash: {kind: 'drum', sound: 'crash', layer: 0, level: 0.8},
  },
  patterns: {
    horn: ['C5 . E5 . G5! - - - - - . . . . . .'],
    bell: ['. . . . C6 . E6 . G6! - - - - - . .'],
    stab: ['x...X-----......'],
    kick: ['X...X...........'],
    crash: ['....X...........'],
  },
  sections: {hit: {bars: 1, chords: 'C', play: {horn: 'horn', bell: 'bell', stab: 'stab', kick: 'kick',
    crash: 'crash'}}},
};

// The gold star: a square-lead rocket up two octaves, sparkling blips and a crash at the top.
export const STAR_STING: SongData = {
  ...ONCE,
  parts: {
    rocket: {kind: 'notes', sound: 'lead', layer: 0},
    sparkle: {kind: 'arp', sound: 'blip', layer: 0, low: 'G5', span: 1, order: 'updown'},
    stab: {kind: 'chords', sound: 'stab', layer: 0, low: 'E4'},
    kick: {kind: 'drum', sound: 'kick', layer: 0},
    crash: {kind: 'drum', sound: 'crash', layer: 0},
  },
  patterns: {
    rocket: ['C5 E5 G5 C6 E6 G6 C7! - - - - - . . . .'],
    sparkle: ['......xxxxxxxx..'],
    stab: ['......X-----....'],
    kick: ['X.....X.........'],
    crash: ['......X.........'],
  },
  sections: {hit: {bars: 1, chords: 'C', play: {rocket: 'rocket', sparkle: 'sparkle', stab: 'stab', kick: 'kick',
    crash: 'crash'}}},
};

// The room is clear: a quick pickup into a held horn chord, with a snare flam and a crash.
export const CLEAR_STING: SongData = {
  ...ONCE,
  parts: {
    horn: {kind: 'notes', sound: 'brass', layer: 0},
    third: {kind: 'notes', sound: 'brass', layer: 0, level: 0.7},
    stab: {kind: 'chords', sound: 'stab', layer: 0, low: 'E4'},
    snare: {kind: 'drum', sound: 'snare', layer: 0},
    kick: {kind: 'drum', sound: 'kick', layer: 0},
    crash: {kind: 'drum', sound: 'crash', layer: 0},
  },
  patterns: {
    horn: ['G4 C5 E5 G5! - - - - - - - - . . . .'],
    third: ['E4 G4 C5 E5 - - - - - - - - . . . .'],
    stab: ['X..X--------....'],
    snare: ['xxxX............'],
    kick: ['...X............'],
    crash: ['...X............'],
  },
  sections: {hit: {bars: 1, chords: 'C6', play: {horn: 'horn', third: 'third', stab: 'stab', snare: 'snare',
    kick: 'kick', crash: 'crash'}}},
};
