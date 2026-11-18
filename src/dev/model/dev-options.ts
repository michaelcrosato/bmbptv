// Dev Mode's own options: how a test starts (room, perk, weapon, health, door, tour), the game speed, the on-screen
// diagnostics and sponsor boost stacks. They share the tuning declaration shape so the panel treats every field alike,
// but they are not game tuning: the panel turns them into a run config and recorded commands.
import {DEV_TOUR_ORDER} from '../../content/content-api.ts';
import {lineText, t} from '../../lang/lang-api.ts';
import {boostStat, BOOSTS, devRoomCatalog, PERK_IDS, weaponName, type BoostId, type RoomRegistry, type WeaponId} from
  '../../sim/sim-api.ts';
import {defineTuning, type TuningDecl} from '../../tuning/tuning-api.ts';
import {TOOL_TEXT} from '../dev-text.data.ts';

const WEAPONS: readonly WeaponId[] = ['minigun', 'flame', 'blaster', 'shotgun', 'smg', 'rifle', 'spread', 'rocket',
  'laser', 'rapid'];
const OWN_GUNS: readonly WeaponId[] = ['blaster', 'shotgun', 'smg', 'rifle'];   // never a stored special
const START = 'Start a test', MORE = 'More start options', TOUR = 'Play all maps', CONTROLS = 'Test controls';
const SHOW = 'On-screen diagnostics', INFO = 'Information to inspect', MARKS = 'Visual inspection';

const weaponOptions = (withNone: boolean): Record<string, string> => {
  const out: Record<string, string> = withNone ? {none: 'None'} : {};
  for (const id of WEAPONS) if (!withNone || !OWN_GUNS.includes(id)) out[id] = lineText(weaponName(id));
  return out;
};

// The map tour: each room in the tour order that this build has, followed by its secret room.
export function devTourList(rooms: RoomRegistry): string[] {
  const rows = devRoomCatalog(rooms), out: string[] = [];
  for (const id of DEV_TOUR_ORDER) {
    if (!rows.some(r => r[0] === id)) continue;
    out.push(id);
    for (const [sid, , parent] of rows) if (parent === id) out.push(sid);
  }
  return out;
}

// Rooms a test can start in: the tour order first (each secret room after its parent), then any others.
export function devRoomOptions(rooms: RoomRegistry): Record<string, string> {
  const rows = devRoomCatalog(rooms), out: Record<string, string> = {};
  const label = (id: string) => {
    const row = rows.find(r => r[0] === id);
    return row ? lineText(row[1]) + (row[2] ? TOOL_TEXT.secret : '') : id;
  };
  for (const id of devTourList(rooms)) out[id] = label(id);
  for (const [id] of rows) if (!(id in out)) out[id] = label(id);
  return out;
}

function startOptions(rooms: RoomRegistry) {
  const perks: Record<string, string> = {none: 'No perk'};
  for (const id of PERK_IDS) perks[id] = t(`perk.${id.toLowerCase()}.name`);
  const roomChoices = devRoomOptions(rooms);
  const firstRoom = 'money' in roomChoices ? 'money' : Object.keys(roomChoices)[0] ?? 'money';
  return defineTuning('test', {
    mode: {type: 'select', def: 'single', options: {single: 'One room', all: 'Play all maps'}, label: 'Test mode',
      tab: 'quick', group: START, when: 'Next test'},
    room: {type: 'select', def: firstRoom, options: roomChoices, label: 'Start room', tab: 'quick', group: START,
      when: 'Next test'},
    perk: {type: 'select', def: 'deepPockets', options: perks, label: 'Perk', tab: 'quick', group: START,
      when: 'Next test'},
    weapon: {type: 'select', def: 'spread', options: weaponOptions(false), label: 'Starting weapon', tab: 'quick',
      group: START, when: 'Next test / loadout'},
    lives: {type: 'num', def: 3, min: 1, max: 99, step: 1, unit: 'HP', label: 'Starting health', tab: 'quick',
      group: START, when: 'Next test / loadout'},
    stored: {type: 'select', def: 'none', options: weaponOptions(true), label: 'Second special in hand',
      tab: 'quick', group: MORE, when: 'Next test / loadout', help: "Ripley's Believe It or Not only."},
    third: {type: 'select', def: 'none', options: weaponOptions(true), label: 'Third special in hand', tab: 'quick',
      group: MORE, when: 'Next test / loadout', help: "Ripley's Believe It or Not only."},
    weaponLevel: {type: 'num', def: 1, min: 1, max: 4, step: 1, unit: 'level', label: 'Particular starting level',
      tab: 'quick', group: MORE, when: 'Next test / loadout', help: 'Particular only.'},
    shield: {type: 'num', def: 0, min: 0, max: 600, step: 0.5, unit: 's', label: 'Starting shield', tab: 'quick',
      group: MORE, when: 'Next test / loadout'},
    entry: {type: 'select', def: '2', options: {0: 'North', 1: 'East', 2: 'South', 3: 'West'}, label: 'Entry door',
      tab: 'quick', group: MORE, when: 'Next test'},
    skipIntro: {type: 'check', def: true, label: 'Skip room and boss introductions', tab: 'quick', group: MORE,
      when: 'Next test'},
  });
}

