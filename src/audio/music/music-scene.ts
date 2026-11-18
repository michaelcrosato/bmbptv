// From what is on screen to what plays: the song, the room's tint on it (themed rooms and The Vault) and the
// intensity. Pure, so the choice is tested without a browser.
import type {MusicScene, MusicTrack} from '../audio-api.ts';
import {ROOM_TINTS} from './music-mix.data.ts';

export interface MusicChoice { track: MusicTrack | 'silent'; tint: string; intensity: 0 | 1 | 2 }

const TRACKS: readonly string[] = ['title', 'show', 'prize', 'themed', 'house', 'results-win', 'results-lose',
  'silent'];
const TINTED: readonly string[] = ['themed', 'prize'];

// Before the app names a scene, the show plays in full.
export const DEFAULT_CHOICE: MusicChoice = {track: 'show', tint: '', intensity: 1};

export function chooseMusic(scene: MusicScene): MusicChoice {
  const track = TRACKS.includes(scene.track) ? scene.track : 'silent', i = scene.intensity;
  const room = typeof scene.room === 'string' ? scene.room : '';
  const tint = TINTED.includes(track) && Object.hasOwn(ROOM_TINTS, room) ? room : '';
  return {track, tint, intensity: i === 0 || i === 2 ? i : 1};
}

// The same song (and tint): only the intensity may differ, so it plays on.
export function sameSong(a: MusicChoice, b: MusicChoice): boolean { return a.track === b.track && a.tint === b.tint; }

export function songKey(c: MusicChoice): string { return `${c.track}:${c.tint}`; }

// Stings are written in C: the shift into the key of the song playing, at most a fourth up or a tritone down.
export function stingShift(tonic: number): number {
  const t = ((Math.round(tonic) % 12) + 12) % 12;
  return t >= 6 ? t - 12 : t;
}
