import { X_SPECS } from '../rooms/experiment/data.js';
import { gDevSchema } from '../rooms/gauntlet/dev.js';
import { hDevSchema } from '../rooms/halo/dev.js';
import { rDevSchema } from '../rooms/robotron/dev.js';
import { tDevSchema } from '../rooms/tilt/dev.js';
import { BOOSTS } from '../content/boosts.js';
import { DEV_NAMES, ENEMY_SPECS } from '../content/enemies.js';
import { VEHICLE_STATS } from '../content/vehicles.js';
import { STARTING_PERKS, WEAPONS } from '../content/weapons.js';
import {
  devSchemaBoss,
  devSchemaDiagnostics,
  devSchemaEffects,
  devSchemaRoomExtras,
  devSchemaRooms,
} from './schema-world.js';
import {
  DEV_SCHEMA,
  DEV_TOUR_ROUTE,
  dev,
  devChoice,
  devField,
  devGroup,
  devGunChoices,
  devRoomChoices,
} from './state.js';
import { ROOMS } from '../sim/rooms.js';
import { SECRETS } from '../sim/secrets.js';
import { TUNING } from '../sim/tuning.js';
// Builds DEV_SCHEMA/DEV_GROUPS (called by devSchemaSetup).
export function devBuildSchema() {
  devSchemaQuick();
  devSchemaPlayer();
  devSchemaWeapons();
  devSchemaEnemies();
  devSchemaRooms();
  devSchemaBoss();
  devSchemaEffects();
  devSchemaDiagnostics();
  gDevSchema();
  tDevSchema();
  rDevSchema();
  hDevSchema();
  devSchemaRoomExtras();
}
// Dev panel: the quick tab's groups.
export function devSchemaQuick() {
  let g = devGroup(
    'quick',
    'start',
    'Start a test',
    'Choose any room, including secret rooms. No route or unlock is required.',
  );
  devChoice(g, 'test.mode', 'Test mode', 'single', {
    single: 'One room',
    all: 'Play all ' + DEV_TOUR_ROUTE.length + ' maps',
  });
  devChoice(g, 'test.room', 'Start room', 'geometry', devRoomChoices);
  devChoice(
    g,
    'test.perk',
    'Starting perk',
    'A',
    Object.fromEntries(Object.entries(STARTING_PERKS).map(([id, perk]) => [id, id + ' · ' + perk.name])),
  );
  devChoice(g, 'test.weapon', 'Starting weapon', 'spread', devGunChoices);
  devField(g, 'test.lives', 'Starting lives', 3, 1, 99, 1, 'lives', 'Next test / loadout');
  g = devGroup(
    'quick',
    'tour',
    'Play all maps',
    'Visit every normal, themed and secret room once. Each secret follows its parent. Choose a gift when offered; the tour continues after the room clears. F9 pauses for inspection.',
  );
  devField(g, 'tour.delay', 'Wait after a room clears', 3, 0, 15, 0.5, 's', 'Next clear');
  devField(
    g,
    'tour.refill',
    'Apply selected loadout in every room',
    false,
    0,
    1,
    1,
    '',
    'Next room',
    'Off carries your earned inventory and boosts between rooms. On restores the test loadout, lives and room equipment.',
  );
  g = devGroup(
    'quick',
    'loadoutAdvanced',
    'More start options',
    'Inventory, shield, entry door, and simulated team health.',
    true,
  );
  devChoice(g, 'test.stored', 'Reserve / second linked special', 'none', {
    none: 'Empty',
    ...Object.fromEntries(Object.entries(devGunChoices).filter(([k]) => k !== 'blaster')),
  });
  devChoice(g, 'test.third', 'Third linked special', 'none', {
    none: 'Empty',
    ...Object.fromEntries(Object.entries(devGunChoices).filter(([k]) => k !== 'blaster')),
  });
  devField(g, 'test.weaponLevel', 'Specialist starting level', 1, 1, 3, 1, 'level', 'Next test / loadout');
  devField(g, 'test.shield', 'Starting shield', 0, 0, 600, 0.5, 's', 'Next test / loadout');
  devChoice(g, 'test.entry', 'Entry door', '2', { '0': 'North', '1': 'East', '2': 'South', '3': 'West' });
  devField(g, 'test.skipIntro', 'Skip room and boss introductions', true, 0, 1, 1, '', 'Next room');
  devField(
    g,
    'test.healthScale',
    'Simulated team health',
    TUNING['test.healthScale'],
    1,
    4,
    1,
    'players',
    'New spawn',
    'Only enemy and boss health change. This does not add players.',
  );
  g = devGroup('quick', 'helpers', 'Test controls', 'These controls apply only after you start or enable a test.');
  devField(g, 'player.god', 'Invulnerable player', TUNING['player.god'], 0, 1);
  devField(g, 'player.infiniteWeapon', 'Weapon timers do not decrease', TUNING['player.infiniteWeapon'], 0, 1);
  devField(g, 'player.infiniteAbility', 'Unlimited wipes and no pull cooldown', TUNING['player.infiniteAbility'], 0, 1);
  devField(
    g,
    'sim.freezeAI',
    'Freeze enemy and boss behavior',
    TUNING['sim.freezeAI'],
    0,
    1,
    1,
    '',
    'Live',
    'Existing shots and effects continue.',
  );
  devField(g, 'spawn.stop', 'Pause enemy arrivals and wave timer', TUNING['spawn.stop'], 0, 1);
  devField(
    g,
    'enemy.fire',
    'Enemies can fire',
    TUNING['enemy.fire'],
    0,
    1,
    1,
    '',
    'New attack',
    'Shots already in flight remain.',
  );
  devField(g, 'sim.speed', 'Game speed', TUNING['sim.speed'], 0.1, 3, 0.1, '×');
}
// Dev panel: the player tab's groups.
export function devSchemaPlayer() {
  let g = devGroup(
    'player',
    'movement',
    'Player settings',
    'Movement and damage settings also use any sponsor boosts from the current run.',
  );
  devField(g, 'player.speed', 'Movement speed', 205, 20, 650, 5, 'units/s');
  devField(g, 'player.damage', 'Weapon damage multiplier', TUNING['player.damage'], 0, 20, 0.1, '×', 'New shot');
  devField(
    g,
    'player.fireRate',
    'Weapon fire frequency',
    TUNING['player.fireRate'],
    0.1,
    8,
    0.1,
    '×',
    'New shot',
    '2 means twice as many shots per second.',
  );
  devField(g, 'player.magnet', 'Prize attraction range multiplier', TUNING['player.magnet'], 0, 10, 0.1, '×');
  devField(
    g,
    'player.shieldSeconds',
    'Shield pickup duration',
    TUNING['player.shieldSeconds'],
    0,
    600,
    0.5,
    's',
    'Next pickup',
  );
  devField(
    g,
    'player.respawnInvuln',
    'Invulnerability after a life is lost',
    TUNING['player.respawnInvuln'],
    0,
    30,
    0.1,
    's',
    'Next hit',
  );
  g = devGroup(
    'player',
    'protection',
    'Invulnerability pickup',
    'Collect a gold star to block damage. A second star resets the timer; it does not add time.',
  );
  devField(
    g,
    'pickup.invulnerabilitySeconds',
    'Invulnerability pickup duration',
    TUNING['pickup.invulnerabilitySeconds'],
    0,
    120,
    0.5,
    's',
    'Next pickup',
  );
  devField(
    g,
    'pickup.invulnerabilityDrop',
    'Invulnerability drop chance',
    TUNING['pickup.invulnerabilityDrop'],
    0,
    1,
    0.005,
    '0–1',
    'Next defeat',
    '0.015 means a 1.5% chance per defeated enemy. This is separate from other drops. Wipes and chain reactions do not drop this item.',
  );
  g = devGroup(
    'player',
    'wipe',
    'A · Wipe Pocket',
    'Capacity changes apply now. Use Refill abilities to fill all slots.',
    true,
  );
  devField(g, 'ability.wipeCapacity', 'Wipe capacity', TUNING['ability.wipeCapacity'], 1, 10, 1, 'wipes');
  devField(
    g,
    'ability.wipeCooldown',
    'Time between wipes',
    TUNING['ability.wipeCooldown'],
    0,
    30,
    0.1,
    's',
    'Next use',
  );
  devField(
    g,
    'ability.wipeDamage',
    'Wipe damage to enemies',
    TUNING['ability.wipeDamage'],
    0,
    10000,
    1,
    'HP',
    'Next use',
  );
  devField(
    g,
    'ability.wipeBossDamage',
    'Wipe damage to the House',
    TUNING['ability.wipeBossDamage'],
    0,
    10000,
    1,
    'HP',
    'Next use',
  );
  devField(
    g,
    'ability.wipeProtection',
    'Protection after a wipe',
    TUNING['ability.wipeProtection'],
    0,
    30,
    0.1,
    's',
    'Next use',
  );
  g = devGroup(
    'player',
    'throw',
    'B · Two-Gun Act',
    'The stored weapon keeps its remaining time. Equip a stored weapon in Quick Test.',
    true,
  );
  devField(
    g,
    'ability.throwDamage',
    'Thrown weapon damage',
    TUNING['ability.throwDamage'],
    0,
    1000,
    0.5,
    'HP',
    'Next throw',
  );
  devField(
    g,
    'ability.throwSpeed',
    'Thrown weapon speed',
    TUNING['ability.throwSpeed'],
    20,
    1600,
    10,
    'units/s',
    'Next throw',
  );
  devField(
    g,
    'ability.throwLife',
    'Thrown weapon flight time',
    TUNING['ability.throwLife'],
    0.1,
    5,
    0.05,
    's',
    'Next throw',
  );
  g = devGroup(
    'player',
    'pull',
    'C · Pull',
    'The pull is instant. Flash time changes the display, not the pull duration.',
    true,
  );
  devField(g, 'ability.pullCooldown', 'Pull cooldown', TUNING['ability.pullCooldown'], 0, 120, 0.5, 's', 'Next use');
  devField(g, 'ability.pullRange', 'Pull range', TUNING['ability.pullRange'], 5, 1200, 5, 'units', 'Next use');
  devField(g, 'ability.pullFlash', 'Pull flash time', TUNING['ability.pullFlash'], 0.05, 1, 0.01, 's', 'Next use');
  g = devGroup(
    'player',
    'vehicles',
    'Vehicles',
    'Boarding changes affect the next eligible vehicle. Drive speed applies now.',
    true,
  );
  devField(g, 'vehicle.chance', 'Boarding chance', TUNING['vehicle.chance'], 0, 1, 0.05, '0–1', 'Next roll');
  devField(g, 'vehicle.band', 'Boarding health threshold', TUNING['vehicle.band'], 1, 20, 1, 'HP', 'Next hit');
  devField(g, 'vehicle.time', 'Vehicle life', TUNING['vehicle.time'], 1, 600, 1, 's', 'Next board');
  devField(g, 'vehicle.armor', 'Vehicle armor hits', TUNING['vehicle.armor'], 1, 20, 1, 'hits', 'Next board');
  devField(
    g,
    'vehicle.entryProtection',
    'Vehicle entry invulnerability',
    TUNING['vehicle.entryProtection'],
    0,
    30,
    0.1,
    's',
    'Next board',
    'Damage cannot use armor during this time. The vehicle life timer continues.',
  );
  devField(g, 'vehicle.freezeTimer', 'Vehicle timer does not decrease', TUNING['vehicle.freezeTimer'], 0, 1);
  for (const [id, v] of Object.entries(VEHICLE_STATS))
    devField(g, 'vehicle.' + id + '.drive', v.label + ' drive speed', v.drive, 20, 650, 5, 'units/s');
  g = devGroup(
    'player',
    'boosts',
    'Sponsor boosts',
    'Set the number of boost stacks for this test. These values apply to the current player.',
    true,
  );
  for (const [id, v] of Object.entries(BOOSTS)) devField(g, 'boost.' + id, v.stat, 0, 0, 30, 1, 'stacks');
}
// Dev panel: the weapons tab's groups.
export function devSchemaWeapons() {
  let g = devGroup(
    'weapons',
    'weaponAll',
    'All weapons',
    'Duration changes apply to the next pickup or equip action. Existing shots keep their values.',
  );
  devField(
    g,
    'weapon.durationScale',
    'Special weapon duration',
    TUNING['weapon.durationScale'],
    0.1,
    20,
    0.1,
    '×',
    'Next equip',
  );
  for (const [id, w] of Object.entries(WEAPONS)) {
    g = devGroup('weapons', 'weapon-' + id, w.name, 'Edit this weapon. Use Equip to test it now.', false, id);
    devField(
      g,
      'weapon.' + id + '.interval',
      'Time between shots',
      w.rate,
      0.02,
      3,
      0.001,
      's',
      'New shot',
      'Lower values increase fire frequency. The player fire multiplier also applies.',
    );
    devField(
      g,
      'weapon.' + id + '.baseDamage',
      'Base damage',
      w.damage,
      0,
      200,
      0.01,
      'HP',
      'New shot',
      'Per projectile, pellet, ray or flame hit, before multipliers and Specialist upgrades. Themed replacement weapons use their own damage rules.',
    );
    devField(g, 'weapon.' + id + '.damage', 'Damage multiplier', 1, 0, 20, 0.1, '×', 'New shot');
    if (id !== 'blaster')
      devField(g, 'weapon.' + id + '.seconds', 'Time per pickup', 7, 0.1, 600, 0.5, 's', 'Next equip');
    if (!['flame', 'minigun'].includes(id)) {
      devField(
        g,
        'weapon.' + id + '.speed',
        'Shot speed',
        id === 'rocket' ? 410 : id === 'laser' ? 880 : 680,
        40,
        1800,
        10,
        'units/s',
        'New shot',
      );
      devField(g, 'weapon.' + id + '.life', 'Shot flight time', 1.7, 0.1, 8, 0.1, 's', 'New shot');
    }
    if (id === 'spread') {
      devField(
        g,
        'weapon.spread.pellets',
        'Shots per burst',
        TUNING['weapon.spread.pellets'],
        1,
        15,
        1,
        'shots',
        'New shot',
      );
      devField(
        g,
        'weapon.spread.angle',
        'Half spread angle',
        TUNING['weapon.spread.angle'],
        0,
        1.5,
        0.01,
        'rad',
        'New shot',
      );
    }
    if (id === 'rocket')
      devField(
        g,
        'weapon.rocket.blast',
        'Explosion damage radius',
        TUNING['weapon.rocket.blast'],
        5,
        240,
        1,
        'units',
        'Impact',
      );
    if (id === 'laser')
      devField(
        g,
        'weapon.laser.pierce',
        'Shots pass through enemies',
        TUNING['weapon.laser.pierce'],
        0,
        1,
        1,
        '',
        'Impact',
      );
    if (id === 'minigun')
      devField(
        g,
        'weapon.minigun.range',
        'Ray length (0 = full arena)',
        TUNING['weapon.minigun.range'],
        0,
        3000,
        10,
        'units',
        'New shot',
        'Full arena follows the world boundaries in either camera view. Dungeon walls still stop shots.',
      );
    if (id === 'flame') {
      devField(
        g,
        'weapon.flame.bossDamage',
        'Base damage to the House',
        w.bossDamage,
        0,
        200,
        0.01,
        'HP',
        'New hit',
        'Per flame hit before multipliers. The House takes direct damage only, without a burn.',
      );
      devField(
        g,
        'weapon.flame.burnDamage',
        'Base burn damage',
        w.burnDamage,
        0,
        200,
        0.1,
        'HP/s',
        'New hit',
        'Before player, weapon and burn damage multipliers. Burn ticks every 0.2 seconds.',
      );
      devField(g, 'weapon.flame.range', 'Flame range', TUNING['weapon.flame.range'], 20, 500, 5, 'units', 'New shot');
      devField(
        g,
        'weapon.flame.angle',
        'Half cone angle',
        TUNING['weapon.flame.angle'],
        0.05,
        1.4,
        0.01,
        'rad',
        'New shot',
      );
      devField(g, 'weapon.flame.burn', 'Burn duration', TUNING['weapon.flame.burn'], 0, 15, 0.05, 's', 'New hit');
      devField(
        g,
        'weapon.flame.burnPower',
        'Burn damage multiplier',
        TUNING['weapon.flame.burnPower'],
        0,
        10,
        0.1,
        '×',
        'New hit',
      );
    }
  }
}
// Dev panel: the enemies tab's groups.
export function devSchemaEnemies() {
  let g = devGroup(
    'enemies',
    'enemyAll',
    'All enemies',
    'Per-type settings and these multipliers combine. Health changes preserve the current health percentage.',
  );
  devField(g, 'enemy.hp', 'Health multiplier', TUNING['enemy.hp'], 0.1, 20, 0.1, '×', 'New spawn / apply');
  devField(g, 'enemy.speed', 'Movement speed multiplier', TUNING['enemy.speed'], 0, 5, 0.1, '×', 'New spawn / apply');
  devField(
    g,
    'enemy.frequency',
    'Shot frequency multiplier',
    TUNING['enemy.frequency'],
    0.1,
    8,
    0.1,
    '×',
    'Next attack',
  );
  devField(
    g,
    'enemy.bulletSpeed',
    'Enemy shot speed multiplier',
    TUNING['enemy.bulletSpeed'],
    0.1,
    5,
    0.1,
    '×',
    'New shot',
  );
  for (const [id, spec] of Object.entries(ENEMY_SPECS)) {
    g = devGroup(
      'enemies',
      'enemy-' + id,
      DEV_NAMES[id],
      'Spawn this type below, or apply these values to enemies already in the room.',
      false,
      id,
    );
    devField(g, 'enemy.' + id + '.hp', 'Base health', spec[0], 0.1, 5000, 0.1, 'HP', 'New spawn / apply');
    devField(g, 'enemy.' + id + '.speed', 'Base movement speed', spec[1], 0, 600, 1, 'units/s', 'New spawn / apply');
    devField(g, 'enemy.' + id + '.radius', 'Collision radius', spec[2], 3, 60, 1, 'units', 'New spawn / apply');
    devField(g, 'enemy.' + id + '.value', 'Score per kill', spec[3], 0, 100000, 10, 'points', 'New spawn / apply');
    if (
      Object.hasOwn(X_SPECS, id) ||
      [
        'tEngine',
        'tSentry',
        'gunner',
        'tank',
        'jeep',
        'helicopter',
        'gDemon',
        'gLobber',
        'gSorcerer',
        'gWarden',
      ].includes(id)
    ) {
      devField(g, 'enemy.' + id + '.frequency', 'Shot frequency multiplier', 1, 0.1, 8, 0.1, '×', 'Next attack');
      devField(g, 'enemy.' + id + '.bulletSpeed', 'Shot speed multiplier', 1, 0.1, 4, 0.1, '×', 'New shot');
    }
  }
  g = devGroup(
    'enemies',
    'enemyGeo',
    'Geometry behavior',
    'Extra settings for splitters, snakes, shields, and black holes.',
    true,
  );
  devField(g, 'geo.children', 'Shards per splitter', TUNING['geo.children'], 0, 12, 1, 'shards', 'Next death');
  devField(g, 'geo.tail', 'Snake tail length', TUNING['geo.tail'], 3, 30, 1, 'links', 'New spawn');
  devField(g, 'geo.shield', 'Repulsor front shield', TUNING['geo.shield'], 0, 1);
  devField(g, 'geo.dash', 'Repulsor charge speed', TUNING['geo.dash'], 20, 600, 5, 'units/s');
  devField(g, 'geo.dashGap', 'Time between repulsor charges', TUNING['geo.dashGap'], 0.3, 15, 0.1, 's', 'Next charge');
  devField(g, 'geo.pull', 'Black hole pull strength', TUNING['geo.pull'], 0, 4, 0.1, '×');
  devField(g, 'geo.range', 'Black hole base pull range', TUNING['geo.range'], 20, 600, 5, 'units');
  devField(g, 'geo.blast', 'Black hole base blast radius', TUNING['geo.blast'], 10, 600, 5, 'units', 'Next death');
  devField(g, 'geo.eat', 'Enemies before a black hole collapses', TUNING['geo.eat'], 1, 15, 1, 'enemies');
}

// The dev panel's schema, default values and room lists come from the tuning and room tables, so they are built
// by the first boot step, once every table exists.
export function devSchemaSetup() {
  Object.assign(
    devRoomChoices,
    Object.fromEntries(
      [...Object.entries(ROOMS), ...Object.entries(SECRETS)].map(([id, r]) => [
        id,
        r.name + (SECRETS[id] ? ' · SECRET' : ''),
      ]),
    ),
  );
  // Every parent is followed by its secret room. Keep the normal campaign separate.
  const tour = [
    'money',
    'motor',
    'dead',
    'rotor',
    'cross',
    'furnace',
    'last',
    'vault',
    'house',
    'geometry',
    'gauntlet',
    'tilt',
  ];
  tour.push('robotron', 'halo', 'powder', 'haunted', 'paint', 'drift', 'train');
  DEV_TOUR_ROUTE.push(...tour.flatMap((id) => (ROOMS[id].secret ? [id, ROOMS[id].secret] : [id])));
  Object.freeze(DEV_TOUR_ROUTE);
  devBuildSchema();
  Object.assign(dev.values, Object.fromEntries(Object.values(DEV_SCHEMA).map((f) => [f.key, f.value])));
}
