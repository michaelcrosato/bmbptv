// What the HUD shows in Robotron (objective, the EMP button, stock and charge, off-screen markers, the context
// prompt), the weapon's name, and the secret: a perfect, EMP-free rescue of every human in all five waves.
import {lineRef, type LineRef} from '../../../core/core-api.ts';
import {roomRecord, tune, type Player, type RoomHud, type RoomMarker, type Sim} from '../../../sim/sim-api.ts';
import {ROB_HUMAN_COLORS} from '../robotron.data.ts';
import {robState, type RobotronState} from './robotron-state.ts';
import {ROB_KEYS, ROB_SHARED} from '../robotron-tuning.ts';
import {ROB_WAVE_COUNT, robWaveHumans} from './robotron-waves.ts';

export function robHud(s: Sim, _p: Player): RoomHud {
  const r = robState(s);
  const hud: RoomHud = {objective: null, action: null, bossHint: null, boss: null, markers: [], fields: [],
    prompt: null};
  if (!r) return hud;
  if (r.stage === 'clear') {
    hud.objective = lineRef('room.robotron.objective_clear', {saved: r.rescued});
    return hud;
  }
  const wave = {wave: r.wave, waves: ROB_WAVE_COUNT, saved: r.rescued};
  hud.objective = r.stage === 'rescue'
    ? lineRef('room.robotron.objective_rescue', {...wave, seconds: Math.ceil(r.breakT)})
    : lineRef('room.robotron.objective', wave);
  const infinite = tune(s, ROB_SHARED.infiniteAbility);
  hud.action = infinite ? lineRef('room.robotron.action_infinite') : lineRef('room.robotron.action', {n: r.emp});
  const of = (n: number, max: number) => lineRef('rooms.hud.of', {n, max});
  hud.fields = [
    [lineRef('room.robotron.field.emp'), of(r.emp, tune(s, ROB_KEYS.empCap))],
    [lineRef('room.robotron.field.charge'), of(r.charge, tune(s, ROB_KEYS.rescuesPerEMP))],
    [lineRef('room.robotron.field.next'),
      lineRef('rooms.hud.money', {money: tune(s, ROB_KEYS.rescueValue) * Math.min(5, r.chain + 1)})],
    [lineRef('room.robotron.field.humans'), lineRef('rooms.hud.count',
      {n: r.humans.filter(h => h.status === 'alive').length})],
  ];
  if (r.overdrive > 0) {
    hud.fields.push([lineRef('room.robotron.field.overdrive'),
      lineRef('rooms.hud.seconds', {seconds: Math.ceil(r.overdrive)})]);
  }
  hud.markers = markers(r);
  // The notice line is drawn where the prompt sits, so the prompt steps aside while a notice shows.
  const prompt = r.stage === 'wave' && s.w.phase === 'combat' && r.noticeT <= 0;
  hud.prompt = prompt ? lineRef('room.robotron.prompt') : null;
  return hud;
}

// Humans, wherever they wander (the renderer adds its own "!" for the last few robots).
function markers(r: RobotronState): RoomMarker[] {
  const out: RoomMarker[] = [], label = lineRef('room.robotron.marker.human');
  for (const h of r.humans) {
    const color = ROB_HUMAN_COLORS[h.style % 3] ?? '#fff';
    if (h.status === 'alive') out.push({x: h.x, y: h.y, label, color});
  }
  return out;
}

export function robWeaponLabel(s: Sim, p: Player): LineRef | null {
  return robState(s) && p.weapon === 'blaster' && !p.vehicle ? lineRef('room.robotron.weapon') : null;
}

// Humans across the five waves with the current tuning (37 by default).
export function robExpectedHumans(s: Sim): number {
  let n = 0;
  for (let w = 1; w <= ROB_WAVE_COUNT; w++) n += robWaveHumans(s, w);
  return n;
}

// The secret: the room cleared with a perfect rescue and no hits, deaths, wipes or continues.
export function robSecretMet(s: Sim): boolean {
  const rec = roomRecord(s, 'robotron');
  return rec.cleared && rec.extra.rPerfect === 1 && rec.damageHits === 0 && rec.deaths === 0 && rec.wipes === 0 &&
    rec.continues === 0;
}

export function robSecretProgress(s: Sim): LineRef {
  const r = robState(s), rec = roomRecord(s, 'robotron');
  const saved = r ? r.rescued : rec.extra.rSaved ?? 0;
  return lineRef('room.robotron.secret_progress', {saved, total: robExpectedHumans(s)});
}
