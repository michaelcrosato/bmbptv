// Holds on play: the contestants' walk-on at the start of a run, and a themed room's rule card on first entry. While
// one is up the step is held (combat, timers and cooldowns wait; the voice schedule keeps running). A hold ends on
// its timer, or early when every connected player is ready (the room key, the action button, or a ready command).
// After it ends comes a short entry grace, in which nobody can fire, act, collect or be hurt.
import type {InputFrame} from '../../core/core-api.ts';
import type {RoomRegistry, RuleCard} from '../rooms/room-contract.ts';
import {emit, tune, type Sim} from '../world/sim-context.ts';
import type {Player, RoomId, ShowHold} from '../world/world-types.ts';
import {BROADCAST_TUNING} from './broadcast-tuning.ts';
import {CONTESTANT_STAGE as STAGE, FALLBACK_CARDS, SHOW_TEXT} from './show.data.ts';
import {pumpVoice, requestVoice} from './voice-schedule.ts';

const K = BROADCAST_TUNING.keys;
const steps = (s: Sim, seconds: number): number => Math.round(seconds / s.dt);
const newHold = (seconds: number): ShowHold => ({n: 0, t: 0, duration: seconds, ready: []});

// True while the walk-on or a rule card holds the step.
export function holdsStep(s: Sim): boolean {
  return !!(s.w.broadcast.entrance || s.w.broadcast.briefing);
}

// Players can't fire, use actions, collect pickups or be hurt: during a hold and its entry grace.
export function inputBlocked(s: Sim): boolean { return holdsStep(s) || s.w.broadcast.lock > 0; }

// The walk-on: the show opens on the contestant stage with "Go! Go! Go!". `next` names the first room. Screen readers
// keep the stage description rather than hearing it replaced by "Go! Go! Go!".
export function startEntrance(s: Sim, next: string = SHOW_TEXT.stageNext): void {
  const b = s.w.broadcast;
  b.entrance = newHold(tune(s, K.entranceTime));
  b.banner = null;
  b.caption = SHOW_TEXT.stageCaption.replace('{next}', next);
  b.captionT = SHOW_TEXT.stageCaptionSeconds;
  emit(s, {k: 'caption', text: b.caption, duration: b.captionT});
  emit(s, {k: 'a11y', text: SHOW_TEXT.stageA11y});
  requestVoice(s, 'intro', {force: true, quiet: true});
}

// A room's rule card, from the plug-in room's ruleCard, or the fallback card of a themed room's secret room.
export function ruleCardFor(rooms: RoomRegistry, id: RoomId): RuleCard | null {
  return cardAndName(rooms, id)?.card ?? null;
}

function cardAndName(rooms: RoomRegistry, id: RoomId): {card: RuleCard; name: string} | null {
  const room = rooms.get(id);
  if (room) return room.ruleCard ? {card: room.ruleCard, name: room.entry.name} : null;
  for (const r of rooms.all()) {
    const secret = r.secretRoom;
    const card = secret?.id === id ? FALLBACK_CARDS[secret.kind] : undefined;
    if (secret && card) return {card, name: secret.name};
  }
  return null;
}

// Show a room's card on its first visit (the circuit calls this when entering a room it hasn't cleared). Dev Mode's
// "skip introductions" skips cards too. True when a card is up.
export function showRuleCard(s: Sim, id: RoomId): boolean {
  const found = s.w.config.skipIntro ? null : cardAndName(s.rooms, id);
  if (!found) return false;
  const b = s.w.broadcast;
  b.briefing = {...newHold(tune(s, K.cardTime)), room: id};
  b.banner = null;
  emit(s, {k: 'a11y', text: cardSpeech(found.card, found.name)});
  return true;
}

