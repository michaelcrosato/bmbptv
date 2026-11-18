// The live diagnostics: what the on-screen panel, the dock line and the test report show, read from the World and
// the running tuning table. Reading never changes the game.
import {lineText, t} from '../../lang/lang-api.ts';
import {weaponName, type Player, type WeaponId, type World} from '../../sim/sim-api.ts';
import type {TuningTable, TuningValue} from '../../tuning/tuning-api.ts';

export interface DiagSection { id: string; title: string; rows: [string, string][] }
export interface DiagPerf { fps: number; stepMs: number; speed: number }

const f1 = (n: number) => n.toFixed(1), f2 = (n: number) => n.toFixed(2);
const secs = (n: number) => (n > 0 ? `${f1(n)} s` : '—');

// A tuning value by key: the run's value, else its declared default, else the fallback.
export function tuned(t: TuningTable, key: string, fallback: TuningValue): TuningValue {
  const v = t.values[key];
  return v !== undefined ? v : t.decls[key]?.def ?? fallback;
}
const tn = (t: TuningTable, key: string, fallback: number) => Number(tuned(t, key, fallback));

function playerRows(p: Player, t: TuningTable): [string, string][] {
  return [['Health', `${p.hp}/${p.maxHp} HP`], ['Shield timer', secs(p.shield)],
    ['Invulnerability', p.invulnerabilityT > 0 ? `${f1(p.invulnerabilityT)} / ${f1(p.invulnerabilityMax)} s` : '—'],
    ['Hit protection', secs(p.invuln)], ['God mode', tuned(t, 'player.god', false) ? 'On' : 'Off'],
    ['Vehicle', p.vehicle ? `${p.vehicle.type} · armor ${p.vehicle.hp}` : 'None']];
}

function movementRows(p: Player, t: TuningTable): [string, string][] {
  const deg = Math.round((p.aim * 180) / Math.PI);
  return [['Position', `${f1(p.x)}, ${f1(p.y)}`], ['Moving', p.moving ? 'Yes' : 'No'],
    ['Base walk setting', `${tn(t, 'player.speed', p.speed)} units/s`], ['Aim', `${((deg % 360) + 360) % 360}°`],
    ['Roll cooldown', secs(p.rollCD)]];
}

function weaponRows(p: Player): [string, string][] {
  const gun = (id: WeaponId): string => lineText(weaponName(id));
  const rows: [string, string][] = [['Weapon', p.vehicle ? `${gun(p.weapon)} (in vehicle)` :
    gun(p.weapon)], ['Level', String(p.weaponLevel)],
  ['Timer', p.weapon === 'blaster' ? 'Unlimited' : `${f1(p.weaponT)} / ${f1(p.weaponMax)} s`]];
  p.weaponSlots.forEach((slot, i) => {
    rows.push([`${i + 1}. ${gun(slot.type)} LV ${slot.level}`, `${f1(slot.t)} / ${f1(slot.max)} s`]);
  });
  return rows;
}

function timingRows(p: Player, t: TuningTable): [string, string][] {
  const id = p.weapon, rate = tn(t, 'player.fireRate', 1), power = tn(t, 'player.damage', 1);
  const interval = tn(t, `weapon.${id}.interval`, 0.1) / Math.max(0.01, rate);
  const base = tn(t, `weapon.${id}.baseDamage`, 1), mult = tn(t, `weapon.${id}.damage`, 1) * power;
  return [[lineText(weaponName(id)), 'Fire interval'], ['Interval',
    `${interval.toFixed(3)} s · ${f1(1 / interval)} shots/s`],
    ['Cooldown', secs(p.fireT)], ['Base damage', f2(base)], ['Damage multiplier', `${f2(mult)}×`],
    ['Hit damage', `${f2(base * mult)} · before bonuses and target modifiers`]];
}

function perkRows(p: Player): [string, string][] {
  const perk = p.perks.map(id => t(`perk.${id.toLowerCase()}.name`)).join(', ') || 'None';
  return [['Perks', perk], ['Bingos / cooldown', `${p.wipes} / ${secs(p.wipeCD)}`], ['Roll cooldown', secs(p.rollCD)],
    ['Lightning cooldown', secs(p.zapCD)], ['Adrenaline', f1(p.adrenaline)],
    ['Sneaky', p.hidden ? `Unseen${p.hideGuard ? ' · shield' : ''}` : `Still ${secs(p.stillT)}`]];
}

function boostRows(w: World, p: Player): [string, string][] {
  const ids = [...new Set([...Object.keys(w.team.boosts), ...Object.keys(p.bonuses)])];
  if (!ids.length) return [['Bonuses', 'None']];
  return ids.map(id => [id, `${w.team.boosts[id] ?? 0} stacks · +${f2(p.bonuses[id] ?? 0)} from gifts`]);
}

function roomRows(w: World, tour: string): [string, string][] {
  const rec = w.circuit.records[w.circuit.current], enc = w.encounter;
  return [['Room', w.circuit.current], ['Phase', w.phase], ['Game time', `${f2(w.t)} s · step ${w.tick}`],
    ['Tour', tour], ['Secret', rec?.secretUnlocked ? 'Unlocked' : 'Locked'],
    ['Arrivals', enc ? (enc.closed ? 'Ended' : `${f1(enc.t)} s in`) : 'None']];
}

function perfRows(w: World, perf: DiagPerf): [string, string][] {
  return [['Frame rate', `${Math.round(perf.fps)} fps`], ['Step time', `${perf.stepMs.toFixed(2)} ms`],
    ['Game speed', `${perf.speed}×`], ['Enemies', String(w.enemies.length)],
    ['Shots: player / enemy', `${w.bullets.length} / ${w.shots.length}`],
    ['Pickups / hazards', `${w.pickups.length} / ${w.hazards.length}`]];
}

function inputRows(p: Player): [string, string][] {
  const f = p.input;
  return [['Move', `${f.mx}, ${f.my}`], ['Aim', `${f.aim} / 4096`], ['Fire', f.fire ? (f.auto ? 'Auto' : 'Held') :
    'No'], ['Presses', `action ${f.action} · exit ${f.exit} · room ${f.room} · keys ${f.extra}`]];
}

const TITLES: readonly (readonly [string, string])[] = [['player', 'Player'], ['movement', 'Position + movement'],
  ['weapons', 'Weapon inventory'], ['timing', 'Weapon firing'], ['perks', 'Perk + abilities'],
  ['boosts', 'Earned bonuses'], ['room', 'Room + tour'], ['performance', 'Performance'], ['input', 'Input']];

// Every section, or only those whose switch is on.
export function diagSections(w: World, t: TuningTable, perf: DiagPerf, tour: string,
  wanted: (id: string) => boolean = () => true): DiagSection[] {
  const p = w.players[0];
  if (!p) return [];
  const rows: Record<string, () => [string, string][]> = {
    player: () => playerRows(p, t), movement: () => movementRows(p, t), weapons: () => weaponRows(p),
    timing: () => timingRows(p, t), perks: () => perkRows(p), boosts: () => boostRows(w, p),
    room: () => roomRows(w, tour), performance: () => perfRows(w, perf), input: () => inputRows(p),
  };
  return TITLES.filter(([id]) => wanted(id)).map(([id, title]) => ({id, title, rows: rows[id]?.() ?? []}));
}

export function dockLine(w: World): string {
  return `t ${f2(w.t)} s · ${w.enemies.length} enemies · ${w.shots.length} hostile shots`;
}
