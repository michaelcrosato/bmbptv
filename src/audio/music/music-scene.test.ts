import {describe, expect, it} from 'vitest';
import type {SimEvent} from '../../sim/sim-api.ts';
import {stingFor} from '../audio-engine.ts';
import {partPlays} from './music-deck.ts';
import {chooseMusic, DEFAULT_CHOICE, sameSong, stingShift} from './music-scene.ts';
import {hitEnvelope, noteEnvelope, VoiceBank, type MusicVoice} from './music-voices.ts';

describe('choosing the music', () => {
  it('reads the track, intensity and room, and tints only themed rooms and The Vault', () => {
    expect(chooseMusic({track: 'show', intensity: 2, room: 'money'})).toEqual({track: 'show', tint: '', intensity: 2});
    expect(chooseMusic({track: 'themed', room: 'haunted'})).toEqual({track: 'themed', tint: 'haunted', intensity: 1});
    expect(chooseMusic({track: 'prize', intensity: 0, room: 'vault'}).tint).toBe('vault');
    expect(chooseMusic({track: 'prize', room: 'goldroom'}).tint).toBe('');
    expect(chooseMusic({track: 'themed', room: 'constructor'}).tint).toBe('');
    expect(chooseMusic({track: 'house', intensity: 7 as 0}).intensity).toBe(1);
    expect(chooseMusic({track: 'nonsense' as 'show'}).track).toBe('silent');
  });

  it('the same song at another intensity is the same song; another room\'s tint is not', () => {
    const a = chooseMusic({track: 'show', intensity: 0}), b = chooseMusic({track: 'show', intensity: 2});
    expect(sameSong(a, b)).toBe(true);
    expect(sameSong(a, DEFAULT_CHOICE)).toBe(true);
    expect(sameSong(chooseMusic({track: 'themed', room: 'paint'}), chooseMusic({track: 'themed', room: 'tilt'})))
      .toBe(false);
  });

  it('a part plays from its layer up to its ceiling', () => {
    expect([0, 1, 2].map(i => partPlays({layer: 1, upTo: 2}, i))).toEqual([false, true, true]);
    expect([0, 1, 2].map(i => partPlays({layer: 0, upTo: 0}, i))).toEqual([true, false, false]);
  });

  it('stings move into the song\'s key by the shortest way', () => {
    expect([0, 2, 5, 6, 7, 11].map(stingShift)).toEqual([0, 2, 5, -6, -5, -1]);
  });
});

describe('stings from game events', () => {
  it('a Bingo, a secret found and a room cleared each play theirs; other events none', () => {
    const ev = (e: SimEvent) => stingFor(e);
    expect(ev({k: 'sound', id: 'nuke'})).toBe('bingo');
    expect(ev({k: 'run', what: 'secretFound', room: 'fanclub'})).toBe('secret');
    expect(ev({k: 'run', what: 'roomCleared', room: 'money'})).toBe('round-clear');
    expect(ev({k: 'sound', id: 'power'})).toBeNull();
    expect(ev({k: 'sound', id: 'constructor'})).toBeNull();
    expect(ev({k: 'run', what: 'ended', won: true})).toBeNull();
  });
});

describe('envelopes', () => {
  const shape = {attack: 0.01, decay: 0.1, sustain: 0.5, release: 0.2};

  it('rise, fall to the sustain, hold and release', () => {
    const pts = noteEnvelope(shape, 1, 0.5, 1);
    expect(pts[0]).toEqual([1, 0]);
    expect(pts[1]?.[0]).toBeCloseTo(1.01, 9);
    expect(pts[1]?.[1]).toBe(1);
    expect(pts.at(-2)).toEqual([1.5, 0.5]);
    expect(pts.at(-1)?.[0]).toBeCloseTo(1.7, 9);
    expect(pts.at(-1)?.[1]).toBe(0);
    for (let i = 1; i < pts.length; i++) expect(pts[i]![0]).toBeGreaterThan(pts[i - 1]![0]);
  });

  it('a short note releases from where it got to', () => {
    const pts = noteEnvelope(shape, 0, 0.005, 1);
    expect(pts.at(-2)?.[0]).toBeCloseTo(0.01, 9);
    expect(pts.at(-2)?.[1]).toBeCloseTo(1, 9);
    expect(pts.at(-1)?.[1]).toBe(0);
  });

  it('a clap strikes three times, then falls silent', () => {
    const pts = hitEnvelope(0, 0.1, 0.5, 3);
    expect(pts.filter(p => p[1] === 0.5)).toHaveLength(3);
    expect(pts.at(-1)?.[1]).toBe(0);
    for (let i = 1; i < pts.length; i++) expect(pts[i]![0]).toBeGreaterThan(pts[i - 1]![0]);
  });
});

describe('the voice limit', () => {
  const voice = (start: number, end: number, owner: object, cuts: number[]): MusicVoice =>
    ({start, end, owner, cut(at: number) { cuts.push(at); this.end = Math.min(this.end, at); }});

  it('never lets more than the limit sound at once, cutting the voice that ends soonest', () => {
    const bank = new VoiceBank(3), owner = {}, cuts: number[] = [];
    const long = voice(0, 4, owner, cuts), short = voice(0, 1.1, owner, cuts);
    bank.admit(long, 0);
    bank.admit(short, 0);
    bank.admit(voice(0.5, 2, owner, cuts), 0);
    expect(bank.sounding(1)).toBe(3);
    bank.admit(voice(1, 3, owner, []), 0.9);
    expect(cuts).toEqual([1]);                     // the short one went
    expect(short.end).toBe(1);
    expect(bank.sounding(1)).toBe(3);
    expect(long.end).toBe(4);
  });

  it('forgets finished voices and silences one owner\'s on a seek', () => {
    const bank = new VoiceBank(16), a = {}, b = {}, cutsA: number[] = [], cutsB: number[] = [];
    for (let i = 0; i < 20; i++) bank.admit(voice(i * 0.1, i * 0.1 + 0.05, a, cutsA), i * 0.1);
    expect(bank.sounding(1.9)).toBeLessThanOrEqual(1);
    bank.admit(voice(2, 3, b, cutsB), 2);
    bank.admit(voice(2.1, 3, a, cutsA), 2);
    bank.cutOwner(a, 2.5);
    expect(cutsA).toEqual([2.5]);
    expect(cutsB).toEqual([]);
  });
});
