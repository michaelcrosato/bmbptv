// What the table shows and judges: the HUD (objective, action button, boss bar and hint, markers, heat and combo,
// context prompt), The Coin Return's secret check and progress line, and where sponsor gifts stand.
import {lineRef, type LineRef, type Vec} from '../../core/core-api.ts';
import {roomRecord, type Player, type RoomHud, type RoomMarker, type Sim} from '../../sim/sim-api.ts';
import {TILT_BUMPERS, TILT_COLORS, TILT_TARGETS} from './tilt.data.ts';
import {liveEngine, tenemy, TILT_ENGINE, tiltOf, type TiltState} from './tilt-state.ts';

function objective(s: Sim, t: TiltState): LineRef | null {
  const targets = t.targets.filter(Boolean).length, a = t.assault;
  if (t.stage === 'banks') {
    const live = s.w.enemies.filter(e => !e.dead && e.type !== TILT_ENGINE).length;
    return a.done ? lineRef('room.tilt.objective.targets', {targets})
      : lineRef('room.tilt.objective.assault', {wave: a.wave, left: a.left + live, targets});
  }
  if (t.stage === 'multiball') return lineRef('room.tilt.objective.multiball', {seconds: Math.ceil(t.multiT)});
  return t.stage === 'boss' ? lineRef('room.tilt.engine') : null;
}

function markers(s: Sim, t: TiltState): RoomMarker[] {
  const ball = lineRef('room.tilt.marker.ball'), target = lineRef('room.tilt.marker.target');
  const out: RoomMarker[] = t.balls.filter(b => b.held < 0).map(b => ({x: b.x, y: b.y, label: ball, color: '#b6f6da'}));
  if (t.stage === 'banks') {
    TILT_TARGETS.forEach((g, i) => {
      if (!t.targets[i]) out.push({x: g.x, y: g.y, label: target, color: TILT_COLORS[g.bank]});
    });
  }
  const core = liveEngine(s);
  if (core) out.push({x: core.x, y: core.y, label: lineRef('rooms.hud.symbols', {symbols: '!'}), color: '#ff678d'});
  return out;
}

function action(t: TiltState, holding: boolean): LineRef {
  if (holding) return lineRef('room.tilt.action.launch');
  if (t.lockT > 0) return lineRef('room.tilt.action.cool', {seconds: Math.ceil(t.lockT)});
  return lineRef('room.tilt.action.magnet');
}

function prompt(t: TiltState, holding: boolean): LineRef {
  return lineRef(holding ? 'room.tilt.prompt_held' : t.lockT > 0 ? 'room.tilt.prompt_locked' : 'room.tilt.prompt');
}

export function tiltHud(s: Sim, p: Player): RoomHud {
  const t = tiltOf(s);
  if (!t) return {objective: null, action: null, bossHint: null, boss: null, markers: [], fields: [], prompt: null};
  const core = liveEngine(s), cr = core && tenemy(core), combat = s.w.phase === 'combat';
  const open = !!core && !!cr && cr.open && cr.pause <= 0 && core.spawn <= 0;
  const holding = t.balls.some(b => b.held === p.pid);
  const fields: [LineRef, LineRef][] = [[lineRef('room.tilt.field.heat'),
    lineRef('rooms.hud.percent', {percent: Math.round(t.heat)})]];
  if (t.combo > 1) {
    fields.push([lineRef('room.tilt.field.combo'), lineRef('rooms.hud.times', {n: Math.min(6, t.combo)})]);
  }
  return {
    objective: objective(s, t),
    action: combat ? action(t, holding) : null,
    bossHint: core ? lineRef(open ? 'room.tilt.hint_open' : 'room.tilt.hint_closed') : null,
    boss: core && cr ? {name: lineRef('room.tilt.engine'), hp: core.hp, max: core.maxHp, phase: cr.phase, phases: 3,
      color: '#ff678d'} : null,
    markers: markers(s, t),
    fields,
    prompt: combat ? prompt(t, holding) : null,
  };
}

// The Coin Return: three bumper circuits on one ball, no drains or overheats, and the Engine down. The shared rule
// adds at most three hits and no HP lost, wipes or continues.
export function tiltSecretMet(s: Sim): boolean {
  const x = roomRecord(s).extra;
  return (x.circuits ?? 0) >= 3 && x.drains === 0 && x.overheats === 0 && x.engineDown === 1;
}

// "2/3 CIRCUITS ON ONE BALL / NO DRAINS OR OVERHEATS"; the shared status adds the hits.
export function tiltSecretProgress(s: Sim): LineRef {
  const t = tiltOf(s), circuits = roomRecord(s).extra.circuits ?? 0;
  const state = !t ? 'clean' : t.drains ? 'drained' : t.overheats ? 'tilted' : 'clean';
  return lineRef('room.tilt.secret_progress', {circuits, state: lineRef(`room.tilt.secret_${state}`)});
}

// Sponsor gifts stand clear of the bumpers (the middle gift would sit half on the 300 bumper).
export function tiltGiftSpot(x: number, y: number): Vec {
  const at = {x, y};
  for (const b of TILT_BUMPERS) {
    const dx = at.x - b.x, dy = at.y - b.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d >= 62) continue;
    at.x = b.x + (d > 0.001 ? dx / d : 0) * 62;
    at.y = b.y + (d > 0.001 ? dy / d : -1) * 62;
  }
  return at;
}
