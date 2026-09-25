// Perk tuning: the Bingo pocket and Retribution's blast, the roll, chain lightning, Adrenaline, Sneaky, the size
// perks, Pilot, Time and Particular. The pocket's and the roll's keys keep their legacy Dev Mode names and defaults;
// the rest are the owner's perk list's numbers.
import {defineTuning} from '../../tuning/tuning-api.ts';

const TAB = 'player';
const POCKET = 'Deep Pockets + Retribution', ROLL = 'I am Samus', ZAP = 'Heretic', RAGE = 'Rip and Tear';
const BODY = 'Sneaky + size perks', RIDE = 'Pilot + Time + Particular';

const POCKET_KEYS = {
  wipeCapacity: {type: 'num', def: 1, min: 1, max: 10, step: 1, unit: 'Bingos', label: 'Bingos a pocket holds',
    tab: TAB, group: POCKET},
  wipeCooldown: {type: 'num', def: 0.8, min: 0, max: 30, step: 0.1, unit: 's', label: 'Time between Bingos', tab: TAB,
    group: POCKET, when: 'next use'},
  wipeDamage: {type: 'num', def: 30, min: 0, max: 10000, step: 1, unit: 'HP', label: 'Bingo damage to enemies',
    tab: TAB, group: POCKET, help: 'Multiplied by the team health scale, so a Bingo hits as hard in co-op as in solo.'},
  wipeBossDamage: {type: 'num', def: 95, min: 0, max: 10000, step: 1, unit: 'HP', label: 'Bingo damage to the House',
    tab: TAB, group: POCKET},
  wipeProtection: {type: 'num', def: 1.1, min: 0, max: 30, step: 0.1, unit: 's', label: 'Protection after a Bingo',
    tab: TAB, group: POCKET},
  blastRadius: {type: 'num', def: 150, min: 10, max: 1200, step: 5, unit: 'units', label: 'Retribution blast radius',
    tab: TAB, group: POCKET, help: 'Before Bingo Radius bonuses (Retribution itself adds 25%).'},
} as const;

const ROLL_KEYS = {
  rollTime: {type: 'num', def: 0.38, min: 0.1, max: 2, step: 0.01, unit: 's', label: 'Roll time', tab: TAB,
    group: ROLL},
  rollCooldown: {type: 'num', def: 3, min: 0, max: 30, step: 0.1, unit: 's', label: 'Roll cooldown', tab: TAB,
    group: ROLL},
  rollSpeed: {type: 'num', def: 560, min: 100, max: 1600, step: 10, unit: 'units/s', label: 'Roll speed', tab: TAB,
    group: ROLL},
} as const;

const ZAP_KEYS = {
  zapCooldown: {type: 'num', def: 10, min: 0, max: 120, step: 0.5, unit: 's', label: 'Lightning cooldown', tab: TAB,
    group: ZAP},
  zapRange: {type: 'num', def: 260, min: 20, max: 1200, step: 10, unit: 'units', label: 'Reach to the first enemy',
    tab: TAB, group: ZAP},
  zapJump: {type: 'num', def: 170, min: 20, max: 1200, step: 10, unit: 'units', label: 'Jump between enemies',
    tab: TAB, group: ZAP},
  zapTargets: {type: 'num', def: 6, min: 1, max: 30, step: 1, unit: 'enemies', label: 'Enemies per cast', tab: TAB,
    group: ZAP},
  zapDamage: {type: 'num', def: 6, min: 0, max: 1000, step: 1, unit: 'HP', label: 'Lightning damage', tab: TAB,
    group: ZAP, help: 'Per enemy struck, times the damage bonus and the team health scale (as a Bingo is).'},
  zapStun: {type: 'num', def: 1, min: 0, max: 10, step: 0.1, unit: 's', label: 'Stun time', tab: TAB, group: ZAP},
} as const;

const RAGE_KEYS = {
  rageKill: {type: 'num', def: 2, min: 0, max: 100, step: 1, unit: 'points', label: 'Adrenaline per kill', tab: TAB,
    group: RAGE},
  rageMax: {type: 'num', def: 20, min: 1, max: 1000, step: 1, unit: 'points', label: 'Full Adrenaline', tab: TAB,
    group: RAGE},
  rageDrain: {type: 'num', def: 5, min: 0, max: 100, step: 0.5, unit: 'points/s', label: 'Adrenaline drain',
    tab: TAB, group: RAGE},
  rageGrace: {type: 'num', def: 2.4, min: 0, max: 30, step: 0.1, unit: 's', label: 'Drain starts after',
    tab: TAB, group: RAGE, help: 'Seconds without a kill before Adrenaline drains (the kill chain window).'},
} as const;

const BODY_KEYS = {
  sneakStill: {type: 'num', def: 1, min: 0, max: 10, step: 0.1, unit: 's', label: 'Stand still to go unseen',
    tab: TAB, group: BODY},
  giantScale: {type: 'num', def: 4, min: 1, max: 6, step: 0.25, unit: '×', label: 'Gigantaur size', tab: TAB,
    group: BODY},
  tinyScale: {type: 'num', def: 0.25, min: 0.1, max: 1, step: 0.05, unit: '×', label: 'Tiny Tim size', tab: TAB,
    group: BODY},
  giantHeal: {type: 'num', def: 3, min: 0, max: 20, step: 1, unit: 'HP', label: 'Gigantaur heal after a room',
    tab: TAB, group: BODY},
} as const;

const RIDE_KEYS = {
  pilotChance: {type: 'num', def: 0.1, min: 0, max: 1, step: 0.05, unit: '0–1', label: 'Pilot boarding chance bonus',
    tab: TAB, group: RIDE},
  pilotArmor: {type: 'num', def: 1, min: 0, max: 20, step: 1, unit: 'hits', label: 'Pilot extra armor', tab: TAB,
    group: RIDE},
  timeExtra: {type: 'num', def: 5, min: 0, max: 60, step: 0.5, unit: 's', label: 'Time: extra seconds', tab: TAB,
    group: RIDE, help: 'Added to vehicles, shields and the gold star (special weapons: the perk\'s Weapon Duration).'},
  timeSlow: {type: 'num', def: 0.75, min: 0.1, max: 1, step: 0.05, unit: '×', label: 'Time: enemy speed', tab: TAB,
    group: RIDE, when: 'New spawn', help: 'Enemies and their shots, while a contestant wears the perk.'},
  particularSeconds: {type: 'num', def: 3, min: 0, max: 60, step: 0.5, unit: 's',
    label: 'Particular: extra seconds per pickup', tab: TAB, group: RIDE},
} as const;

export const PERK_TUNING = defineTuning('ability', {...POCKET_KEYS, ...ROLL_KEYS, ...ZAP_KEYS, ...RAGE_KEYS,
  ...BODY_KEYS, ...RIDE_KEYS});
export const PERK_KEYS = PERK_TUNING.keys;
