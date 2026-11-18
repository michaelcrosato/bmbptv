// What the table shows and judges: the HUD (objective, action button, boss bar and hint, markers, heat and combo,
// context prompt), The Coin Return's secret check and progress line, and where sponsor gifts stand.
import {lineRef, type LineRef, type Vec} from '../../core/core-api.ts';
import {roomRecord, type Player, type RoomHud, type RoomMarker, type Sim} from '../../sim/sim-api.ts';
import {TILT_BUMPERS, TILT_COLORS, TILT_TARGETS, TILT_TEXT as TX} from './tilt.data.ts';
import {liveEngine, tenemy, TILT_ENGINE, tiltOf, type TiltState} from './tilt-state.ts';

function objective(s: Sim, t: TiltState): string {
  const targets = `TARGETS ${t.targets.filter(Boolean).length}/9`, a = t.assault;
  if (t.stage === 'banks') {
    const live = s.w.enemies.filter(e => !e.dead && e.type !== TILT_ENGINE).length;
    return a.done ? targets : `ASSAULT ${a.wave}/3 / ${a.left + live} LEFT / ${targets}`;
  }
  return t.stage === 'multiball' ? `MULTIBALL ${Math.ceil(t.multiT)}s` : t.stage === 'boss' ? 'TILT ENGINE' : '';
}

function markers(s: Sim, t: TiltState): RoomMarker[] {
  const out: RoomMarker[] = t.balls.filter(b => b.held < 0)
    .map(b => ({x: b.x, y: b.y, label: 'BALL', color: '#b6f6da'}));
  if (t.stage === 'banks') {
    TILT_TARGETS.forEach((g, i) => {
      if (!t.targets[i]) out.push({x: g.x, y: g.y, label: 'TARGET', color: TILT_COLORS[g.bank]});
    });
  }
  const core = liveEngine(s);
  if (core) out.push({x: core.x, y: core.y, label: '!', color: '#ff678d'});
  return out;
}

export function tiltHud(s: Sim, p: Player): RoomHud {
  const t = tiltOf(s);
  if (!t) return {objective: '', action: '', bossHint: '', boss: null, markers: [], fields: [], prompt: ''};
  const core = liveEngine(s), cr = core && tenemy(core), combat = s.w.phase === 'combat';
  const open = !!core && !!cr && cr.open && cr.pause <= 0 && core.spawn <= 0;
  const holding = t.balls.some(b => b.held === p.pid);
  const fields: [string, string][] = [['HEAT', `${Math.round(t.heat)}%`]];
  if (t.combo > 1) fields.push(['COMBO', `x${Math.min(6, t.combo)}`]);
  return {
    objective: objective(s, t),
    action: !combat ? '' : holding ? 'LAUNCH' : t.lockT > 0 ? `COOL ${Math.ceil(t.lockT)}s` : 'MAGNET',
    bossHint: core ? (open ? TX.hintOpen : TX.hintClosed) : '',
    boss: core && cr ? {name: 'TILT ENGINE', hp: core.hp, max: core.maxHp, phase: cr.phase, phases: 3,
      color: '#ff678d'} : null,
    markers: markers(s, t),
    fields,
    prompt: !combat ? '' : holding ? TX.promptHeld : t.lockT > 0 ? TX.promptLocked : TX.prompt,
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
