// How the music is scheduled and mixed (times in seconds unless named), the tints themed rooms give their song, and
// which game events play a sting.
import type {MusicSting} from '../audio-api.ts';
import type {MusicTint} from './music-types.ts';

export const MUSIC_MIX = {
  tickMs: 25,               // how often the scheduler looks ahead
  lookahead: 0.12,          // how far ahead notes are scheduled
  late: 0.1,                // after a stall (a background tab), steps later than this are skipped, not played late
  maxVoices: 16,            // notes and drum hits sounding at once; past it, the one ending soonest is cut
  startDelay: 0.05,         // a song started now begins this far ahead, so its first notes are on time
  changeWait: 1,            // a new song waits for the bar line when it is this close, else for the next beat
  changeFade: 0.35,         // the old song fades out over this long from the change
  silentFade: 0.6,          // the music fading away for a silent scene
  pauseFade: 0.06,          // off air: the music stops this fast
  layerUp: 1,               // beats a layer takes to fade in as the intensity rises
  layerDown: 2,             // beats it takes to fade out as it falls
  stingGrid: 2,             // stings land on the music's next 8th (in 16th steps)
  stingDuck: 0.45,          // the song drops to this level under a sting
  stingRelease: 0.4,        // and comes back over this long after it
  stingGap: 1.2,            // the same sting again sooner than this is skipped (a pocket of Bingos)
  echoSteps: 3,             // the echo repeats a dotted 8th later
  echoFeedback: 0.3,
  echoTone: 2400,           // Hz: each repeat a little darker
  echoWet: 0.4,
  // The mix into a limiter that only catches peaks (nothing clips), then into the music bus. The level sits the music
  // under the effects: about -24 dB RMS, a few dB below the old recorded track, so gunfire and pickups cut through.
  level: 0.5,
  limiter: {threshold: -10, knee: 6, ratio: 8, attack: 0.003, release: 0.2},
} as const;

// Themed rooms (and The Vault) colour their song: another key, a tempo, other lead sounds.
export const ROOM_TINTS: Readonly<Record<string, MusicTint>> = {
  vault: {transpose: -2, tempo: 1.06, swap: {keys: 'stab'}},
  drift: {transpose: 0, tempo: 1, swap: {lead: 'lead'}},
  gauntlet: {transpose: 2, tempo: 1.05, swap: {lead: 'brass', answer: 'stab'}},
  geometry: {transpose: 5, tempo: 1.06, swap: {lead: 'blip', answer: 'bell'}},
  haunted: {transpose: -1, tempo: 0.94, swap: {lead: 'organ', comp: 'organ'}},
  paint: {transpose: 3, tempo: 1.02, swap: {lead: 'bell'}},
  powder: {transpose: -2, tempo: 1, swap: {lead: 'brass'}},
  ringfall: {transpose: -3, tempo: 1.05, swap: {lead: 'saw'}},
  robotron: {transpose: 4, tempo: 1.08, swap: {lead: 'blip', comp: 'scratch'}},
  tilt: {transpose: 1, tempo: 1.03, swap: {lead: 'bell', answer: 'blip'}},
  train: {transpose: 0, tempo: 1.1, swap: {lead: 'brass', answer: 'stab'}},
};

// Game events that play a sting: a sound effect's name, or a run event's `what`.
export const STING_FOR_SOUND: Readonly<Record<string, MusicSting>> = {nuke: 'bingo'};
export const STING_FOR_RUN: Readonly<Record<string, MusicSting>> = {secretFound: 'secret', roomCleared: 'round-clear'};
// A stat this player gained: choosing a sponsor gift.
export const STING_FOR_STAT: Readonly<Record<string, MusicSting>> = {gifts: 'gift'};
