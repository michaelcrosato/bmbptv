// The shapes of the music's data: instruments, drums, songs and the tints themed rooms give a song. Songs are written
// as text patterns (music-notation.ts reads them) so a phrase reads like a tracker row.

export type MusicWave = 'square' | 'sawtooth' | 'triangle' | 'sine';

// A pitched instrument: one or two oscillators per note through an ADSR envelope and the part's low-pass filter.
export interface MusicInstrument {
  wave: MusicWave;
  detune?: number;            // cents: a second oscillator this far above the first (1200: an octave), for width
  attack: number;             // seconds to the peak
  decay: number;              // seconds from the peak down to the sustain level
  sustain: number;            // 0..1 of the peak, held until the note ends
  release: number;            // seconds to silence after the note ends
  gain: number;               // a full-velocity note's peak
  cutoff: number;             // low-pass Hz
  q?: number;                 // the filter's resonance
  sweep?: number;             // Hz the filter opens above the cutoff at each note's start, closing over the decay
  echo?: number;              // 0..1 sent to the echo
  vibrato?: number;           // cents of vibrato, starting after a moment (a held brass note)
  droop?: number;             // semitones a note marked `~` slides by over its length (negative: down)
  range: readonly [number, number]; // the MIDI notes it may play (checked by the tests)
}

// One layer of a drum sound: a tone (optionally sliding) or filtered noise, decaying fast.
export interface DrumLayer {
  src: MusicWave | 'noise';
  freq: number;               // a tone's pitch, or the noise filter's centre, in Hz
  to?: number;                // a tone slides to this pitch over `slide` seconds (a kick's thump)
  slide?: number;
  filter?: 'lowpass' | 'highpass' | 'bandpass';
  cut?: number;               // a tone's filter Hz (noise filters at `freq`)
  q?: number;
  decay: number;              // seconds to silence
  gain: number;
  claps?: number;             // re-strikes 11 ms apart, as hands clapping together
}
export type DrumSound = readonly DrumLayer[];

// How a part reads its pattern: written notes, the bar's chord struck in a rhythm, the chord's notes one at a time in
// a rhythm (an arpeggio), or drum hits.
export type PartKind = 'notes' | 'chords' | 'arp' | 'drum';

export interface MusicPart {
  kind: PartKind;
  sound: string;              // an instrument name, or a drum name for drum parts
  layer: 0 | 1 | 2;           // the lowest intensity it plays at
  upTo?: 0 | 1 | 2;           // the highest (a calm bass line that gives way to a busier one)
  level?: number;             // the part's mix level (default 1)
  low?: string;               // chords and arps: the lowest note of the voicing, e.g. 'F4'
  span?: number;              // arps: octaves climbed (default 2)
  order?: 'up' | 'down' | 'updown'; // arps (default up)
}

export interface MusicSection {
  bars: number;
  chords: string;             // one per bar with '|' between bars; several in a bar share it equally: 'Gm7 C7'
  play: Readonly<Record<string, string>>; // part name -> pattern name; a shorter pattern repeats to fill the section
}

export type MusicMode = 'major' | 'minor' | 'dorian' | 'mixolydian' | 'phrygian' | 'lydian';

export interface SongData {
  bpm: number;
  swing: number;              // 0..0.3 of a 16th that the off-16ths come late
  key: string;                // the tonic: 'F', 'Eb', 'F#'
  mode: MusicMode;
  extra?: readonly string[];  // pitch classes allowed beyond the mode (a blue note, a leading tone)
  parts: Readonly<Record<string, MusicPart>>;
  patterns: Readonly<Record<string, readonly string[]>>; // one bar per line (music-notation.ts)
  sections: Readonly<Record<string, MusicSection>>;
  order: readonly string[];   // the sections in playing order
  loopFrom: number;           // index into order where the loop returns to (the sections before it play once);
                              // order.length: the song plays once (a sting)
}

// A themed room's colour on a song: a key change, a tempo change, and other sounds for some parts.
export interface MusicTint { transpose: number; tempo: number; swap?: Readonly<Record<string, string>> }
