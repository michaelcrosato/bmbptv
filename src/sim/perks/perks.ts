// Perks: where they work (not in themed rooms or their secret rooms: timers freeze there and Ripley's extra guns are
// put aside at the door), what the equipped ones add up to (stats, a special's extra seconds and boost, AOE, Bingo
// Radius, the team's slowed enemies), the action button (one action perk at a time: Deep Pockets' stored Bingo,
// I am Samus' roll, Heretic's chain lightning), each step's perk timers and the HUD's perk button. Weapons,
// vehicles, pickups, bodies and damage ask hasPerk where their rules change (perk-body.ts: size, Sneaky, Adrenaline).
import {inputBlocked} from '../broadcast/broadcast.ts';
import {isAlive} from '../players/player-queries.ts';
import {PLAYER_KEYS} from '../players/players-tuning.ts';
import {carryIntoRoom, copyInventory, isBaseGun} from '../weapons/weapons.ts';
import {a11y, COLORS, floatText} from '../world/fx.ts';
import {tune, type Sim} from '../world/sim-context.ts';
import type {BoostId, PerkId, Player, RoomId, SpecialWeaponId, WeaponId} from '../world/world-types.ts';
import {footRadius, stepBody} from './perk-body.ts';
import {castLightning, startRoll} from './perk-moves.ts';
import {useWipe, wipeCapacity} from './perk-wipe.ts';
import {PERK_KEYS} from './perks-tuning.ts';
import {PERK_ARIA, PERK_BUTTON, PERK_TEXT, PERKS, ROLL_PHASES, ZAP_PHASES} from './perks.data.ts';

export {PERK_IDS, PERKS} from './perks.data.ts';
export {detonateWipe, retributionBlast, useWipe, wipeCapacity} from './perk-wipe.ts';

const SNAP = 1e-7;

// Perks work in this room: not in a room that switches them off, nor in such a room's secret room.
export function perksEnabledIn(s: Sim, id: RoomId): boolean {
  const room = s.rooms.get(id);
  if (room) return !room.flags.perksOff;
  for (const r of s.rooms.all()) if (r.secretRoom?.id === id) return !r.flags.perksOff;
  return true;
}
export function perksEnabled(s: Sim): boolean {
  const id = s.w.circuit.current, c = s.cache;
  if (c.perksRoom !== id) { c.perksRoom = id; c.perksOn = perksEnabledIn(s, id); }
  return c.perksOn;
}

// Whether this perk is equipped and in effect here.
export function hasPerk(s: Sim, p: Player, id: PerkId): boolean { return p.perks.includes(id) && perksEnabled(s); }

// The equipped perk the action press uses, or null.
export function actionPerk(p: Player): PerkId | null { return p.perks.find(id => PERKS[id].action) ?? null; }

// Adds up one number over the perks in effect.
function perkSum(s: Sim, p: Player, value: (id: PerkId) => number): number {
  if (!p.perks.length || !perksEnabled(s)) return 0;
  let sum = 0;
  for (const id of p.perks) sum += value(id);
  return Math.round(sum * 10000) / 10000;
}

// The perks' bonus (or penalty) to one stat, while they work here.
export function perkStat(s: Sim, p: Player, id: BoostId): number {
  return perkSum(s, p, q => PERKS[q].stats?.[id] ?? 0);
}

// A special weapon's extra seconds and its own boost from the perks for it (Pyromaniac, Rocketeer, Spread, Laser).
export function gunSeconds(s: Sim, p: Player, type: WeaponId): number {
  return perkSum(s, p, q => (PERKS[q].gun?.type === type ? PERKS[q].gun?.seconds ?? 0 : 0));
}
export function gunBoost(s: Sim, p: Player, type: SpecialWeaponId): number {
  return perkSum(s, p, q => (PERKS[q].gun?.type === type ? PERKS[q].gun?.boost ?? 0 : 0));
}

// AOE Farmer: flame reach, rocket blasts and Bingo Radius, as a fraction.
export function aoeBonus(s: Sim, p: Player): number { return perkSum(s, p, q => PERKS[q].aoe ?? 0); }

// Bingo Radius as a multiplier: Deep Pockets, Retribution and AOE Farmer grow it.
export function bingoReach(s: Sim, p: Player): number {
  return 1 + perkSum(s, p, q => (PERKS[q].bingo ?? 0) + (PERKS[q].aoe ?? 0));
}

// Time, What Is Time?: vehicles, shields and the gold star last this much longer for its wearer.
export function extraSeconds(s: Sim, p: Player): number {
  return hasPerk(s, p, 'timeWarp') ? tune(s, PERK_KEYS.timeExtra) : 0;
}

// Enemies and their shots move this much slower while any contestant here wears Time, What Is Time? (it never
// stacks).
export function enemySlow(s: Sim): number {
  return s.w.players.some(p => p.connected && hasPerk(s, p, 'timeWarp')) ? tune(s, PERK_KEYS.timeSlow) : 1;
}

const countDown = (v: number, dt: number) => (v - dt > SNAP ? v - dt : 0);

