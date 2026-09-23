import { C } from '../core/constants.js';
/** @type {Record<string, { name: string, color: string, rate: number, damage: number, bossDamage?: number, burnDamage?: number }>} */
export const WEAPONS = {
  minigun: { name: 'MINIGUN', color: '#f5eca0', rate: 0.042, damage: 1.12 },
  flame: { name: 'FLAME THROWER', color: '#ff9956', rate: 0.075, damage: 0.62, bossDamage: 0.95, burnDamage: 2.4 },
  blaster: { name: 'BLASTER', color: C.cyan, rate: 0.105, damage: 1 },
  spread: { name: 'SPREAD SHOT', color: C.gold, rate: 0.18, damage: 1 },
  rocket: { name: 'ROCKETS', color: '#ff9d62', rate: 0.24, damage: 5.5 },
  laser: { name: 'LASER', color: '#90e7fa', rate: 0.073, damage: 1.6 },
  rapid: { name: 'RAPID FIRE', color: C.pink, rate: 0.052, damage: 1 },
};
/** @type {Record<string, { name: string, hint: string }>} */
export const STARTING_PERKS = {
  A: { name: 'Wipe Pocket', hint: 'Start with a stored wipe. Space uses it.' },
  B: { name: 'Two-Gun Act', hint: 'Carry a spare weapon. Space throws and swaps.' },
  C: { name: 'Pull', hint: 'Space collects nearby items. Recharges in 10 seconds.' },
  D: { name: 'Forever Armed', hint: 'Special weapons never expire. Starting perks are disabled in themed rooms.' },
  E: {
    name: 'Triple Threat',
    hint: 'Fire up to three distinct specials together, each with half duration. Duplicates refresh; a fourth replaces the oldest. Starting perks are disabled in themed rooms.',
  },
  F: {
    name: 'Specialist',
    hint: 'Collect your equipped special again to upgrade and refresh it. Three levels per weapon. Changing weapons starts at level 1.',
  },
  G: { name: 'Double Deal', hint: 'Every sponsor gift you collect gives you twice its usual stat benefit.' },
  H: {
    name: 'Tactical Roll',
    hint: 'Space / left trigger rolls in your movement direction, or toward your aim. Invulnerable while rolling. Recharges in 3 seconds.',
  },
};
