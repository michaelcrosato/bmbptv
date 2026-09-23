import { $ } from '../core/dom.js';
import { hashString, stableCanon } from '../core/hash.js';
import { escapeHTML } from '../core/math.js';
import { randomStreams } from '../core/random.js';
import { settings } from '../core/storage.js';
import { DEV_SCHEMA, dev } from './state.js';
import { touch } from '../input/keys.js';
import { COOP_BUILD, coop } from '../net/state.js';
import { usePerkAction } from '../sim/perks.js';
import { world } from '../sim/state.js';
// The first listener on the page: the flight recorder sees every input event, and F10 saves a replay.
export function flightListenersSetup() {
  for (const type of ['keydown', 'keyup', 'click', 'input', 'change'])
    window.addEventListener(
      type,
      (e) => {
        if (
          type === 'keydown' &&
          /** @type {KeyboardEvent} */ (e).code === 'F10' &&
          !(/** @type {KeyboardEvent} */ (e).repeat)
        ) {
          e.preventDefault();
          flightSend();
          return;
        }
        flightRecordEvent(e);
      },
      true,
    );
}
// Left out of the gameplay hash: state fields that only follow the announcer (whether a voice line was accepted
// depends on real audio timing), and per-browser record keeping (the run's record id and the player's record stats).
export const FLIGHT_PRESENTATION_FIELDS = new Set([
  'caption',
  'captionT',
  'quip',
  'quipT',
  'lastHost',
  'hostQuiet',
  'exitIdle',
  'recordId',
]);
export function gameplayHash() {
  const view = {
    state: Object.fromEntries(Object.entries(world.state).filter(([k]) => !FLIGHT_PRESENTATION_FIELDS.has(k))),
    p: Object.fromEntries(Object.entries(world.p).filter(([k]) => k !== 'record')),
    enemies: world.enemies,
    bullets: world.bullets,
    enemyBullets: world.enemyBullets,
    pickups: world.pickups,
    hazards: world.hazards,
    boss: world.boss,
    sponsorGifts: world.sponsorGifts,
    circuit: world.circuit,
    sim: randomStreams.sim,
  };
  return hashString(JSON.stringify(stableCanon(view, 'gameplay')));
}
export const FLIGHT_MAX_BYTES = 5_000_000;
export const FLIGHT_CHECK_EVERY = 60;
/** @typedef {{ mx: number; my: number; angle: number; firing: boolean }} InputVector One step's movement, aim and fire. */
/** @typedef {{ kind: string; [option: string]: any }} FlightStartInfo How a run started (kind) and that entry point's options. */
/** @typedef {{ s: number; type: string; id?: string; code?: string; key?: string; value?: string; checked?: boolean }} FlightEvent */
/** @typedef {{ s: number; b: number; a: number[] }} FlightPad s: step, b: pressed-button mask, a: axes */
/** @typedef {{ s: number; h: string }} FlightCheck s: step, h: gameplay hash */
/**
 * @typedef {{ fx: typeof settings.fx; touchAuto: boolean; touchUsed: boolean; muted: boolean; devActive: boolean; dev: Record<string, any> }} FlightSettings
 */
/**
 * A recording: one run's seed, start, settings and everything the player did. savedAt and steps are added when saved.
 * input holds runs of [count, mx, my, angle, firing, perk].
 * @typedef {{
 *   version: number; build: string; seed: number; startStep: number; uid: number; start: FlightStartInfo;
 *   settings: FlightSettings; input: number[][]; events: FlightEvent[]; pads: FlightPad[]; checks: FlightCheck[];
 *   truncated: boolean; savedAt?: string; steps?: number;
 * }} FlightRecording
 */
/** @typedef {{ rec: FlightRecording; inputIndex: number; inputUsed: number; step: number; checks: FlightCheck[] }} FlightReplay */
/** @typedef {Event & { code?: string; key?: string }} FlightInputEvent A key, click, input or change event. */
/**
 * @type {{
 *   rec: FlightRecording | null; pendingStart: FlightStartInfo | null; forcedSeed: number | undefined;
 *   replaying: FlightReplay | null; bytes: number; lastPad: string; toastTimer: number;
 * }}
 */
export const flight = {
  rec: null, // the recording of the current run
  pendingStart: null, // how the next run starts (set by the entry points just before resetRun)
  forcedSeed: undefined, // replay: the run seed to use instead of a fresh one
  replaying: null, // replay: { rec, inputIndex, inputUsed, step, checks }
  bytes: 0,
  lastPad: '',
  toastTimer: 0,
};
/**
 * @param {string} kind
 * @param {Record<string, any>} [args]
 */
export function flightStart(kind, args = {}) {
  flight.pendingStart = { kind, ...args };
}
// Called by resetRun for every new (non-demo) run.
export function flightBegin() {
  const start = flight.pendingStart || { kind: 'unknown' };
  flight.pendingStart = null;
  flight.lastPad = '';
  if (coop.role !== 'solo' && !flight.replaying) {
    flight.rec = null;
    return;
  }
  // Entity ids continue from whatever ran before this run (e.g. the title-screen demo), so replay restores them.
  if (flight.replaying) world.uid = flight.replaying.rec.uid;
  const changedDev = Object.fromEntries(
    Object.values(DEV_SCHEMA)
      .filter((f) => dev.values[f.key] !== f.value)
      .map((f) => [f.key, dev.values[f.key]]),
  );
  flight.rec = {
    version: 1,
    build: COOP_BUILD,
    seed: randomStreams.runSeed,
    startStep: world.simSteps,
    uid: world.uid,
    start,
    settings: {
      fx: settings.fx,
      touchAuto: settings.touchAuto,
      touchUsed: touch.used,
      muted: settings.muted,
      devActive: dev.active,
      dev: changedDev,
    },
    input: [], // [count, mx, my, angle, firing, perk] runs, one per inputVector call
    events: [], // { s, type, id, code, key, value, checked }
    pads: [], // { s, b: pressed-button mask, a: axes }
    checks: [], // { s, h }
    truncated: false,
  };
  flight.bytes = 0;
}
export function flightStep() {
  return flight.rec ? world.simSteps - flight.rec.startStep : 0;
}
export function flightFull() {
  // WHY: only called while recording (callers check flight.rec first).
  if (flight.bytes > FLIGHT_MAX_BYTES) /** @type {FlightRecording} */ (flight.rec).truncated = true;
  return /** @type {FlightRecording} */ (flight.rec).truncated;
}
// Every inputVector call made while playing solo, in order (replay returns them in the same order).
/**
 * @param {InputVector} v
 * @param {boolean} perk
 */