// Every connected player's perk timers, each step: frozen where perks are off (and the body its normal size there).
export function stepPerkTimers(s: Sim, p: Player): void {
  if (!p.vehicle) p.r = footRadius(s, p);
  if (!perksEnabled(s)) return;
  const dt = s.dt, rolling = p.rollCD > 0, zapping = p.zapCD > 0;
  p.rollCD = countDown(p.rollCD, dt);
  p.rollT = countDown(p.rollT, dt);
  p.wipeCD = countDown(p.wipeCD, dt);
  p.zapCD = countDown(p.zapCD, dt);
  if (tune(s, PLAYER_KEYS.infiniteAbility)) {
    p.wipes = Math.max(p.wipes, wipeCapacity(s, p));
    p.wipeCD = 0;
    p.zapCD = 0;
  }
  stepBody(s, p);
  if (!isAlive(p)) return;
  if (rolling && p.rollCD === 0 && p.perks.includes('samus')) ready(s, p, PERK_TEXT.rollReady, PERK_TEXT.rollReadyA11y);
  if (zapping && p.zapCD === 0 && p.perks.includes('heretic')) ready(s, p, PERK_TEXT.zapReady, PERK_TEXT.zapReadyA11y);
}

function ready(s: Sim, p: Player, text: string, spoken: string): void {
  floatText(s, text, p.x, p.y - 34, COLORS.gold, 1);
  a11y(s, spoken, p.pid);
}

// Whether the action press would do something now (the HUD greys the touch button otherwise). Nothing works while a
// rule card or the walk-on holds the controls.
export function canUsePerkAction(s: Sim, p: Player): boolean {
  if (!perksEnabled(s) || !isAlive(p) || s.w.config.kind === 'demo' || inputBlocked(s)) return false;
  const phase = s.w.phase;
  switch (actionPerk(p)) {
    case 'samus': return !p.vehicle && p.rollCD <= 0 && p.rollT <= 0 && ROLL_PHASES.includes(phase);
    case 'deepPockets': return phase !== 'transition' && p.wipes > 0 && p.wipeCD <= 0 && p.rollT <= 0;
    case 'heretic': return p.zapCD <= 0 && ZAP_PHASES.includes(phase);
    default: return false;
  }
}

// The action press (Space, left trigger, the touch perk button). Returns whether anything happened.
export function usePerkAction(s: Sim, p: Player): boolean {
  if (!canUsePerkAction(s, p)) return false;
  switch (actionPerk(p)) {
    case 'samus': return startRoll(s, p);
    case 'deepPockets': return useWipe(s, p, false);
    case 'heretic': return castLightning(s, p);
    default: return false;
  }
}

// The touch perk button: its label (a cooldown while recharging), accessible label and whether it works now. Null
// without an action perk, or where perks are off.
export function perkButton(s: Sim, p: Player): {label: string; aria: string; enabled: boolean} | null {
  const perk = actionPerk(p);
  if (!perksEnabled(s) || !perk) return null;
  const enabled = canUsePerkAction(s, p);
  switch (perk) {
    case 'samus': return {label: p.rollCD > 0 ? `${p.rollCD.toFixed(1)}s` : PERK_BUTTON.samus, aria: PERK_ARIA.samus,
      enabled};
    case 'heretic': return {label: p.zapCD > 0 ? `${Math.ceil(p.zapCD)}s` : PERK_BUTTON.heretic,
      aria: PERK_ARIA.heretic, enabled};
    case 'deepPockets': return {label: `${PERK_BUTTON.deepPockets} ${p.wipes}`, aria: PERK_ARIA.deepPockets, enabled};
    default: return null;
  }
}

// The HUD's perk readout under the weapon: Sneaky's state and Rip and Tear's Adrenaline, or ''.
export function perkReadout(s: Sim, p: Player): string {
  if (p.hp <= 0 || !perksEnabled(s)) return '';
  const parts: string[] = [];
  if (p.hidden) parts.push(p.hideGuard ? PERK_TEXT.hudHiddenGuard : PERK_TEXT.hudHidden);
  if (p.perks.includes('ripAndTear')) {
    const max = tune(s, PERK_KEYS.rageMax), now = Math.floor(p.adrenaline);
    parts.push(p.adrenaline >= max - 1e-9 ? PERK_TEXT.hudRageFull : `${PERK_TEXT.hudRage}${now}/${max}`);
  }
  return parts.join(' · ');
}

// Call when the show enters a room (after the circuit changes rooms, before players are placed). Each player keeps
// the guns the new room allows (sim/weapons carryIntoRoom). Where perks go off, Ripley's other specials are put
// aside and come back when perks work again; the roll ends and Sneaky shows the player.
export function switchRoomPerks(s: Sim, from: RoomId | null): void {
  if (from === null) return;
  const enabled = perksEnabled(s), was = perksEnabledIn(s, from);
  for (const p of s.w.players) {
    if (was && !enabled) putExtrasAside(p);
    else if (!was && enabled) bringExtrasBack(p);
    carryIntoRoom(s, p);
    if (!enabled) { p.rollT = 0; p.hidden = false; p.hideGuard = false; p.stillT = 0; }
  }
}

function putExtrasAside(p: Player): void {
  if (!p.weaponSlots.length) return;
  p.savedInventory = copyInventory(p);
  p.weaponSlots = [];
}

// The extras come back around the gun in hand: Ripley's leads with it, then the other slots put aside.
function bringExtrasBack(p: Player): void {
  const saved = p.savedInventory;
  p.savedInventory = null;
  if (!saved || !p.perks.includes('ripleys')) return;
  const carried = saved.weaponSlots[0]?.type ?? null, special = isBaseGun(p.weapon) ? null : p.weapon;
  const rest = saved.weaponSlots.filter(slot => slot.type !== carried && slot.type !== special);
  p.weaponSlots = [...(special ? [{type: special, t: p.weaponT, max: p.weaponMax, fireT: 0, level: p.weaponLevel}]
    : []), ...rest];
}
