// The host's quips: pacing (a gap between unforced quips, and quiet after an announcement), the shuffled quip decks,
// and the show moments other slices call by name, so what the host says, and when, lives in this folder.
import type {LineRef} from '../../core/core-api.ts';
import {randInt, tune, type Sim} from '../world/sim-context.ts';
import type {RoomId} from '../world/world-types.ts';
import {BROADCAST_TUNING} from './broadcast-tuning.ts';
import {requestVoice, say} from './voice-schedule.ts';
import {DEAD_AIR_ROOMS, HOST_POOLS, VEHICLE_INTROS, VOICE_LINES, VOICE_RULES} from './voice.data.ts';

const K = BROADCAST_TUNING.keys;

// A host quip. Unforced quips keep a gap between them (7 s by default) and wait out an announcement's quiet window;
// forced ones only follow the voice rules. True when it was scheduled; either way it restarts the gap when it is.
export function hostLine(s: Sim, key: string, force = false): boolean {
  if (!VOICE_LINES[key] || s.w.config.kind === 'demo') return false;
  const v = s.w.broadcast.voice, now = s.w.tick;
  if (!force && (now - v.lastHost < Math.round(tune(s, K.hostGap) * 60) || now < v.hostQuiet)) return false;
  if (!requestVoice(s, key, {force})) return false;
  v.lastHost = now;
  return true;
}

// The next quip from a pool's deck. The deck is shuffled from the run's seed and dealt without repeats; a quip that
// can't be scheduled stays on top for next time instead of being skipped.
export function hostPool(s: Sim, pool: string, force = false): boolean {
  const deck = dealDeck(s, pool), key = deck[deck.length - 1];
  if (key === undefined || !hostLine(s, key, force)) return false;
  deck.pop();
  return true;
}

function dealDeck(s: Sim, pool: string): string[] {
  const decks = s.w.broadcast.decks;
  const deck = decks[pool];
  if (deck && deck.length > 0) return deck;
  const fresh = [...(HOST_POOLS[pool] ?? [pool])];
  for (let i = fresh.length - 1; i > 0; i--) { // Fisher-Yates: every order equally likely
    const j = randInt(s, 'host-deck', 0, i), t = fresh[i] as string;
    fresh[i] = fresh[j] as string;
    fresh[j] = t;
  }
  decks[pool] = fresh;
  return fresh;
}

// A prize was collected: a rare one always gets "Big prizes!"; otherwise a quip from the prize deck, or when the host
// is resting, a short announcer reaction if the air is free.
export function prizeLine(s: Sim, rare: boolean): boolean {
  if (rare) return hostLine(s, 'bigPrizes', true);
  return hostPool(s, 'prizes') || say(s, 'prize');
}

// Every 11th kill of the run (the caller counts): a streak quip, or a zombie one when a zombie fell.
export function streakLine(s: Sim, enemyType: string): boolean {
  return hostPool(s, enemyType.startsWith('z') ? 'zombies' : 'streak');
}

// The room was cleared: the host points at the gifts.
export function giftLine(s: Sim): boolean { return hostPool(s, 'gifts', true); }

// The first jeep, helicopter or tank of the run gets an introduction. If the host is busy, the next one gets it.
export function vehicleIntro(s: Sim, type: string): boolean {
  const key = VEHICLE_INTROS[type], seen = s.w.broadcast.introduced;
  if (!key || seen[type] || !hostLine(s, key, true)) return false;
  seen[type] = true;
  return true;
}

// The line a room's first wave opens with: "Dead air!" in the zombie rooms, otherwise "Good luck!".
export function roomStartVoice(room: RoomId): string { return DEAD_AIR_ROOMS.includes(room) ? 'deadAir' : 'wave'; }

// The exit reminder: "Go!" while the caption shows what to do. False when the air is busy (try again shortly).
export function remindExit(s: Sim, prompt: LineRef): boolean {
  return requestVoice(s, 'idleGo', {caption: prompt, captionAfter: VOICE_RULES.idleCaptionAfter});
}
