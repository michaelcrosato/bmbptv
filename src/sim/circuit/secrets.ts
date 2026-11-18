// Secret rooms: each room's unlock rule is judged exactly once, when the room is cleared. Every rule needs no HP
// lost, no wipes and no continues, at most `maxHits` real hits and (when set) a clear within `seconds`; then either
// the thresholds on shared room stats (data rooms) or the room's own secretMet hook (plug-in rooms).
import {lineRef, type LineRef} from '../../core/core-api.ts';
import type {SecretRule} from '../../content/content-api.ts';
import {emit, type Sim} from '../world/sim-context.ts';
import {showCaption} from '../broadcast/broadcast.ts';
import {floatText, sound} from '../world/fx.ts';
import {livingPlayers} from '../players/players.ts';
import type {RoomId, RoomRecord} from '../world/world-types.ts';
import {PROGRESS_ORDER, SECRET_COLOR} from './circuit.data.ts';
import {roomEntry, roomExists, roomName, roomShort} from './room-lookup.ts';
import {peekRecord, roomRecord} from './room-records.ts';

type Threshold = (typeof PROGRESS_ORDER)[number];

// Whether the rule's shared-stat thresholds are all met.
export function thresholdsMet(rule: SecretRule, r: RoomRecord): boolean {
  for (const k of PROGRESS_ORDER) {
    const need = rule[k];
    if (need !== undefined && r[k] < need) return false;
  }
  return rule.timeLeft === undefined || (r.extra.timeLeft ?? -1) >= rule.timeLeft - 1e-7;
}

// A rule is failed for good once a life, a wipe or a continue is spent, too many hits land, or time runs over.
export function secretFailed(rule: SecretRule, r: RoomRecord): boolean {
  return r.deaths > 0 || r.wipes > 0 || r.continues > 0 || r.damageHits > rule.maxHits ||
    (rule.seconds > 0 && r.time > rule.seconds + 1e-7);
}

// Whether a cleared room earned its secret: the rule's thresholds, and a plug-in room's own challenge (its hook reads
// the live room, so it is asked only while that room is the current one).
export function conditionMet(s: Sim, id: RoomId): boolean {
  const rule = roomEntry(s, id).rule, r = peekRecord(s.w, id);
  if (!rule || !r.cleared || secretFailed(rule, r) || !thresholdsMet(rule, r)) return false;
  const room = s.rooms.get(id);
  return !room?.secretMet || (s.w.circuit.current === id && room.secretMet(s));
}

// Judge the current room's secret once it is cleared (called when a room finishes, and each circuit step).
export function checkSecret(s: Sim): void {
  const id = s.w.circuit.current, e = roomEntry(s, id);
  if (!e.secret || !e.rule) return;
  const r = roomRecord(s, id);
  if (!r.cleared || r.secretChecked) return;
  r.secretChecked = true;
  if (r.secretUnlocked || !conditionMet(s, id)) return;
  r.secretUnlocked = true;
  showCaption(s, lineRef('circuit.secret.found', {room: roomName(roomEntry(s, e.secret))}), 5);
  for (const p of livingPlayers(s)) floatText(s, lineRef('circuit.secret.float'), p.x, p.y - 48, SECRET_COLOR, 1);
  sound(s, 'power');
  emit(s, {k: 'run', what: 'secretFound', room: e.secret});
}

// The banner line for a room whose exits open onto its earned secret door ("SECRET FOUND: FAN CLUB / WEST PURPLE
// DOOR"), or null when there is none (Dev Mode's tour has only its north door). Room clears, gifts and prize-room
// ends show it, so the find never hides in a caption.
export function secretDoorLine(s: Sim): LineRef | null {
  const id = s.w.circuit.current, e = roomEntry(s, id), r = peekRecord(s.w, id);
  if (s.w.config.tour || !e.secret || !r.secretUnlocked || r.secretVisited || !roomExists(s, e.secret)) return null;
  return lineRef('circuit.secret.door_line', {room: roomShort(roomEntry(s, e.secret))});
}

// Live progress toward the thresholds, one line per part ("12/160 KILLS", "3/80 CHAIN"; views join them with " / ").
// Plug-in rooms give their own line.
export function secretProgress(s: Sim, id: RoomId): LineRef[] {
  const rule = roomEntry(s, id).rule, r = peekRecord(s.w, id);
  if (!rule) return [];
  const room = s.rooms.get(id);
  if (room?.secretProgress && s.w.circuit.current === id) return [room.secretProgress(s)];
  const parts: LineRef[] = [];
  for (const k of PROGRESS_ORDER) {
    const need = rule[k];
    if (need !== undefined) parts.push(progressPart(k, r[k], need));
  }
  if (rule.timeLeft !== undefined) parts.push(lineRef('circuit.progress.time_left', {seconds: rule.timeLeft}));
  return parts;
}

function progressPart(k: Threshold, have: number, need: number): LineRef {
  return lineRef(`circuit.progress.${k}`, {have: Math.floor(Math.max(0, have)), need});
}

// The secret status of a route room, part by part (map, pause screen and the HUD's secret line; views join the parts
// with " / "): progress, hits and time, or one of VISITED, SECRET DOOR OPEN, OPEN AFTER CLEAR, MISSED THIS RUN (ids
// circuit.secret.*). Empty for a room without a secret.
export function secretStatus(s: Sim, id: RoomId): LineRef[] {
  const r = peekRecord(s.w, id), rule = roomEntry(s, id).rule;
  if (r.secretVisited) return [lineRef('circuit.secret.visited')];
  if (r.secretUnlocked) return [lineRef(r.cleared ? 'circuit.secret.open' : 'circuit.secret.open_after')];
  if (!rule) return [];
  if (r.secretChecked || secretFailed(rule, r)) return [lineRef('circuit.secret.missed')];
  const out = secretProgress(s, id);
  out.push(lineRef('circuit.secret.hits', {hits: r.damageHits, max: rule.maxHits}));
  if (rule.seconds > 0) out.push(lineRef('circuit.secret.time', {time: Math.ceil(r.time), limit: rule.seconds}));
  return out;
}