export function flightRecordInput(v, perk) {
  const rec = flight.rec;
  if (!rec || flight.replaying || flightFull()) return;
  const last = rec.input.at(-1);
  const entry = [v.mx, v.my, v.angle, v.firing ? 1 : 0, perk ? 1 : 0];
  if (last && last.slice(1).every((x, i) => x === entry[i])) last[0]++;
  else {
    rec.input.push([1, ...entry]);
    flight.bytes += 60;
  }
}
/**
 * @param {boolean} allowPerk
 * @returns {InputVector}
 */
export function flightReplayInput(allowPerk, pl = world.p) {
  // WHY: only called while a replay runs (inputVector checks flight.replaying).
  const r = /** @type {FlightReplay} */ (flight.replaying);
  const entry = r.rec.input[r.inputIndex];
  if (!entry) return { mx: 0, my: 0, angle: pl.aim, firing: false };
  if (++r.inputUsed >= entry[0]) {
    r.inputIndex++;
    r.inputUsed = 0;
  }
  if (entry[5] && allowPerk) usePerkAction(pl);
  return { mx: entry[1], my: entry[2], angle: entry[3], firing: !!entry[4] };
}
/** @param {FlightInputEvent} e */
export function flightRecordEvent(e) {
  const rec = flight.rec;
  if (!rec || flight.replaying || flightFull() || e.code === 'F10') return;
  const target = e.target instanceof Element ? e.target.closest('[id]') : null;
  if (e.type === 'click' && !target) return;
  // Saving is not part of the run (a replay must not save itself again).
  if (target?.id === 'pauseSaveReplay') return;
  /** @type {FlightEvent} */
  const item = { s: flightStep(), type: e.type, id: target?.id || '' };
  if (e.code) {
    item.code = e.code;
    item.key = e.key;
  }
  if ((e.type === 'input' || e.type === 'change') && target) {
    item.value = /** @type {HTMLInputElement} */ (e.target).value;
    item.checked = /** @type {HTMLInputElement} */ (e.target).checked;
  }
  rec.events.push(item);
  flight.bytes += 80;
}
// Controller buttons as seen by the menu/room-action polling (movement and aim come through inputVector).
export function flightRecordPads() {
  const rec = flight.rec;
  if (!rec || flight.replaying || flightFull()) return;
  /** @type {Gamepad | null} */
  let pad = null;
  try {
    pad = [...(navigator.getGamepads?.() || [])].find((q) => q?.connected) || null;
  } catch {}
  const b = pad ? pad.buttons.reduce((m, x, i) => (x?.pressed ? m | (1 << i) : m), 0) : 0;
  const a = pad ? [...pad.axes].slice(0, 4) : [];
  const key = b + ':' + a.join(',');
  if (key === flight.lastPad) return;
  flight.lastPad = key;
  rec.pads.push({ s: flightStep(), b, a });
  flight.bytes += 60;
}
// After every simulation step: a gameplay hash every 60 steps (recording and replay alike).
export function flightAfterStep() {
  const rec = flight.replaying ? flight.replaying.checks : flight.rec?.checks;
  if (!rec) return;
  const s = flight.replaying ? ++flight.replaying.step : flightStep();
  if (s > 0 && s % FLIGHT_CHECK_EVERY === 0 && !(flight.rec?.truncated && !flight.replaying))
    rec.push({ s, h: gameplayHash() });
}
/**
 * @param {string} title
 * @param {string} text
 */
export function flightToast(title, text) {
  const el = $('recordToast');
  if (!el) return;
  el.innerHTML = '<b>' + escapeHTML(title) + '</b>' + escapeHTML(text);
  el.hidden = false;
  clearTimeout(flight.toastTimer);
  flight.toastTimer = setTimeout(() => (el.hidden = true), 4500);
}
// Timer-driven entry points that are not input events (e.g. the perk auto-pick) are recorded as actions.
/** @param {string} type */
export function flightRecordAction(type) {
  if (!flight.rec || flight.replaying || flightFull()) return;
  flight.rec.events.push({ s: flightStep(), type });
}
export async function flightSend() {
  const rec = flight.rec;
  if (!rec) {
    flightToast('NOTHING TO SAVE YET', 'Start a solo run first.');
    return false;
  }
  const body = JSON.stringify({ ...rec, savedAt: new Date().toISOString(), steps: flightStep() });
  try {
    const res = await fetch('/__rec', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    if (res.ok) {
      flightToast('REPLAY SAVED', (await res.json()).name + ' — tell the agent what looked wrong.');
      return true;
    }
  } catch {}
  // WHY: the hosted game has no dev server to save into recordings/, so the player gets the file instead.
  const link = document.createElement('a');
  link.download = 'bmbp-replay-' + new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19) + '.json';
  link.href = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  flightToast('REPLAY DOWNLOADED', link.download + ' — send it with a note on what looked wrong.');
  return true;
}
