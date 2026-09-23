import { X_SPECS } from '../rooms/experiment/data.js';
import { G_HEROES, G_NAMES } from '../rooms/gauntlet/data.js';
import { hDevSchema } from '../rooms/halo/dev.js';
import { rDevSchema } from '../rooms/robotron/dev.js';
import { tDevSchema } from '../rooms/tilt/dev.js';
import { BOOSTS } from '../content/boosts.js';
import { ENCOUNTERS } from '../content/encounters.js';
import { DEV_NAMES, ENEMY_SPECS } from '../content/enemies.js';
import { VEHICLE_STATS } from '../content/vehicles.js';
import { STARTING_PERKS, WEAPONS } from '../content/weapons.js';
import {
  DEV_DIAGNOSTIC_KEYS,
  DEV_GROUPS,
  DEV_SCHEMA,
  DEV_TOUR_ROUTE,
  dev,
  devChoice,
  devField,
  devGroup,
  devGunChoices,
  devRoomChoices,
} from './state.js';
import { roomSpawnProfile } from '../sim/circuit.js';
import { ROOMS } from '../sim/rooms.js';
import { SECRETS } from '../sim/secrets.js';
import { TUNING } from '../sim/tuning.js';
// Builds DEV_SCHEMA/DEV_GROUPS (called by devSchemaSetup).
export function devBuildSchema() {
  {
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
    devField(
      g,
      'player.infiniteAbility',
      'Unlimited wipes and no pull cooldown',
      TUNING['player.infiniteAbility'],
      0,
      1,
    );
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
    g = devGroup(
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
    g = devGroup(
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
    g = devGroup(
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
    devField(
      g,
      'geo.dashGap',
      'Time between repulsor charges',
      TUNING['geo.dashGap'],
      0.3,
      15,
      0.1,
      's',
      'Next charge',
    );
    devField(g, 'geo.pull', 'Black hole pull strength', TUNING['geo.pull'], 0, 4, 0.1, '×');
    devField(g, 'geo.range', 'Black hole base pull range', TUNING['geo.range'], 20, 600, 5, 'units');
    devField(g, 'geo.blast', 'Black hole base blast radius', TUNING['geo.blast'], 10, 600, 5, 'units', 'Next death');
    devField(g, 'geo.eat', 'Enemies before a black hole collapses', TUNING['geo.eat'], 1, 15, 1, 'enemies');
    g = devGroup(
      'rooms',
      'spawnAll',
      'Arrival controls',
      'The room still uses its normal enemy mix unless you choose an override.',
    );
    devField(g, 'spawn.rate', 'Arrival frequency multiplier', TUNING['spawn.rate'], 0.1, 8, 0.1, '×', 'Next group');
    devField(
      g,
      'spawn.freezeClock',
      'Wave timer does not advance',
      TUNING['spawn.freezeClock'],
      0,
      1,
      1,
      '',
      'Live',
      'Enemy arrivals continue. Useful for a long test.',
    );
    devField(g, 'spawn.surge', 'Enable timed enemy surges', true, 0, 1);
    devField(g, 'spawn.warning', 'Group warning time', 0.5, 0.1, 3, 0.05, 's', 'Next group');
    devField(
      g,
      'spawn.supplies',
      'Enable automatic weapon supplies',
      TUNING['spawn.supplies'],
      0,
      1,
      1,
      '',
      'Next supply',
    );
    devField(
      g,
      'spawn.hazards',
      'Enable room floor attacks',
      TUNING['spawn.hazards'],
      0,
      1,
      1,
      '',
      'Next attack',
      'Existing marks remain until they expire or you clear attacks.',
    );
    devChoice(
      g,
      'spawn.override',
      'Enemy mix override',
      TUNING['spawn.override'],
      { room: 'Use selected room rules', ...DEV_NAMES },
      'Next spawn',
      'Geometry types require the Geometry room. Other rooms keep their original mix.',
    );
    for (const [id, r] of Object.entries({ ...ROOMS, ...SECRETS })) {
      const e = ENCOUNTERS[id] ? roomSpawnProfile(id) : null;
      g = devGroup('rooms', 'room-' + id, r.name, r.challenge, false, id);
      if (e) {
        devField(g, 'room.' + id + '.seconds', 'Arrival duration', e.seconds, 1, 600, 1, 's', 'Restart room');
        devField(g, 'room.' + id + '.low', 'Early target count', e.target[0], 1, 150, 1, 'enemies', 'Next group');
        devField(g, 'room.' + id + '.high', 'Late target count', e.target[1], 1, 150, 1, 'enemies', 'Next group');
        devField(g, 'room.' + id + '.cap', 'Maximum active enemies', e.cap, 1, 200, 1, 'enemies', 'Next spawn');
        devField(g, 'room.' + id + '.burst', 'Base group size', e.burst, 1, 30, 1, 'enemies', 'Next group');
        devField(
          g,
          'room.' + id + '.interval',
          'Base group interval',
          e.interval,
          0.1,
          15,
          0.05,
          's',
          'Next group',
          'Adaptive pacing and group warning time also affect arrivals.',
        );
        devChoice(
          g,
          'room.' + id + '.mix',
          'Enemy mix',
          'room',
          { room: 'Original mix', ...DEV_NAMES },
          'Next spawn',
          'Geometry types require the Geometry room.',
        );
        devChoice(
          g,
          'room.' + id + '.doors',
          'Arrival doors',
          'original',
          {
            original: 'Original pattern',
            all: 'All doors',
            ns: 'North + south',
            ew: 'East + west',
            north: 'North only',
            east: 'East only',
            south: 'South only',
            west: 'West only',
          },
          'Next group',
        );
      }
      if (r.gun) devChoice(g, 'room.' + id + '.gun', 'First weapon supply', r.gun, devGunChoices, 'Restart room');
      if (e || id === 'house')
        devField(
          g,
          'room.' + id + '.supply',
          'Time between weapon supplies',
          id === 'house' ? 10 : 11.5,
          0.5,
          120,
          0.5,
          's',
          'Next supply',
        );
      if (r.hazard)
        devField(
          g,
          'room.' + id + '.hazard',
          'Time between floor attacks',
          r.hazard === 'heat' ? 5.2 : 6.8,
          0.5,
          60,
          0.1,
          's',
          'Next attack',
        );
      if (id === 'vault' || r.kind === 'secretBonus')
        devField(
          g,
          'room.' + id + '.bonus',
          'Prize room timer',
          TUNING['room.' + id + '.bonus'] ?? TUNING['room.goldroom.bonus'],
          1,
          300,
          1,
          's',
          'Restart room',
        );
    }
    g = devGroup(
      'boss',
      'bossMain',
      'Boss fight',
      'Choose any phase. Restart the boss for a clean test. Phase changes clear old attacks.',
    );
    devChoice(g, 'boss.startPhase', 'Starting phase', '1', {
      '1': '1 · Armored / twin cannons',
      '2': '2 · Breached / spiral + marks',
      '3': '3 · Meltdown / pulse + ram',
    });
    devField(g, 'boss.hp', 'Base health', TUNING['boss.hp'], 3, 50000, 10, 'HP', 'New boss / apply');
    devField(g, 'boss.hold', 'Hold current phase and prevent defeat', TUNING['boss.hold'], 0, 1);
    devField(
      g,
      'boss.attacks',
      'Enable boss shots and marked strikes',
      TUNING['boss.attacks'],
      0,
      1,
      1,
      '',
      'New attack',
      'Ram movement has a separate switch below.',
    );
    devField(
      g,
      'boss.frequency',
      'Shot frequency multiplier',
      TUNING['boss.frequency'],
      0.1,
      8,
      0.1,
      '×',
      'Next attack',
    );
    devField(
      g,
      'boss.bulletSpeed',
      'Boss shot speed multiplier',
      TUNING['boss.bulletSpeed'],
      0.1,
      4,
      0.1,
      '×',
      'New shot',
    );
    devField(g, 'boss.move', 'Normal movement multiplier', TUNING['boss.move'], 0, 4, 0.1, '×');
    devField(g, 'boss.adds', 'Enable reinforcements', TUNING['boss.adds'], 0, 1, 1, '', 'Next group');
    g = devGroup(
      'boss',
      'bossAdvanced',
      'Attack timing',
      'All times use game time. Shot frequency also scales the cannon, spiral, pulse, and mortar timers.',
      true,
    );
    devField(g, 'boss.phaseBreak', 'Pause between phases', TUNING['boss.phaseBreak'], 0, 10, 0.1, 's', 'Next phase');
    devField(g, 'boss.volley', 'Cannon volley interval', TUNING['boss.volley'], 0.15, 20, 0.05, 's', 'Next volley');
    devField(g, 'boss.volleyTell', 'Cannon warning time', 0.52, 0.1, 5, 0.02, 's', 'Next volley');
    devField(g, 'boss.spiral', 'Spiral shot interval', TUNING['boss.spiral'], 0.08, 5, 0.02, 's', 'Next shot');
    devField(g, 'boss.spiralTurn', 'Spiral rotation speed', TUNING['boss.spiralTurn'], 0.05, 4, 0.01, 'rad/s');
    devField(g, 'boss.mortar', 'Marked strike interval', TUNING['boss.mortar'], 0.5, 30, 0.1, 's', 'Next strike');
    devField(g, 'boss.mortarTell', 'Marked strike warning time', 1.5, 0.2, 10, 0.1, 's', 'Next strike');
    devField(
      g,
      'boss.mortarRadius',
      'Marked strike radius',
      TUNING['boss.mortarRadius'],
      8,
      100,
      1,
      'units',
      'Next strike',
    );
    devField(g, 'boss.pulse', 'Pulse interval', TUNING['boss.pulse'], 0.5, 30, 0.1, 's', 'Next pulse');
    devField(g, 'boss.pulseTell', 'Pulse warning time', 1.05, 0.1, 5, 0.05, 's', 'Next pulse');
    devField(g, 'boss.ram', 'Enable ram attack', TUNING['boss.ram'], 0, 1);
    devField(g, 'boss.ramSpeed', 'Ram speed', TUNING['boss.ramSpeed'], 30, 1200, 10, 'units/s');
    devField(g, 'boss.ramTell', 'Ram warning time', 1.15, 0.1, 5, 0.05, 's', 'Next ram');
    devField(g, 'boss.ramGap', 'Ram interval', TUNING['boss.ramGap'], 0.5, 30, 0.1, 's', 'Next ram');
    devField(g, 'boss.ramRest', 'Recovery after ram', TUNING['boss.ramRest'], 0.1, 10, 0.1, 's', 'Next ram');
    devField(g, 'boss.addDuration', 'Reinforcement duration', TUNING['boss.addDuration'], 0, 600, 1, 's');
    devField(g, 'boss.addRate', 'Reinforcement frequency', TUNING['boss.addRate'], 0.1, 8, 0.1, '×', 'Next group');
    devField(
      g,
      'boss.addCount',
      'Reinforcement group size multiplier',
      TUNING['boss.addCount'],
      0.25,
      4,
      0.25,
      '×',
      'Next group',
    );
    g = devGroup(
      'effects',
      'effectsMain',
      'Effects',
      'Performance limits still apply. Settings controls screen effects and neon glow.',
    );
    devField(
      g,
      'fx.particles',
      'Explosion spark count multiplier',
      TUNING['fx.particles'],
      0,
      3,
      0.1,
      '×',
      'New effect',
      'Shape fragments and ship trails remain.',
    );
    devField(g, 'fx.life', 'Neon particle life multiplier', TUNING['fx.life'], 0.1, 3, 0.1, '×', 'New effect');
    devField(g, 'fx.cap', 'Neon particle limit', TUNING['fx.cap'], 100, 5000, 100, 'particles');
    devField(g, 'fx.grid', 'Grid movement strength', TUNING['fx.grid'], 0, 3, 0.1, '×');
    devField(g, 'fx.glow', 'Neon glow strength', TUNING['fx.glow'], 0, 2, 0.1, '×');
    devField(g, 'fx.shake', 'Screen shake strength', TUNING['fx.shake'], 0, 2, 0.1, '×');
    devField(g, 'fx.flash', 'Screen flash strength', TUNING['fx.flash'], 0, 1, 0.1, '×');
    g = devGroup(
      'diagnostics',
      'diagnosticDisplay',
      'On-screen diagnostics',
      'Choose the information to show during a local test. The on-screen button and selected key toggle both the panel and visual inspection marks. F9 pauses; step through frames to inspect changes.',
    );
    devField(g, 'inspect.stats', 'Show diagnostics', false, 0, 1);
    devChoice(
      g,
      'inspect.key',
      'Toggle key',
      'Backquote',
      DEV_DIAGNOSTIC_KEYS,
      'Live',
      'Ignored while typing, holding modifiers, or outside a local test.',
    );
    devChoice(
      g,
      'inspect.position',
      'Panel position',
      'top-left',
      {
        'top-left': 'Top left',
        'top-right': 'Top right',
        'bottom-left': 'Bottom left',
        'bottom-right': 'Bottom right',
      },
      'Live',
    );
    devChoice(
      g,
      'inspect.size',
      'Text size',
      'normal',
      { compact: 'Compact', normal: 'Normal', large: 'Large' },
      'Live',
    );
    g = devGroup(
      'diagnostics',
      'diagnosticFields',
      'Information to inspect',
      'Values refresh four times per second without changing the simulation. Weapon timing follows the active room weapon rules.',
    );
    for (const [key, label, on] of [
      ['player', 'Player health, lives and protection', true],
      ['movement', 'Position and movement', false],
      ['weapons', 'Weapon inventory and timers', true],
      ['timing', 'Weapon firing and damage tuning', true],
      ['perks', 'Perks and ability cooldowns', true],
      ['boosts', 'Earned boost stacks', false],
      ['room', 'Room and tour progress', false],
      ['performance', 'Frame rate and entity counts', false],
      ['input', 'Held keys and aim', false],
    ])
      devField(g, 'inspect.' + key, label, on, 0, 1);
    g = devGroup(
      'diagnostics',
      'inspect',
      'Visual inspection',
      'Enable Show diagnostics to display these marks over the arena.',
    );
    devField(g, 'inspect.boxes', 'Show collision circles', false, 0, 1);
    devField(g, 'inspect.health', 'Show enemy health', false, 0, 1);
    devField(g, 'inspect.ids', 'Show enemy IDs', false, 0, 1);
    devField(g, 'inspect.ranges', 'Show pull and prize attraction ranges', false, 0, 1);
    g = devGroup(
      'diagnostics',
      'damageFeedback',
      'Damage feedback',
      'Floating numbers show actual enemy health lost (gold) and Ringfall shield damage (cyan). Local tests only, independently of Show diagnostics.',
    );
    devField(
      g,
      'inspect.damageNumbers',
      'Floating damage numbers',
      TUNING['inspect.damageNumbers'],
      0,
      1,
      1,
      '',
      'Live',
      'Numbers rise and fade after a hit. Saves with your Dev settings.',
    );
  }

  {
    let g = devGroup(
      'gauntlet',
      'gntStart',
      'Dungeon tests',
      'Start at the entrance, or go directly to the Hollow King. A hero replaces the blaster only inside this room.',
    );
    devChoice(
      g,
      'gnt.hero',
      'Dungeon hero',
      TUNING['gnt.hero'],
      Object.fromEntries(Object.entries(G_HEROES).map(([k, v]) => [k, v.name])),
      'Next room / apply hero',
    );
    devChoice(
      g,
      'gnt.startStage',
      'Dungeon start point',
      TUNING['gnt.startStage'],
      { dungeon: 'Full dungeon', boss: 'Hollow King fight' },
      'Restart room',
    );
    devField(
      g,
      'gnt.startPotions',
      'Starting potions',
      TUNING['gnt.startPotions'],
      0,
      8,
      1,
      'potions',
      'Next room / loadout',
    );
    devField(g, 'gnt.holdKing', 'Do not let the Hollow King die', TUNING['gnt.holdKing'], 0, 1);
    g = devGroup(
      'gauntlet',
      'gntSources',
      'Monster generators',
      'These control generator output, not a timed wave. Individual health and speed are in Enemies.',
    );
    devField(g, 'gnt.generators', 'Generators can spawn monsters', TUNING['gnt.generators'], 0, 1);
    devField(
      g,
      'gnt.genInterval',
      'Time between spawn groups',
      TUNING['gnt.genInterval'],
      0.2,
      30,
      0.1,
      's',
      'Next group',
    );
    devField(g, 'gnt.genBurst', 'Monsters per spawn group', TUNING['gnt.genBurst'], 1, 10, 1, 'monsters', 'Next group');
    devField(g, 'gnt.cap', 'Maximum dungeon enemies', TUNING['gnt.cap'], 8, 120, 1, 'enemies', 'Next spawn');
    devChoice(
      g,
      'gnt.mix',
      'Generator monster mix',
      TUNING['gnt.mix'],
      {
        original: 'Use each generator type',
        ...Object.fromEntries(
          Object.entries(G_NAMES).filter(([k]) => !['gGenerator', 'gWarden', 'gDeath'].includes(k)),
        ),
      },
      'Next spawn',
    );
    devField(g, 'gnt.supply', 'Time between weapon supplies', TUNING['gnt.supply'], 1, 120, 0.5, 's', 'Next supply');
    g = devGroup(
      'gauntlet',
      'gntHealth',
      'Vitality, food and potions',
      'A hit removes vitality in this room. Zero vitality costs one normal life. Invulnerability still blocks damage. Food does not disappear at full vitality.',
      true,
    );
    devField(
      g,
      'gnt.vitalityScale',
      'Hero vitality multiplier',
      TUNING['gnt.vitalityScale'],
      0.25,
      5,
      0.1,
      '×',
      'Next room / apply hero',
    );
    devField(g, 'gnt.damageTaken', 'Damage taken multiplier', TUNING['gnt.damageTaken'], 0, 5, 0.1, '×', 'Next hit');
    devField(
      g,
      'gnt.hitGrace',
      'Protection after a vitality hit',
      TUNING['gnt.hitGrace'],
      0.1,
      4,
      0.05,
      's',
      'Next hit',
    );
    devField(
      g,
      'gnt.drain',
      'Vitality drain per second',
      TUNING['gnt.drain'],
      0,
      5,
      0.05,
      'HP/s',
      'Live',
      'Drain alone cannot kill. It stops during protection and after combat.',
    );
    devField(g, 'gnt.foodHeal', 'Vitality per food pickup', TUNING['gnt.foodHeal'], 1, 500, 1, 'HP', 'Next pickup');
    devField(g, 'gnt.breakableFood', 'Player shots can destroy food', TUNING['gnt.breakableFood'], 0, 1);
    devField(g, 'gnt.foodDrop', 'Food drop chance', TUNING['gnt.foodDrop'], 0, 1, 0.005, '0–1', 'Next kill');
    devField(g, 'gnt.potionDrop', 'Potion drop chance', TUNING['gnt.potionDrop'], 0, 1, 0.005, '0–1', 'Next kill');
    devField(g, 'gnt.potionCap', 'Potion capacity', TUNING['gnt.potionCap'], 1, 8, 1, 'potions', 'Next pickup');
    devField(
      g,
      'gnt.potionDamage',
      'Potion damage',
      TUNING['gnt.potionDamage'],
      1,
      250,
      1,
      'HP',
      'Next use',
      'Death is removed by a potion regardless of this value.',
    );
    devField(g, 'gnt.potionRadius', 'Potion range', TUNING['gnt.potionRadius'], 50, 1000, 10, 'units', 'Next use');
    devField(
      g,
      'gnt.chestValue',
      'Cash per treasure chest',
      TUNING['gnt.chestValue'],
      0,
      50000,
      100,
      'cash',
      'Next chest',
    );
    g = devGroup(
      'gauntlet',
      'gntThreats',
      'Traps, Death and the King',
      'Existing attacks remain when a control is disabled. Use Clear hostile attacks to remove them.',
      true,
    );
    devField(g, 'gnt.traps', 'Enable spike traps', TUNING['gnt.traps'], 0, 1);
    devField(g, 'gnt.trapCycle', 'Spike trap cycle', TUNING['gnt.trapCycle'], 2, 20, 0.1, 's');
    devField(g, 'gnt.teleports', 'Enable floor teleport pads', TUNING['gnt.teleports'], 0, 1);
    devField(g, 'gnt.reaper', 'Death can enter the dungeon', TUNING['gnt.reaper'], 0, 1);
    devField(g, 'gnt.reaperGap', 'Time between Death checks', TUNING['gnt.reaperGap'], 5, 120, 1, 's', 'Next arrival');
    devField(
      g,
      'gnt.lobWarning',
      'Lobbed attack warning time',
      TUNING['gnt.lobWarning'],
      0.4,
      4,
      0.1,
      's',
      'New attack',
    );
    devField(g, 'gnt.lobRadius', 'Lobbed attack radius', TUNING['gnt.lobRadius'], 10, 90, 1, 'units', 'New attack');
    devField(
      g,
      'gnt.teleportGap',
      'Sorcerer teleport interval',
      TUNING['gnt.teleportGap'],
      1,
      30,
      0.5,
      's',
      'Next teleport',
    );
    devField(g, 'gnt.kingAttack', 'King attack interval', TUNING['gnt.kingAttack'], 0.5, 12, 0.1, 's', 'Next attack');
    devField(g, 'gnt.kingAdds', 'King can summon monsters', TUNING['gnt.kingAdds'], 0, 1);
    devField(g, 'gnt.kingCharge', 'King can charge in phase 3', TUNING['gnt.kingCharge'], 0, 1);
    for (const [id, h] of Object.entries(G_HEROES)) {
      g = devGroup(
        'gauntlet',
        'gntHero-' + id,
        h.name + ' / ' + h.weapon,
        'These are permanent dungeon weapons. Special gun pickups keep their original rules.',
        true,
      );
      devField(g, 'gnt.' + id + '.interval', 'Time between shots', h.rate, 0.04, 2, 0.01, 's', 'Next shot');
      devField(g, 'gnt.' + id + '.damage', 'Damage per shot', h.damage, 0.1, 30, 0.1, 'HP', 'Next shot');
      devField(g, 'gnt.' + id + '.shotSpeed', 'Shot speed', h.shotSpeed, 100, 1500, 10, 'units/s', 'Next shot');
    }
    g = devGroup(
      'gauntlet',
      'gntVisuals',
      'Dungeon effects',
      'Particle limits do not change combat. Screen Shake + Flash also lowers dungeon burst counts.',
      true,
    );
    devField(
      g,
      'gnt.particles',
      'Dungeon particle count multiplier',
      TUNING['gnt.particles'],
      0,
      3,
      0.1,
      '×',
      'Next burst',
    );
    devField(
      g,
      'gnt.particleCap',
      'Dungeon particle limit',
      TUNING['gnt.particleCap'],
      50,
      1500,
      25,
      'particles',
      'Next burst',
    );
  }

  tDevSchema();
  rDevSchema();
  hDevSchema();
  {
    let g = DEV_GROUPS.find((g) => g.id === 'tiltStart');
    devField(
      g,
      'tilt.groupSize',
      'Enemies per assault group',
      TUNING['tilt.groupSize'],
      1,
      30,
      1,
      'enemies',
      'Next group',
      'Original rate: 1 every 3.4 seconds. Default: 20 every 3.4 seconds. Active cap limits simultaneous enemies.',
    );
    devField(
      g,
      'tilt.waveSize',
      'Enemies in each assault',
      TUNING['tilt.waveSize'],
      20,
      600,
      1,
      'enemies',
      'Next room',
    );
    devChoice(
      g,
      'tilt.waveMix',
      'Assault enemy mix',
      TUNING['tilt.waveMix'],
      { mixed: 'Pinball / studio / mixed', pinball: 'Pinball enemies only' },
      'Next group',
    );
    devField(g, 'tilt.waveBreak', 'Pause between assaults', TUNING['tilt.waveBreak'], 0, 10, 0.5, 's', 'Next assault');
    devField(
      g,
      'tilt.bossAdds',
      'Boss reinforcements per phase',
      TUNING['tilt.bossAdds'],
      0,
      100,
      1,
      'enemies',
      'Next phase',
    );
    g = DEV_GROUPS.find((g) => g.id === 'gntThreats');
    devField(
      g,
      'gnt.kingSummonGap',
      'King reinforcement interval',
      TUNING['gnt.kingSummonGap'],
      2,
      30,
      0.5,
      's',
      'Next summon',
    );
    g = DEV_GROUPS.find((g) => g.id === 'gntSources');
    devField(
      g,
      'gnt.skipClassChoice',
      'Skip class choice in Dev tests',
      TUNING['gnt.skipClassChoice'],
      0,
      1,
      1,
      '',
      'Next room',
    );
  }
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
