// The eight perks (A-H): stored wipes, Two-Gun Act, Pull, Forever Armed, Triple Threat, Specialist, Double Deal and
// Tactical Roll. A contestant equips as many as their perk slots and points allow, with one action perk at most:
// A, B, C and H act on the action press; D, E and F change the weapon inventory (sim/weapons); G doubles sponsor
// gifts (sim/rewards asks giftMultiplier). Perks are off in themed rooms and their secret rooms: their timers freeze
// there, and the perks' extra guns are put aside at the door and given back on the way out.
import {inputBlocked} from '../broadcast/broadcast.ts';
import {ACTION_PERKS} from '../contestant/contestant.data.ts';
import {isAlive, tellPlayer} from '../players/player-queries.ts';
import {PLAYER_KEYS} from '../players/players-tuning.ts';
import {carryIntoRoom, copyInventory, isBaseGun, specialistLevel, weaponName} from '../weapons/weapons.ts';
import {a11y, COLORS, floatText, sound} from '../world/fx.ts';
import {tune, type Sim} from '../world/sim-context.ts';
import type {PerkId, Player, RoomId} from '../world/world-types.ts';
import {pullItems, startRoll, throwAndSwap} from './perk-moves.ts';
import {useWipe, wipeCapacity} from './perk-wipe.ts';
import {PERK_ARIA, PERK_BUTTON, PERK_STATUS, PERK_TEXT, PULL_READY_SECONDS, ROLL_PHASES, STARTING_PERKS,
  THROW_PHASES} from './perks.data.ts';

export {STARTING_PERKS} from './perks.data.ts';
export {detonateWipe, useWipe, wipeCapacity} from './perk-wipe.ts';
export {pullReach} from './perk-moves.ts';

const SNAP = 1e-7;

// Starting perks work in this room: not in a room that switches them off, nor in such a room's secret room.
export function perksEnabledIn(s: Sim, id: RoomId): boolean {
  const room = s.rooms.get(id);
  if (room) return !room.flags.perksOff;
  for (const r of s.rooms.all()) if (r.secretRoom?.id === id) return !r.flags.perksOff;
  return true;
}
export function perksEnabled(s: Sim): boolean { return perksEnabledIn(s, s.w.circuit.current); }

// Whether this perk is equipped and in effect here.
export function hasPerk(s: Sim, p: Player, id: PerkId): boolean { return p.perks.includes(id) && perksEnabled(s); }

// The equipped perk the action press uses (A, B, C or H), or null.
export function actionPerk(p: Player): PerkId | null { return p.perks.find(id => ACTION_PERKS.includes(id)) ?? null; }

// Double Deal: sponsor gifts taken with perk G in effect give twice their value (rewards multiplies by this).
export function giftMultiplier(s: Sim, p: Player): number { return hasPerk(s, p, 'G') ? 2 : 1; }

const countDown = (v: number, dt: number) => (v - dt > SNAP ? v - dt : 0);

// Every connected player's perk timers, each step. Frozen where perks are off.
export function stepPerkTimers(s: Sim, p: Player): void {
  if (!perksEnabled(s)) return;
  const dt = s.dt, rolling = p.rollCD > 0, pulling = p.pullCD > 0;
  p.rollCD = countDown(p.rollCD, dt);
  p.rollT = countDown(p.rollT, dt);
  p.wipeCD = countDown(p.wipeCD, dt);
  p.pullCD = countDown(p.pullCD, dt);
  p.pullT = countDown(p.pullT, dt);
  p.pullReadyT = countDown(p.pullReadyT, dt);
  if (tune(s, PLAYER_KEYS.infiniteAbility)) {
    p.wipes = Math.max(p.wipes, wipeCapacity(s, p));
    p.wipeCD = 0;
    p.pullCD = 0;
  }
  if (rolling && p.rollCD === 0 && p.perks.includes('H') && isAlive(p)) {
    floatText(s, PERK_TEXT.rollReady, p.x, p.y - 34, COLORS.gold, 1);
    a11y(s, PERK_TEXT.rollReadyA11y, p.pid);
  }
  if (pulling && p.pullCD === 0 && p.perks.includes('C')) {
    p.pullReadyT = PULL_READY_SECONDS;
    if (!isAlive(p)) return;    // no fanfare for a player who is out or mid-respawn (the ring still shows)
    floatText(s, PERK_TEXT.pullReady, p.x, p.y - 34, COLORS.cyan, 1.15);
    sound(s, 'power', p.pid);
    tellPlayer(s, p, PERK_TEXT.pullReadyCaption, 2.5);
  }
}

// Whether the action press would do something now (the HUD greys the touch button otherwise). Nothing works while a
// rule card or the walk-on holds the controls.
export function canUsePerkAction(s: Sim, p: Player): boolean {
  if (!perksEnabled(s) || !isAlive(p) || s.w.config.kind === 'demo' || inputBlocked(s)) return false;
  const phase = s.w.phase;
  switch (actionPerk(p)) {
    case 'H': return !p.vehicle && p.rollCD <= 0 && p.rollT <= 0 && ROLL_PHASES.includes(phase);
    case 'A': return phase !== 'transition' && p.wipes > 0 && p.wipeCD <= 0 && p.rollT <= 0;
    case 'B': return THROW_PHASES.includes(phase) && !p.vehicle && !!p.storedWeapon;
    case 'C': return phase !== 'transition' && p.pullCD <= 0;
    default: return false;
  }
}

