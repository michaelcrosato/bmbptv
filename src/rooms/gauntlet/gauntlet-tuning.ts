// The Gauntlet's tuning: the gnt.* values (Dev Mode tab "Gauntlet"), each hero's weapon, and the shared values the
// room reads by their shared names.
import type {TuningDecl, TuningKey} from '../../tuning/tuning-api.ts';
import {defineTuning} from '../../tuning/tuning-api.ts';
import {GNT_HERO_IDS, GNT_HEROES, GNT_SPECS, GNT_TUNING_SPECS} from './gauntlet.data.ts';

export const GNT = defineTuning('gnt', GNT_TUNING_SPECS);

type HeroId = typeof GNT_HERO_IDS[number];

// Dev Mode's group names (developer text; players see the lines room.gauntlet.hero.* and enemy.<type>.name).
const HERO_GROUPS_EN: Readonly<Record<HeroId, string>> = {warrior: 'WARRIOR / THROWN AXES',
  valkyrie: 'VALKYRIE / PIERCING SPEARS', wizard: 'WIZARD / ARCANE BOLTS', elf: 'ELF / TWIN ARROWS'};
const ENEMY_GROUPS: Readonly<Record<keyof typeof GNT_SPECS, string>> = {
  gGrunt: 'Dungeon grunt', gGhost: 'Restless ghost', gDemon: 'Ember demon', gLobber: 'Bone lobber',
  gSorcerer: 'Veiled sorcerer', gDeath: 'Death', gGenerator: 'Monster generator', gWarden: 'The Hollow King',
};

function heroTuning(id: HeroId) {
  const h = GNT_HEROES[id], group = HERO_GROUPS_EN[id], tab = 'gauntlet';
  const help = 'These are permanent dungeon weapons. Special gun pickups keep their original rules.';
  return defineTuning(`gnt.${id}`, {
    interval: {type: 'num', def: h.rate, min: 0.04, max: 2, step: 0.01, unit: 's', label: 'Time between shots', tab,
      group, help, when: 'Next shot'},
    damage: {type: 'num', def: h.damage, min: 0.1, max: 30, step: 0.1, unit: 'HP', label: 'Damage per shot', tab,
      group, when: 'Next shot'},
    shotSpeed: {type: 'num', def: h.shotSpeed, min: 100, max: 1500, step: 10, unit: 'units/s', label: 'Shot speed',
      tab, group, when: 'Next shot'},
  });
}

const HERO_GROUPS = {warrior: heroTuning('warrior'), valkyrie: heroTuning('valkyrie'), wizard: heroTuning('wizard'),
  elf: heroTuning('elf')};
export const GNT_HERO_KEYS = {warrior: HERO_GROUPS.warrior.keys, valkyrie: HERO_GROUPS.valkyrie.keys,
  wizard: HERO_GROUPS.wizard.keys, elf: HERO_GROUPS.elf.keys};

// Each dungeon enemy's base stats (Dev Mode tab "Enemies"), under the shared names enemy.<type>.*.
const SHOOTERS: readonly string[] = ['gDemon', 'gSorcerer', 'gLobber', 'gWarden'];
function enemyDecls(type: keyof typeof GNT_SPECS): readonly TuningDecl[] {
  const [hp, speed, radius, value] = GNT_SPECS[type], group = ENEMY_GROUPS[type], tab = 'enemies', when = 'New spawn';
  const base = defineTuning(`enemy.${type}`, {
    hp: {type: 'num', def: hp, min: 0.1, max: 5000, step: 0.1, unit: 'HP', label: 'Base health', tab, group, when},
    speed: {type: 'num', def: speed, min: 0, max: 600, step: 1, unit: 'units/s', label: 'Base movement speed', tab,
      group, when},
    radius: {type: 'num', def: radius, min: 3, max: 60, step: 1, unit: 'units', label: 'Collision radius', tab, group,
      when},
    value: {type: 'num', def: value, min: 0, max: 100000, step: 10, unit: 'points', label: 'Score per kill', tab,
      group, when},
  }).decls;
  if (!SHOOTERS.includes(type)) return base;
  return [...base, ...defineTuning(`enemy.${type}`, {
    frequency: {type: 'num', def: 1, min: 0.1, max: 8, step: 0.1, unit: '×', label: 'Shot frequency multiplier', tab,
      group, when: 'Next attack'},
    bulletSpeed: {type: 'num', def: 1, min: 0.1, max: 4, step: 0.1, unit: '×', label: 'Shot speed multiplier', tab,
      group, when: 'New shot'},
  }).decls];
}

export const GNT_TUNING: readonly TuningDecl[] = [...GNT.decls, ...GNT_HERO_IDS.flatMap(id => HERO_GROUPS[id].decls),
  ...(Object.keys(GNT_SPECS) as (keyof typeof GNT_SPECS)[]).flatMap(enemyDecls)];

// Shared values declared elsewhere; read here by name with the shared defaults.
const flag = (name: string, def: boolean): TuningKey<boolean> => ({key: name, def});
const num = (name: string, def: number): TuningKey<number> => ({key: name, def});
export const GNT_SHARED = {
  god: flag('player.god', false), infiniteAbility: flag('player.infiniteAbility', false),
  damage: num('player.damage', 1), fireRate: num('player.fireRate', 1),
  spawnStop: flag('spawn.stop', false), spawnRate: num('spawn.rate', 1), supplies: flag('spawn.supplies', true),
  enemyFire: flag('enemy.fire', true), frequency: num('enemy.frequency', 1), bulletSpeed: num('enemy.bulletSpeed', 1),
  laserPierce: flag('weapon.laser.pierce', true), freezeAI: flag('sim.freezeAI', false),
  rocketBlast: num('weapon.rocket.blast', 61),
};
// enemy.<type>.frequency and enemy.<type>.bulletSpeed for the dungeon's ranged enemies and the King.
export const GNT_TYPE_FREQUENCY: Readonly<Record<string, TuningKey<number>>> =
  Object.fromEntries(SHOOTERS.map(t => [t, num(`enemy.${t}.frequency`, 1)]));
export const GNT_TYPE_BULLET_SPEED: Readonly<Record<string, TuningKey<number>>> =
  Object.fromEntries(SHOOTERS.map(t => [t, num(`enemy.${t}.bulletSpeed`, 1)]));
