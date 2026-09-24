// The eight starting perks (A-H): stored wipes, Two-Gun Act, Pull, Forever Armed, Triple Threat, Specialist, Double
// Deal and Tactical Roll. A, B, C and H act on the action press; D, E and F change the weapon inventory (sim/weapons);
// G doubles sponsor gifts (sim/rewards asks giftMultiplier). Perks are off in themed rooms and their secret rooms:
// their timers freeze there, and the weapon inventory is put aside at the door and given back on the way out.
import {inputBlocked} from '../broadcast/broadcast.ts';
import {isAlive, tellPlayer} from '../players/player-queries.ts';
import {PLAYER_KEYS} from '../players/players-tuning.ts';
import {copyInventory, resetWeaponInventory, restoreInventory, specialistLevel, weaponName}
  from '../weapons/weapons.ts';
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

// The perk in effect for this player here, or null.
export function currentPerk(s: Sim, p: Player): PerkId | null { return perksEnabled(s) ? p.perk : null; }

// Double Deal: sponsor gifts taken with perk G in effect give twice their value (rewards multiplies by this).
export function giftMultiplier(s: Sim, p: Player): number { return currentPerk(s, p) === 'G' ? 2 : 1; }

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
  if (rolling && p.rollCD === 0 && p.perk === 'H' && isAlive(p)) {
    floatText(s, PERK_TEXT.rollReady, p.x, p.y - 34, COLORS.gold, 1);
    a11y(s, PERK_TEXT.rollReadyA11y, p.pid);
  }
  if (pulling && p.pullCD === 0 && p.perk === 'C') {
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
  switch (p.perk) {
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
  switch (p.perk) {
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

function perkAria(s: Sim, p: Player): string {
  const perk = p.perk;
  if (!perksEnabled(s)) return PERK_ARIA.off;
  if (!perk) return PERK_ARIA.none;
  return perk === 'A' || perk === 'B' || perk === 'C' ? PERK_ARIA[perk] : STARTING_PERKS[perk].hint;
}

function perkLine(s: Sim, p: Player): {status: string; button: string} {
  if (!perksEnabled(s)) return {status: PERK_STATUS.off, button: PERK_BUTTON.off};
  const T = PERK_STATUS, B = PERK_BUTTON;
  switch (p.perk) {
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

// Call when the show enters a room (after the circuit changes rooms, before players are placed). Entering a perks-off
// room puts each player's inventory aside and hands out the blaster; perks-off to perks-off stays on the blaster (a
// themed room's guns do not travel into its secret room); coming back to a perks-on room restores it.
export function switchRoomPerks(s: Sim, from: RoomId | null): void {
  if (from === null) return;
  const enabled = perksEnabled(s), was = perksEnabledIn(s, from);
  if (enabled && was) return;
  for (const p of s.w.players) {
    if (!enabled) {
      if (was && !p.savedInventory) p.savedInventory = copyInventory(p);
      resetWeaponInventory(s, p);
      p.rollT = 0; p.pullT = 0; p.pullReadyT = 0;
    } else {
      if (p.savedInventory) restoreInventory(p, p.savedInventory);
      else resetWeaponInventory(s, p);
      p.savedInventory = null;
    }
  }
}