// The action press (Space, left trigger, the touch perk button). Returns whether anything happened.
export function usePerkAction(s: Sim, p: Player): boolean {
  if (!canUsePerkAction(s, p)) return false;
  switch (actionPerk(p)) {
    case 'H': return startRoll(s, p);
    case 'A': return useWipe(s, p, false);
    case 'B': return throwAndSwap(s, p);
    case 'C': return pullItems(s, p);
    default: return false;
  }
}

// The HUD's perk line, the touch perk button's label and its accessible label, e.g. "WIPE 1/1", "USE WIPE" and
// "Use stored screen wipe".
export function perkStatus(s: Sim, p: Player): {status: string; button: string; aria: string} {
  return {...perkLine(s, p), aria: perkAria(s, p)};
}

// The perk the HUD's perk line speaks for: the action perk, else the first equipped.
const shownPerk = (p: Player): PerkId | null => actionPerk(p) ?? p.perks[0] ?? null;

function perkAria(s: Sim, p: Player): string {
  const perk = shownPerk(p);
  if (!perksEnabled(s)) return PERK_ARIA.off;
  if (!perk) return PERK_ARIA.none;
  return perk === 'A' || perk === 'B' || perk === 'C' ? PERK_ARIA[perk] : STARTING_PERKS[perk].hint;
}

function perkLine(s: Sim, p: Player): {status: string; button: string} {
  if (!perksEnabled(s)) return {status: PERK_STATUS.off, button: PERK_BUTTON.off};
  const T = PERK_STATUS, B = PERK_BUTTON;
  switch (shownPerk(p)) {
    case 'A': return {status: `${T.wipe}${p.wipes}/${wipeCapacity(s, p)}`, button: B.A};
    case 'B': return {status: p.storedWeapon ? T.stored + weaponName(p.storedWeapon) : T.storedEmpty, button: B.B};
    case 'C': return p.pullCD > 0 ? {status: `${T.pull}${p.pullCD.toFixed(1)}s`, button: `${Math.ceil(p.pullCD)}s`}
      : {status: T.pull + T.ready, button: B.C};
    case 'D': return {status: T.noLimit, button: B.D};
    case 'E': return {status: `${T.specials}${p.weaponSlots.length}/3`, button: B.E};
    case 'F': return {status: T.specialist + specialistLevel(s, p), button: B.F};
    case 'G': return {status: T.gifts, button: B.G};
    case 'H': return {status: p.rollT > 0 ? T.rolling : p.rollCD > 0 ? `${T.roll}${p.rollCD.toFixed(1)}s`
      : T.roll + T.ready, button: p.rollCD > 0 ? `${p.rollCD.toFixed(1)}s` : B.H};
    default: return {status: T.none, button: B.none};
  }
}

// Call when the show enters a room (after the circuit changes rooms, before players are placed). Each player keeps
// the guns the new room allows (sim/weapons carryIntoRoom). Where perks go off, the perks' extra guns (Triple
// Threat's other slots, the Two-Gun reserve) are put aside, and they come back when perks work again.
export function switchRoomPerks(s: Sim, from: RoomId | null): void {
  if (from === null) return;
  const enabled = perksEnabled(s), was = perksEnabledIn(s, from);
  for (const p of s.w.players) {
    if (was && !enabled) putExtrasAside(p);
    else if (!was && enabled) bringExtrasBack(p);
    carryIntoRoom(s, p);
    if (!enabled) { p.rollT = 0; p.pullT = 0; p.pullReadyT = 0; }
  }
}

function putExtrasAside(p: Player): void {
  if (!p.weaponSlots.length && !p.storedWeapon) return;
  p.savedInventory = copyInventory(p);
  p.weaponSlots = [];
  p.storedWeapon = null; p.storedWeaponT = 0; p.storedWeaponMax = 0;
}

// The extras come back around the gun in hand: Triple Threat leads with it, then the other slots put aside.
function bringExtrasBack(p: Player): void {
  const saved = p.savedInventory;
  p.savedInventory = null;
  if (!saved) return;
  const carried = saved.weaponSlots[0]?.type ?? null, special = isBaseGun(p.weapon) ? null : p.weapon;
  if (p.perks.includes('E')) {
    const rest = saved.weaponSlots.filter(slot => slot.type !== carried && slot.type !== special);
    p.weaponSlots = [...(special ? [{type: special, t: p.weaponT, max: p.weaponMax, fireT: 0}] : []), ...rest]
      .slice(0, 3);
  }
  if (saved.storedWeapon && saved.storedWeapon !== special) {
    p.storedWeapon = saved.storedWeapon; p.storedWeaponT = saved.storedWeaponT;
    p.storedWeaponMax = saved.storedWeaponMax;
  }
}
