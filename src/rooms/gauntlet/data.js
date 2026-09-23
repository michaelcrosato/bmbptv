// GAUNTLET / THE HOLLOW KEEP
// Original dungeon art and rules. The existing game owns controls, lives, perks and rewards.
/** @type {Record<string, number[]>} */
export const G_SPECS = {
  gGrunt: [2, 61, 11, 160],
  gGhost: [1, 76, 10, 130],
  gDemon: [3, 49, 12, 320],
  gLobber: [3, 42, 12, 360],
  gSorcerer: [4, 55, 12, 450],
  gDeath: [20, 65, 13, 1200],
  gGenerator: [24, 0, 18, 1000],
  gWarden: [850, 55, 27, 8500],
};
/** @type {Record<string, string>} */
export const G_NAMES = {
  gGrunt: 'Dungeon grunt',
  gGhost: 'Restless ghost',
  gDemon: 'Ember demon',
  gLobber: 'Bone lobber',
  gSorcerer: 'Veiled sorcerer',
  gDeath: 'Death',
  gGenerator: 'Monster generator',
  gWarden: 'The Hollow King',
};
/** @type {Record<string, { name: string, weapon: string, color: string, hp: number, speed: number, rate: number, damage: number, shotSpeed: number, desc: string }>} */
export const G_HEROES = {
  warrior: {
    name: 'WARRIOR',
    weapon: 'THROWN AXES',
    color: '#f3b564',
    hp: 120,
    speed: 0.95,
    rate: 0.27,
    damage: 3.1,
    shotSpeed: 445,
    desc: 'Heavy axes. 120 vitality. Strong single hits.',
  },
  valkyrie: {
    name: 'VALKYRIE',
    weapon: 'PIERCING SPEARS',
    color: '#9be9ee',
    hp: 100,
    speed: 1,
    rate: 0.22,
    damage: 1.9,
    shotSpeed: 650,
    desc: 'Spears pass through enemies. 100 vitality.',
  },
  wizard: {
    name: 'WIZARD',
    weapon: 'ARCANE BOLTS',
    color: '#b59dff',
    hp: 90,
    speed: 1,
    rate: 0.23,
    damage: 1.9,
    shotSpeed: 430,
    desc: 'Bolts burst on impact. 90 vitality.',
  },
  elf: {
    name: 'ELF',
    weapon: 'TWIN ARROWS',
    color: '#b8e685',
    hp: 90,
    speed: 1.16,
    rate: 0.16,
    damage: 1,
    shotSpeed: 740,
    desc: 'Two fast arrows per shot. 90 vitality. Fast movement.',
  },
};
// This room's own enemy fields a co-op host sends, after the common ones (net/snapshot.js). Changing the list
// changes the wire format: bump COOP_BUILD (net/state.js).
export const G_NET_FIELDS = Object.freeze(
  'gAge gPhase gPause gKind gKey gSource gAction gWindup gVX gVY gSummon'.split(' '),
);
// The room's hints, in order: they flash one at a time over its first 30 seconds, the first during the countdown
// ("T:" becomes the player's room-action key).
export const G_HINTS = Object.freeze([
  'BREAK THE DUNGEON',
  'Destroy 4 monster generators.',
  'Take 2 keys to the gold gate.',
  'T: potion. Save food for healing.',
]);