const TOUR_OPTIONS = defineTuning('tour', {
  delay: {type: 'num', def: 3, min: 0, max: 15, step: 0.5, unit: 's', label: 'Wait after a room clears',
    tab: 'quick', group: TOUR, when: 'Next clear'},
  refill: {type: 'check', def: false, label: 'Apply selected loadout in every room', tab: 'quick', group: TOUR,
    when: 'Next room', help: 'Off carries your earned inventory and boosts between rooms. On restores the test ' +
    'loadout and health.'},
});

const SPEED_OPTION = defineTuning('sim', {
  speed: {type: 'num', def: 1, min: 0.1, max: 4, step: 0.05, unit: '×', label: 'Game speed', tab: 'quick',
    group: CONTROLS, when: 'Live', help: 'Runs more or fewer simulation steps per second. Replays are unaffected.'},
});

const check = (label: string, group: string, def = false) =>
  ({type: 'check', def, label, tab: 'diagnostics', group, when: 'Live'}) as const;
const INSPECT_OPTIONS = defineTuning('inspect', {
  stats: check('Show diagnostics', SHOW),
  position: {type: 'select', def: 'top-left', options: {'top-left': 'Top left', 'top-right': 'Top right',
    'bottom-left': 'Bottom left', 'bottom-right': 'Bottom right'}, label: 'Panel position', tab: 'diagnostics',
  group: SHOW, when: 'Live'},
  size: {type: 'select', def: 'normal', options: {compact: 'Compact', normal: 'Normal', large: 'Large'},
    label: 'Text size', tab: 'diagnostics', group: SHOW, when: 'Live'},
  player: check('Player health and protection', INFO, true),
  movement: check('Position and movement', INFO),
  weapons: check('Weapon inventory and timers', INFO, true),
  timing: check('Weapon firing and damage tuning', INFO, true),
  perks: check('Perks and ability cooldowns', INFO, true),
  boosts: check('Earned boost stacks', INFO),
  room: check('Room and tour progress', INFO),
  performance: check('Frame rate, step time and entity counts', INFO),
  input: check('Input frame and aim', INFO),
  boxes: check('Show collision circles', MARKS),
  health: check('Show enemy health', MARKS),
  ids: check('Show enemy IDs', MARKS),
  ranges: check('Show pull and prize attraction ranges', MARKS),
  damageNumbers: {...check('Floating damage numbers', 'Damage feedback', true), help: 'Numbers rise and fade ' +
    'after a hit: gold for health, cyan for shields. Tests only.'},
});

function boostOptions(): readonly TuningDecl[] {
  return BOOST_IDS.map(id => ({key: `boost.${id}`, type: 'num', def: 0, min: 0, max: 30, step: 1, unit: 'stacks',
    label: lineText(boostStat(id)), tab: 'player', group: 'Sponsor boosts', when: 'Live'}) as TuningDecl);
}
export const BOOST_IDS = Object.keys(BOOSTS) as BoostId[];

// Every Dev Mode option, for this build's rooms.
export function devOptionDecls(rooms: RoomRegistry): readonly TuningDecl[] {
  return [...startOptions(rooms).decls, ...TOUR_OPTIONS.decls, ...SPEED_OPTION.decls, ...INSPECT_OPTIONS.decls,
    ...boostOptions()];
}