// The card read out for screen readers, as on screen (title, steps, tip): every part a full sentence, with "T:" and
// "{action}" read as the room action.
export function cardSpeech(card: RuleCard, roomName: string): string {
  const sentence = (text: string): string => {
    const t = text.replace(/\bT:/g, SHOW_TEXT.roomAction).replace(/\{action\}/g, SHOW_TEXT.roomActionWord)
      .replace(/[{}]/g, '').trim();
    return /[.!?]$/.test(t) ? t : `${t}.`;
  };
  return [roomName, card.title, ...card.lines, card.tip, SHOW_TEXT.cardPaused].filter(t => t.trim()).map(sentence)
    .join(' ');
}

// A player is ready to go (the ready command, or a press seen by stepHold). The walk-on takes presses only after its
// opening hold, so a key held from the perk screen doesn't skip it.
export function showReady(s: Sim, p: Player): void {
  const b = s.w.broadcast, hold = b.entrance ?? b.briefing;
  if (hold && markReady(s, hold, p) && everyoneReady(s, hold)) endHold(s);
}

function markReady(s: Sim, hold: ShowHold, p: Player): boolean {
  if (!p.connected || p.lives <= 0 || hold.ready.includes(p.pid)) return false;
  if (hold === s.w.broadcast.entrance && hold.t < STAGE.hold) return false;
  hold.ready.push(p.pid);
  return true;
}

// Every connected player who is still in the show has said ready.
function everyoneReady(s: Sim, hold: ShowHold): boolean {
  const players = s.w.players.filter(p => p.connected && p.lives > 0);
  return players.length > 0 && players.every(p => hold.ready.includes(p.pid));
}

// Runs instead of the step while a hold is up: the voice schedule, ready presses, and the timer. The ready check runs
// every step, so a hold whose last unready player leaves or runs out of lives ends at once.
export function stepHold(s: Sim, frames: readonly InputFrame[] = []): void {
  pumpVoice(s);
  const b = s.w.broadcast, hold = b.entrance ?? b.briefing;
  if (!hold) return;
  hold.n++;
  hold.t = hold.n * s.dt;
  for (const p of s.w.players) {
    const f = frames[p.pid];
    if (f && (f.room > 0 || f.action > 0)) markReady(s, hold, p);
  }
  if (hold.n >= steps(s, hold.duration) || (hold.ready.length > 0 && everyoneReady(s, hold))) endHold(s);
}

function endHold(s: Sim): void {
  const b = s.w.broadcast;
  if (b.entrance) { b.entrance = null; b.lock = steps(s, tune(s, K.entryGrace)); }
  else if (b.briefing) { b.briefing = null; b.lock = steps(s, tune(s, K.cardGrace)); }
}

// Drop any hold without its grace (a Dev Mode jump to another room).
export function clearHolds(s: Sim): void {
  s.w.broadcast.entrance = null;
  s.w.broadcast.briefing = null;
}

export interface ContestantPose {
  x: number; y: number;          // stage units (the 960 x 560 landscape stage)
  down: number;                  // 0..1 of the way from the booth to the aisle
  across: number;                // 0..1 of the way along the aisle to the exit
  facing: 'down' | 'right';
  moving: boolean;
  walk: number;                  // walk animation phase (frame = floor(walk) % 2)
  gone: boolean;                 // through the door
}

// Where a contestant is on the stage `t` seconds into the walk-on (render draws the stage from this; players keep
// their arena positions). slot: the player's pid (booth P1..P4).
export function contestantPose(t: number, slot: number): ContestantPose {
  const i = Math.max(0, Math.min(3, Math.floor(slot))), booth = STAGE.booths[i] as number;
  const lane = STAGE.aisleY - STAGE.spawnY;
  const elapsed = Math.max(0, t - STAGE.hold - i * STAGE.stagger), dist = elapsed * STAGE.speed;
  const x = Math.min(STAGE.exitX, booth + Math.max(0, dist - lane)), y = STAGE.spawnY + Math.min(lane, dist);
  return {x, y, down: Math.min(1, dist / lane), across: (x - booth) / (STAGE.exitX - booth),
    facing: dist < lane ? 'down' : 'right', moving: dist > 0 && x < STAGE.exitX, walk: elapsed * STAGE.walkRate,
    gone: x >= STAGE.exitX};
}
