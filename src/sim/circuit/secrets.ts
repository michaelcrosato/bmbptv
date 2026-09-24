// Secret rooms: each room's unlock rule is judged exactly once, when the room is cleared. Every rule needs no lives
// lost, no wipes and no continues, at most `maxHits` real hits and (when set) a clear within `seconds`; then either
// the thresholds on shared room stats (data rooms) or the room's own secretMet hook (plug-in rooms).
import {money} from '../../core/core-api.ts';
import type {SecretRule} from '../../content/content-api.ts';
import {emit, type Sim} from '../world/sim-context.ts';
import {showCaption} from '../broadcast/broadcast.ts';
import {floatText, sound} from '../world/fx.ts';
import {livingPlayers} from '../players/players.ts';
import type {RoomId, RoomRecord} from '../world/world-types.ts';
import {PROGRESS_LABELS, PROGRESS_ORDER, SECRET_TEXT, TIME_LEFT_TEXT} from './circuit.data.ts';
import {roomEntry, roomExists} from './room-lookup.ts';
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
  showCaption(s, `${SECRET_TEXT.found}${roomEntry(s, e.secret).name}${SECRET_TEXT.door}`, 5);
  for (const p of livingPlayers(s)) floatText(s, SECRET_TEXT.float, p.x, p.y - 48, SECRET_TEXT.color, 1);
  sound(s, 'power');
  emit(s, {k: 'run', what: 'secretFound', room: e.secret});
}

// The banner line for a room whose exits open onto its earned secret door ("SECRET FOUND: FAN CLUB / WEST PURPLE
// DOOR"), or '' when there is none (Dev Mode's tour has only its north door). Room clears, gifts and prize-room ends
// show it, so the find never hides in a caption.
export function secretDoorLine(s: Sim): string {
  const id = s.w.circuit.current, e = roomEntry(s, id), r = peekRecord(s.w, id);
  if (s.w.config.tour || !e.secret || !r.secretUnlocked || r.secretVisited || !roomExists(s, e.secret)) return '';
  return `${SECRET_TEXT.line}${roomEntry(s, e.secret).short}${SECRET_TEXT.lineDoor}`;
}

// Live progress toward the thresholds, e.g. "12/160 KILLS / 3/80 CHAIN". Plug-in rooms give their own text.
export function secretProgress(s: Sim, id: RoomId): string {
  const rule = roomEntry(s, id).rule, r = peekRecord(s.w, id);
  if (!rule) return '';
  const room = s.rooms.get(id);
  if (room?.secretProgress && s.w.circuit.current === id) return room.secretProgress(s);
  const parts: string[] = [];
  for (const k of PROGRESS_ORDER) {
    const need = rule[k];
    if (need !== undefined) parts.push(progressPart(k, r[k], need));
  }
  if (rule.timeLeft !== undefined) parts.push(`${TIME_LEFT_TEXT.before}${rule.timeLeft}${TIME_LEFT_TEXT.after}`);
  return parts.join(' / ');
}

function progressPart(k: Threshold, have: number, need: number): string {
  if (k === 'score') return `${money(have)} / ${money(need)}`;
  return `${Math.floor(have)}/${need}${PROGRESS_LABELS[k] ?? ''}`;
}

// The one-line secret status for a route room (map, pause screen and the HUD's secret line).
export function secretStatus(s: Sim, id: RoomId): string {
  const r = peekRecord(s.w, id), rule = roomEntry(s, id).rule;
  if (r.secretVisited) return SECRET_TEXT.visited;
  if (r.secretUnlocked) return r.cleared ? SECRET_TEXT.open : SECRET_TEXT.openAfter;
  if (!rule) return '';
  if (r.secretChecked || secretFailed(rule, r)) return SECRET_TEXT.missed;
  const progress = secretProgress(s, id);
  const hits = `${r.damageHits}/${rule.maxHits}${SECRET_TEXT.hits}`;
  const time = rule.seconds > 0 ? ` / ${Math.ceil(r.time)}/${rule.seconds}s` : '';
  return `${progress ? progress + ' / ' : ''}${hits}${time}`;
}
