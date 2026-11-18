// A moment run (plan 4.6; tools/hub/session-protocol.md, *Moments*): the contestant opens straight in one room, with
// no walk-on, banner or rule card, set up the same on every copy from the run's seed. Its first step only sets it up
// (52in1's countdown shows it waiting, still); after that, the end of each step judges it. It is cleared when its goal
// is done, and failed when the contestant is out of it (down, or hurt in a survive moment, or the goal can no longer
// be met) or when its clock runs out, unless the goal was to last. Either ends the run, which the app reports.
import {lineRef, type LineRef} from '../../core/core-api.ts';
import {showCaption} from '../broadcast/broadcast.ts';
import {peekRecord} from '../circuit/room-records.ts';
import {endRun, skipIntroductions} from '../run/run.ts';
import {routeConfig, runPlayer, type RunConfig} from '../run/run-config.ts';
import type {Sim} from '../sim-types.ts';
import type {World} from '../world/world-types.ts';
import {MOMENT_TABLE, type MomentDef} from './moments.data.ts';

const GOAL_CAPTION_SECONDS = 4;

export function momentDef(id: string): MomentDef | null { return MOMENT_TABLE.find(m => m.id === id) ?? null; }

// The goal as a line: the moment's id with underscores (line ids take no hyphens).
export const momentGoal = (m: MomentDef): LineRef => lineRef(`moment.${m.id.replace(/-/g, '_')}.goal`);

// Whether the moment is cleared by lasting: still going when the hub calls time, it counts as cleared.
export const momentLasts = (id: string): boolean => momentDef(id)?.goal === 'survive';

// A moment's run: a standard new contestant (plan D4) in its room, nothing recorded. An unknown id plays the first.
export function momentConfig(id: string, name: string): RunConfig {
  const m = momentDef(id) ?? MOMENT_TABLE[0] as MomentDef;
  return {...routeConfig([runPlayer(name)]), kind: 'moment', startRoom: m.room, entry: m.entry, weapon: m.weapon,
    loadout: m.loadout, skipIntro: true, records: false, moment: m.id};
}

// The set-up step, after the run has begun in the moment's room: the room's own set-up, then no opening words but
// the goal.
export function beginMoment(s: Sim): void {
  const m = momentDef(s.w.config.moment);
  if (!m) return;
  const setup = m.setup;
  if (setup) s.room?.devActions.find(a => a.id === setup.action)?.run(s, setup.arg);
  const boss = s.w.boss;
  if (boss && !boss.dead && m.bossShare !== undefined) boss.hp = Math.min(boss.hp, boss.maxHp * m.bossShare);
  skipIntroductions(s);
  showCaption(s, momentGoal(m), GOAL_CAPTION_SECONDS);
}

// The end of every step of a moment: a verdict ends the run (cleared or failed).
export function judgeMoment(s: Sim): void {
  const verdict = momentVerdict(s);
  if (verdict !== null) endRun(s, verdict);
}

// true: cleared, false: failed, null: still going. The goal first, so a goal met as the contestant falls counts.
export function momentVerdict(s: Sim): boolean | null {
  const w = s.w, m = momentDef(w.config.moment);
  if (!m || w.config.kind !== 'moment' || w.team.ended) return null;
  const goal = goalVerdict(s, m);
  if (goal !== null) return goal;
  if (!w.players.some(p => p.connected && p.hp > 0)) return false;
  if (w.t >= m.seconds - 1e-9) return m.goal === 'survive';
  return null;
}

function goalVerdict(s: Sim, m: MomentDef): boolean | null {
  const w = s.w, rec = peekRecord(w, m.room);
  switch (m.goal) {
    case 'sweep': return rec.extra.perfect === undefined ? null : rec.extra.perfect === 1;
    case 'survive': return rec.deaths > 0 ? false : null;
    case 'boss': return w.boss?.dead === true ? true : null;
    case 'stat':
      if (roomNumber(w, m.stat ?? '') >= (m.target ?? Infinity) - 1e-9) return true;
      return m.fail && roomNumber(w, m.fail.stat) >= m.fail.at ? false : null;
  }
}

// A number in the active room's state by its dot path ('stats.caches'); 0 when there is none. Room states are plain
// data, so a moment reads a room's counters without the room knowing about moments.
function roomNumber(w: World, path: string): number {
  let v: unknown = w.room;
  for (const key of path.split('.')) {
    v = v !== null && typeof v === 'object' && Object.hasOwn(v, key) ? (v as Record<string, unknown>)[key] : undefined;
  }
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

// The HUD's moment line: the goal and the whole seconds left on the moment's clock.
export function momentLine(w: World): LineRef | null {
  const m = w.config.kind === 'moment' ? momentDef(w.config.moment) : null;
  return m && lineRef('moment.hud', {goal: momentGoal(m), left: Math.max(0, Math.ceil(m.seconds - w.t - 1e-9))});
}
