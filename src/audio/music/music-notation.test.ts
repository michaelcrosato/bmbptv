import {describe, expect, it} from 'vitest';
import {chordClasses, chordTimeline, midiNote, parseNotes, parseRhythm, pitchClass, scaleClasses,
  voicing} from './music-notation.ts';
import {arpLadder, compileSong} from './music-score.ts';
import type {SongData} from './music-types.ts';

describe('note names', () => {
  it('read as MIDI notes and pitch classes', () => {
    expect(midiNote('C4')).toBe(60);
    expect(midiNote('A4')).toBe(69);
    expect(midiNote('Eb3')).toBe(51);
    expect(midiNote('F#2')).toBe(42);
    expect(midiNote('Cb4')).toBe(59);
    expect(midiNote('H4')).toBeNull();
    expect(pitchClass('Bb')).toBe(10);
    expect(pitchClass('constructor')).toBeNull();
  });

  it('scales are the mode on the tonic, plus any extra notes', () => {
    expect(scaleClasses('D', 'dorian').sort((a, b) => a - b)).toEqual([0, 2, 4, 5, 7, 9, 11]);
    expect(scaleClasses('E', 'minor', ['F', 'D#'])).toEqual([4, 6, 7, 9, 11, 0, 2, 5, 3]);
  });
});

describe('chords', () => {
  it('read their root and quality', () => {
    expect(chordClasses('Gm7')).toEqual([7, 10, 2, 5]);
    expect(chordClasses('Bbmaj7')).toEqual([10, 2, 5, 9]);
    expect(chordClasses('C')).toEqual([0, 4, 7]);
    expect(chordClasses('Dm9')).toEqual([2, 5, 0, 4]);
    expect(chordClasses('Gtoxic')).toBeNull();
    expect(chordClasses('Cconstructor')).toBeNull();
  });

  it('voice above their lowest note, spreading semitone rubs an octave', () => {
    expect(voicing([7, 11, 2], 60)).toEqual([62, 67, 71]);          // G B D from C4: D4 G4 B4
    expect(voicing([2, 5, 0, 4], 62)).toEqual([62, 65, 72, 76]);    // Dm9 from D4: D F C E, not D E F C
    expect(voicing([2, 5, 0, 4], 62, false)).toEqual([62, 64, 65, 72]);
  });

  it('take a whole bar, or share it', () => {
    const {spans, problems} = chordTimeline('F6 | Gm7 C7', 2);
    expect(problems).toEqual([]);
    expect(spans.map(s => [s.step, s.steps])).toEqual([[0, 16], [16, 8], [24, 8]]);
    expect(chordTimeline('F6 | Gm7', 3).problems).toHaveLength(1);
    expect(chordTimeline('F6 Gm7 C7', 1).problems).toHaveLength(1);   // three can't share 16 steps
  });

  it('arpeggios walk the voicing over their octaves', () => {
    expect(arpLadder([0, 4, 7], 60, 2, 'up')).toEqual([60, 64, 67, 72, 76, 79]);
    expect(arpLadder([0, 4, 7], 60, 1, 'updown')).toEqual([60, 64, 67, 64]);
    expect(arpLadder([0, 4, 7], 60, 1, 'down')).toEqual([67, 64, 60]);
  });
});

describe('patterns', () => {
  it('notes: a step per token, holds lengthen, marks set the velocity and droop', () => {
    const p = parseNotes('C5! . F5 - - . A5? . G5~ . C4+E4 . . . . .');
    expect(p.problems).toEqual([]);
    expect(p.steps).toBe(16);
    expect(p.hits.map(h => [h.step, h.len, h.notes, h.vel, h.droop])).toEqual([
      [0, 1, [72], 1, false], [2, 3, [77], 0.8, false], [6, 1, [81], 0.45, false], [8, 1, [79], 0.8, true],
      [10, 1, [60, 64], 0.8, false],
    ]);
  });

  it('a hold carries over the bar line', () => {
    const p = parseNotes('. . . . . . . . . . . . . . . C6|- - . . . . . . . . . . . . . .');
    expect(p.hits).toEqual([{step: 15, len: 3, vel: 0.8, notes: [84], droop: false}]);
  });

  it('rhythms: a step per character, spaces ignored', () => {
    const p = parseRhythm('X..o x--. .... ....');
    expect(p.problems).toEqual([]);
    expect(p.hits.map(h => [h.step, h.len, h.vel])).toEqual([[0, 1, 1], [3, 1, 0.45], [4, 3, 0.8]]);
  });

  it('say what is wrong', () => {
    expect(parseNotes('C5 . .').problems).toEqual(['bar 1 has 3 steps']);
    expect(parseNotes('C5 . Q9 . . . . . . . . . . . . .').problems).toEqual(['not a note: Q9']);
    expect(parseRhythm('x..y............').problems).toEqual(['not a hit: y']);
  });
});

describe('compiling a song', () => {
  const song: SongData = {
    bpm: 120, swing: 0, key: 'C', mode: 'major',
    parts: {lead: {kind: 'notes', sound: 'lead', layer: 0}, hat: {kind: 'drum', sound: 'hat', layer: 1},
      stab: {kind: 'chords', sound: 'stab', layer: 0, low: 'C4'}},
    patterns: {tune: ['C5 . . . . . . . . . . . . . . .', 'D5 . . . . . . . . . . . . . . .'],
      hat: ['x.x.x.x.x.x.x.x.'], hit: ['x...............']},
    sections: {
      intro: {bars: 2, chords: 'C | G', play: {lead: 'tune', stab: 'hit'}},
      loop: {bars: 4, chords: 'C | F | G | C', play: {hat: 'hat', stab: 'hit'}},
    },
    order: ['intro', 'loop'], loopFrom: 1,
  };

  it('places the intro once and the loop after it, repeating short patterns to fill a section', () => {
    const s = compileSong(song);
    expect([s.intro, s.loop]).toEqual([32, 64]);
    expect(s.steps[0]?.map(e => e.notes)).toEqual([[72], [60, 64, 67]]);
    expect(s.steps[16]?.map(e => e.notes)).toEqual([[74], [62, 67, 71]]);
    expect(s.steps.slice(32).flat().filter(e => s.parts[e.part]?.name === 'hat')).toHaveLength(32);
    expect(s.steps[48]?.find(e => s.parts[e.part]?.name === 'stab')?.notes).toEqual([60, 65, 69]); // F from C4
  });

  it('a tint moves the key and tempo and swaps sounds', () => {
    const s = compileSong(song, {transpose: 2, tempo: 1.1, swap: {lead: 'brass'}});
    expect(s.bpm).toBeCloseTo(132, 9);
    expect(s.tonic).toBe(2);
    expect(s.steps[0]?.[0]?.notes).toEqual([74]);
    expect(s.parts.find(p => p.name === 'lead')?.sound).toBe('brass');
  });
});
