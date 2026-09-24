// The eight starting perks (A-H): stored wipes, Two-Gun Act, Pull, Forever Armed, Triple Threat, Specialist,
// Double Deal and Tactical Roll. Themed rooms switch starting perks off.
// OWNER: wave-1 agent "players-weapons". The bodies below are the walking skeleton.
import type {Sim} from '../world/sim-context.ts';
import type {PerkId, Player} from '../world/world-types.ts';

export const STARTING_PERKS: Readonly<Record<PerkId, {name: string; hint: string}>> = {
  A: {name: 'Wipe Pocket', hint: 'Start with a stored wipe. Space uses it.'},
  B: {name: 'Two-Gun Act', hint: 'Carry a spare weapon. Space throws and swaps.'},
  C: {name: 'Pull', hint: 'Space collects nearby items. Recharges in 10 seconds.'},
  D: {name: 'Forever Armed', hint: 'Special weapons never expire. Starting perks are disabled in themed rooms.'},
  E: {name: 'Triple Threat', hint: 'Fire up to three distinct specials together, each with half duration. ' +
    'Duplicates refresh; a fourth replaces the oldest. Starting perks are disabled in themed rooms.'},
  F: {name: 'Specialist', hint: 'Collect your equipped special again to upgrade and refresh it. Three levels ' +
    'per weapon. Changing weapons starts at level 1.'},
  G: {name: 'Double Deal', hint: 'Every sponsor gift you collect gives you twice its usual stat benefit.'},
  H: {name: 'Tactical Roll', hint: 'Space / left trigger rolls in your movement direction, or toward your aim. ' +
    'Invulnerable while rolling. Recharges in 3 seconds.'},
};

export function perksEnabled(s: Sim): boolean { return !s.room?.flags.perksOff; }
// The perk in effect for this player here, or null.
export function currentPerk(s: Sim, p: Player): PerkId | null { return perksEnabled(s) ? p.perk : null; }

export function stepPerkTimers(s: Sim, p: Player): void {
  const dt = s.dt;
  p.wipeCD = Math.max(0, p.wipeCD - dt);
  p.pullCD = Math.max(0, p.pullCD - dt);
  p.pullT = Math.max(0, p.pullT - dt);
  p.rollCD = Math.max(0, p.rollCD - dt);
  p.rollT = Math.max(0, p.rollT - dt);
}

// Space / left trigger. Returns whether anything happened.
export function usePerkAction(_s: Sim, _p: Player): boolean { return false; }

// A screen wipe: from a stored wipe (perk A) or a picked-up wipe item.
export function useWipe(_s: Sim, _p: Player, _fromPickup: boolean): boolean { return false; }
