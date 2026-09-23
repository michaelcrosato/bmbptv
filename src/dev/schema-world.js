import { ENCOUNTERS } from '../content/encounters.js';
import { DEV_NAMES } from '../content/enemies.js';
import { DEV_DIAGNOSTIC_KEYS, DEV_GROUPS, devChoice, devField, devGroup, devGunChoices } from './state.js';
import { roomSpawnProfile } from '../sim/circuit.js';
import { ROOMS } from '../sim/rooms.js';
import { SECRETS } from '../sim/secrets.js';
import { TUNING } from '../sim/tuning.js';
/** @typedef {import('./state.js').DevGroup} DevGroup */
// Dev panel: the rooms tab's groups.
export function devSchemaRooms() {
  let g = devGroup(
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
        /** @type {Record<string, number | boolean | string>} */ (TUNING)['room.' + id + '.bonus'] ??
          TUNING['room.goldroom.bonus'],
        1,
        300,
        1,
        's',
        'Restart room',
      );
  }
}
// Dev panel: the boss tab's groups.
export function devSchemaBoss() {
  let g = devGroup(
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
  devField(g, 'boss.frequency', 'Shot frequency multiplier', TUNING['boss.frequency'], 0.1, 8, 0.1, '×', 'Next attack');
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
}
// Dev panel: the effects tab's groups.
export function devSchemaEffects() {
  let g = devGroup(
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
}
// Dev panel: the diagnostics tab's groups.
export function devSchemaDiagnostics() {
  let g = devGroup(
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
  devChoice(g, 'inspect.size', 'Text size', 'normal', { compact: 'Compact', normal: 'Normal', large: 'Large' }, 'Live');
  g = devGroup(
    'diagnostics',
    'diagnosticFields',
    'Information to inspect',
    'Values refresh four times per second without changing the simulation. Weapon timing follows the active room weapon rules.',
  );
  for (const [key, label, on] of /** @type {[string, string, boolean][]} */ ([
    ['player', 'Player health, lives and protection', true],
    ['movement', 'Position and movement', false],
    ['weapons', 'Weapon inventory and timers', true],
    ['timing', 'Weapon firing and damage tuning', true],
    ['perks', 'Perks and ability cooldowns', true],
    ['boosts', 'Earned boost stacks', false],
    ['room', 'Room and tour progress', false],
    ['performance', 'Frame rate and entity counts', false],
    ['input', 'Held keys and aim', false],
  ]))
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
// Dev panel: fields added to the Tilt and Gauntlet groups after every room's own schema (keeps the panel order).
export function devSchemaRoomExtras() {
  let g = /** @type {DevGroup} */ (DEV_GROUPS.find((g) => g.id === 'tiltStart'));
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
  devField(g, 'tilt.waveSize', 'Enemies in each assault', TUNING['tilt.waveSize'], 20, 600, 1, 'enemies', 'Next room');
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
  g = /** @type {DevGroup} */ (DEV_GROUPS.find((g) => g.id === 'gntThreats'));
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
  g = /** @type {DevGroup} */ (DEV_GROUPS.find((g) => g.id === 'gntSources'));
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
