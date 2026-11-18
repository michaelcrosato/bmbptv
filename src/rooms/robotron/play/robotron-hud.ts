// What the HUD shows in Robotron (objective, the EMP button, stock and charge, off-screen markers, the context
// prompt), the weapon's name, and the secret: a perfect, EMP-free rescue of every human in all five waves.
import {lineRef, money, type LineRef} from '../../../core/core-api.ts';
import {roomRecord, tune, type Player, type RoomHud, type RoomMarker, type Sim} from '../../../sim/sim-api.ts';
import {ROB_HUMAN_COLORS, ROB_TEXT} from '../robotron.data.ts';
import {robState, type RobotronState} from './robotron-state.ts';
import {ROB_KEYS, ROB_SHARED} from '../robotron-tuning.ts';
import {ROB_WAVE_COUNT, robWaveHumans} from './robotron-waves.ts';

export function robHud(s: Sim, _p: Player): RoomHud {
  const r = robState(s);
  const hud: RoomHud = {objective: '', action: '', bossHint: '', boss: null, markers: [], fields: [], prompt: ''};
  if (!r) return hud;
  if (r.stage === 'clear') { hud.objective = `HUMANITY SURVIVES / ${r.rescued} SAVED`; return hud; }
  hud.objective = `WAVE ${r.wave}/${ROB_WAVE_COUNT} / SAVED ${r.rescued}` +
    (r.stage === 'rescue' ? ` / RESCUE ${Math.ceil(r.breakT)}s` : '');
  const infinite = tune(s, ROB_SHARED.infiniteAbility);
  hud.action = infinite ? 'EMP +' : `EMP ${r.emp}`;
  hud.fields = [
    ['EMP', `${r.emp}/${tune(s, ROB_KEYS.empCap)}`],
    ['CHARGE', `${r.charge}/${tune(s, ROB_KEYS.rescuesPerEMP)}`],
    ['NEXT RESCUE', money(tune(s, ROB_KEYS.rescueValue) * Math.min(5, r.chain + 1))],
    ['HUMANS', String(r.humans.filter(h => h.status === 'alive').length)],
  ];
  if (r.overdrive > 0) hud.fields.push(['OVERDRIVE', `${Math.ceil(r.overdrive)}s`]);
  hud.markers = markers(r);
  // The notice line is drawn where the prompt sits, so the prompt steps aside while a notice shows.
  hud.prompt = r.stage === 'wave' && s.w.phase === 'combat' && r.noticeT <= 0 ? ROB_TEXT.prompt : '';
  return hud;
}

// Humans, wherever they wander (the renderer adds its own "!" for the last few robots).
function markers(r: RobotronState): RoomMarker[] {
  const out: RoomMarker[] = [];
  for (const h of r.humans) {
    const color = ROB_HUMAN_COLORS[h.style % 3] ?? '#fff';
    if (h.status === 'alive') out.push({x: h.x, y: h.y, label: 'HUMAN', color});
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
