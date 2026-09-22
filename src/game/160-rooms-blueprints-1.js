// EXPERIMENTAL THEME ROOMS END
const SECRET_RULES = {
  ...X_SECRET_RULES,
  money: {
    maxHits: 0,
    seconds: 60,
    clue: 'Clear in 60s: 160 kills, an 80-kill chain, no hits or wipes.',
    met: (r) => r.kills >= 160 && r.chain >= 80,
    progress: (r) => r.kills + '/160 KILLS / ' + r.chain + '/80 CHAIN',
  },
  motor: {
    maxHits: 0,
    seconds: 75,
    clue: 'Clear in 75s: destroy or board 16 vehicles, an 80-kill chain, no hits or wipes.',
    met: (r) => r.vehicles >= 16 && r.chain >= 80,
    progress: (r) => r.vehicles + '/16 VEHICLES / ' + r.chain + '/80 CHAIN',
  },
  dead: {
    maxHits: 0,
    seconds: 75,
    clue: 'Clear in 75s: 200 fire kills, a 120-kill chain, no hits or wipes.',
    met: (r) => r.fire >= 200 && r.chain >= 120,
    progress: (r) => r.fire + '/200 FIRE KILLS / ' + r.chain + '/120 CHAIN',
  },
  rotor: {
    maxHits: 0,
    seconds: 90,
    clue: 'Clear in 90s: destroy or board 18 helicopters, a 100-kill chain, no hits or wipes.',
    met: (r) => r.air >= 18 && r.chain >= 100,
    progress: (r) => r.air + '/18 HELICOPTERS / ' + r.chain + '/100 CHAIN',
  },
  cross: {
    maxHits: 0,
    seconds: 90,
    clue: 'Clear in 90s: 240 kills, a 120-kill chain, no hits or wipes.',
    met: (r) => r.kills >= 240 && r.chain >= 120,
    progress: (r) => r.kills + '/240 KILLS / ' + r.chain + '/120 CHAIN',
  },
  furnace: {
    maxHits: 0,
    seconds: 95,
    clue: 'Clear in 95s: 220 fire kills, a 120-kill chain, no hits or wipes.',
    met: (r) => r.fire >= 220 && r.chain >= 120,
    progress: (r) => r.fire + '/220 FIRE KILLS / ' + r.chain + '/120 CHAIN',
  },
  last: {
    maxHits: 0,
    seconds: 105,
    clue: 'Clear in 105s: earn $150,000, destroy or board 24 vehicles, a 120-kill chain, no hits or wipes.',
    met: (r) => r.score >= 150000 && r.vehicles >= 24 && r.chain >= 120,
    progress: (r) => money(r.score) + '/ $150,000 / ' + r.vehicles + '/24 VEHICLES / ' + r.chain + '/120 CHAIN',
  },
  gauntlet: {
    maxHits: 0,
    seconds: 150,
    clue: 'Defeat the King in 150s with all 4 chests, no hits, wipes, potions or destroyed food.',
    met: (r) => r.gChests === 4 && r.gSummary?.bossDead && r.gSummary.foodLost === 0 && r.gSummary.potionsUsed === 0,
    progress: (r) => (r.gChests || 0) + '/4 CHESTS / PROTECT FOOD / NO POTIONS',
  },
  robotron: {
    maxHits: 0,
    clue: 'Rescue all 37 humans across five waves: none lost, missed or converted; no hits, wipes or EMP.',
    met: (r) =>
      r.rSaved === 37 &&
      r.rSummary?.history.length === 5 &&
      r.rSummary.total === 37 &&
      r.rSummary.lost === 0 &&
      r.rSummary.missed === 0 &&
      r.rSummary.converted === 0 &&
      r.rSummary.empUsed === 0,
    progress: (r) => (r.rSaved || 0) + '/37 HUMANS / PERFECT RESCUE / NO EMP',
  },
  tilt: {
    maxHits: 3,
    clue: 'Finish with 3 complete bumper circuits on one ball, no drains or overheats, at most 3 hits, no lives lost or wipes.',
    met: (r) =>
      (r.tCircuits || 0) >= 3 && r.tSummary?.drains === 0 && r.tSummary.overheats === 0 && r.tSummary.engineDown,
    progress: (r) => (r.tCircuits || 0) + '/3 CIRCUITS ON ONE BALL / NO DRAINS OR OVERHEATS',
  },
  halo: {
    maxHits: 3,
    seconds: 180,
    clue: 'Extract in 180s with all 3 Marines rallied and each at 80/100 health or better; at most 3 player hits, no lives lost or wipes.',
    met: (r) =>
      r.hBoss &&
      r.hSummary?.marines.length === 3 &&
      r.hSummary.marines.every((m) => m.saved && !m.dead && m.hp >= H_MARINE_HEALTH * 0.8),
    progress: (r) => (r.hMarines || 0) + '/3 RALLIED / KEEP EACH AT 80/100 HP',
  },
  vault: {
    maxHits: 0,
    clue: 'Collect all 230 prizes with at least 3 seconds left on the Vault timer.',
    met: (r) => r.prizes === 230 && r.vaultPerfect && r.vaultSecondsLeft >= 3,
    progress: (r) => r.prizes + '/230 PRIZES / FINISH WITH 3s LEFT',
  },
  house: {
    maxHits: 0,
    seconds: 90,
    clue: 'Defeat all three phases in 90s, no hits or wipes, with every player on at least 3 lives before the jackpot.',
    met: (r) => r.livesAtDefeat >= 3,
    progress: (r) =>
      (r.livesAtDefeat ??
        (coop.running ? Math.min(...coop.players.filter((q) => q.connected).map(coopLife)) : state.lives)) +
      ' MIN. LIVES / NEED 3 AT DEFEAT',
  },
};
const ROOMS = {
  powder: {
    name: 'POWDER KEG',
    short: 'POWDER KEG',
    tier: 2,
    theme: 'powder',
    kind: 'experiment',
    ports: [
      [0, 'haunted'],
      [1, 'train'],
      [2, 'cross'],
    ],
    secret: 'fusebox',
    clue: SECRET_RULES.powder.clue,
    challenge:
      'Blast open three powder magazines. Chain bombs through the brickwork. Defeat the Foreman with explosions.',
    spawn: 'Fuse runners, powder moles and the Foreman',
    gun: 'rapid',
    color: '#ecad75',
    pos: [570, 135],
  },
  haunted: {
    name: 'HAUNTED HOTEL',
    short: 'HAUNTED HOTEL',
    tier: 3,
    theme: 'haunted',
    kind: 'experiment',
    ports: [
      [0, 'paint'],
      [1, 'gauntlet'],
    ],
    secret: 'lostfound',
    clue: SECRET_RULES.haunted.clue,
    challenge:
      'Weaken spirits, tether them, and drag them onto a glowing trap. Capture nine, then capture the Night Porter.',
    spawn: 'Lobby wisps, possessed bellhops and the Night Porter',
    gun: 'spread',
    color: '#b1d9bd',
    pos: [570, 315],
  },
  paint: {
    name: 'PAINT THE TOWN',
    short: 'PAINT THE TOWN',
    tier: 3,
    theme: 'paint',
    kind: 'experiment',
    ports: [
      [0, 'drift'],
      [1, 'tilt'],
    ],
    secret: 'backlot',
    clue: SECRET_RULES.paint.clue,
    challenge:
      'Paint your routes. Stand on painted presses to claim all three. Paint beneath the Colour Director to expose its armor.',
    spawn: 'Splattershot crew, Splat Rollers and the Colour Director',
    gun: 'spread',
    color: '#f184b1',
    pos: [570, 405],
  },
  drift: {
    name: 'STAR DRIFT',
    short: 'STAR DRIFT',
    tier: 4,
    theme: 'drift',
    kind: 'experiment',
    ports: [
      [0, 'train'],
      [1, 'halo'],
    ],
    secret: 'observatory',
    clue: SECRET_RULES.drift.clue,
    challenge:
      'Thrust, coast and brake. Break wreckage for salvage; deliver twelve pieces to the centre. Defeat the Collector.',
    spawn: 'Scrap drones, salvage saucers and the Collector',
    gun: 'laser',
    color: '#91bedc',
    pos: [350, 495],
  },
  train: {
    name: 'HIGH NOON',
    short: 'HIGH NOON',
    tier: 4,
    theme: 'train',
    kind: 'experiment',
    ports: [
      [0, 'last'],
      [1, 'vault'],
    ],
    secret: 'mailcar',
    clue: SECRET_RULES.train.clue,
    challenge:
      'Aim at a roof and vault across. Recover three mail bags from the moving cars, then crack the Golden Engine.',
    spawn: 'Rail bandits, Gatling carriages and the Golden Engine',
    gun: 'spread',
    color: '#deb679',
    pos: [570, 495],
  },

  robotron: {
    name: 'ROBOTRON / LAST HUMAN',
    short: 'ROBOTRON',
    tier: 3,
    theme: 'robotron',
    kind: 'robotron',
    count: 5,
    ports: [
      [0, 'last'],
      [1, 'geometry'],
      [2, 'tilt'],
    ],
    secret: 'sanctuary',
    clue: SECRET_RULES.robotron.clue,
    challenge:
      'Five full-screen robot waves. Touch humans to rescue them. Push indestructible Hulks away. Destroy factories and Brains. Shoot down enemy shots. T uses a rescue-powered EMP. Clear killable robots, then use the safe rescue window.',
    spawn: 'Grunts, Hulks, Spheroids, Enforcers, Brains, Progs, Quarks, Tanks, and electrodes',
    gun: 'rapid',
    color: '#ffac88',
    pos: [135, 425],
    pattern: [0, 1, 2, 3],
  },
  tilt: {
    name: 'TILT / THE MILLION-DOLLAR MACHINE',
    short: 'TILT',
    tier: 3,
    theme: 'tilt',
    kind: 'tilt',
    count: 9,
    ports: [[0, 'last']],
    secret: 'coinreturn',
    clue: SECRET_RULES.tilt.clue,
    challenge:
      'Use steel balls to break three target banks. T catches a nearby ball; T again launches it. All nine targets start multiball. Defeat the Tilt Engine with steel balls when its core is green. Rapid launches overheat the magnet.',
    spawn: 'Coil mites, bank-shot sentries, ball thieves, and the Tilt Engine',
    color: '#edc48b',
    gun: 'rapid',
    pos: [350, 334],
    pattern: [1, 3],
  },
  money: {
    name: 'THE MONEY PIT',
    short: 'MONEY PIT',
    tier: 1,
    theme: 'pit',
    count: 44,
    ports: [[0, 'motor']],
    secret: 'fanclub',
    clue: SECRET_RULES.money.clue,
    challenge: 'An infantry rush from doors that open in sequence.',
    spawn: 'Grunts and runners · rotating doors',
    gun: 'minigun',
    color: '#69e3d1',
    pos: [350, 45],
    pattern: [0, 1, 2, 3],
  },
  motor: {
    name: 'MOTOR POOL',
    short: 'MOTOR POOL',
    tier: 2,
    theme: 'motor',
    count: 66,
    ports: [[0, 'dead']],
    secret: 'garage',
    clue: SECRET_RULES.motor.clue,
    challenge: 'Jeeps and tanks cover a fast infantry push.',
    spawn: 'Jeeps, tanks, runners · east and west',
    gun: 'rapid',
    color: '#d6b46a',
    pos: [165, 137],
    pattern: [1, 3],
    vehicles: { 9: 'jeep', 20: 'tank', 31: 'jeep', 42: 'tank', 53: 'jeep', 64: 'tank' },
  },
  dead: {
    name: 'DEAD AIR',
    short: 'DEAD AIR',
    tier: 2,
    theme: 'zombie',
    count: 88,
    ports: [[0, 'rotor']],
    secret: 'coldstore',
    clue: SECRET_RULES.dead.clue,
    challenge: 'A zombie crowd. Fast hunters rush between heavy zombies.',
    spawn: 'Zombies, hunters, brutes · all doors',
    gun: 'flame',
    color: '#b8d983',
    pos: [535, 137],
    pattern: [0, 2, 1, 3],
  },
  rotor: {
    name: 'ROTOR DOME',
    short: 'ROTOR DOME',
    tier: 3,
    theme: 'rotor',
    count: 78,
    ports: [[0, 'cross']],
    secret: 'hangar',
    clue: SECRET_RULES.rotor.clue,
    challenge: 'Gunships circle the floor. Air-strike marks force you to move.',
    spawn: 'Hueys, gunners, runners · north and south',
    gun: 'minigun',
    color: '#8dcad7',
    pos: [135, 245],
    pattern: [0, 2],
    vehicles: {
      8: 'helicopter',
      19: 'helicopter',
      30: 'helicopter',
      41: 'helicopter',
      52: 'helicopter',
      63: 'helicopter',
      74: 'helicopter',
    },
    hazard: 'air',
  },
  cross: {
    name: 'CROSSFIRE',
    short: 'CROSSFIRE',
    tier: 3,
    theme: 'cross',
    count: 80,
    ports: [[0, 'furnace']],
    secret: 'offcamera',
    clue: SECRET_RULES.cross.clue,
    challenge: 'Opposite doors launch gun crews. Do not stay between them.',
    spawn: 'Gunners, mines, grunts · paired doors',
    gun: 'laser',
    color: '#c3a0e1',
    pos: [350, 245],
    pattern: [1, 3, 0, 2],
  },
  furnace: {
    name: 'THE FURNACE',
    short: 'FURNACE',
    tier: 3,
    theme: 'furnace',
    count: 84,
    ports: [[0, 'last']],
    secret: 'coldfeed',
    clue: SECRET_RULES.furnace.clue,
    challenge: 'Heavy zombies cross a floor with timed furnace blasts.',
    spawn: 'Brutes, zombies, runners · east and south',
    gun: 'flame',
    color: '#ffa16b',
    pos: [565, 245],
    pattern: [1, 2],
    hazard: 'heat',
  },
  gauntlet: {
    name: 'THE GAUNTLET',
    short: 'GAUNTLET',
    tier: 3,
    theme: 'gauntlet',
    kind: 'gauntlet',
    count: 4,
    ports: [
      [0, 'last'],
      [1, 'geometry'],
    ],
    secret: 'relicvault',
    clue: SECRET_RULES.gauntlet.clue,
    challenge:
      'Destroy four monster generators. Collect two keys and open the gold gate. Defeat the Hollow King. Food restores vitality; shots can destroy food. T uses a magic potion.',
    spawn: 'Ghosts, grunts, demons, lobbers, sorcerers, Death, and the Hollow King',
    gun: 'spread',
    color: '#d3c58c',
    pos: [135, 334],
    pattern: [0, 1, 2, 3],
  },
  geometry: {
    name: 'WARS OF GEOMETRY',
    short: 'WARS OF GEO',
    tier: 3,
    theme: 'geometry',
    count: 100,
    ports: [
      [0, 'last'],
      [1, 'tilt'],
    ],
    challenge:
      'A neon vector arena. Dodge green squares. Pink squares split into three. Hit snake heads. Flank red shields. Shoot a black hole to start its pull; destroy it for a chain blast.',
    spawn: 'Diamonds, wanderers, weavers, splitters, snakes, repulsors, black holes',
    gun: 'spread',
    color: '#72dcff',
    pos: [565, 334],
    pattern: [0, 1, 2, 3],
  },
  last: {
    name: 'LAST STAND',
    short: 'LAST STAND',
    tier: 4,
    theme: 'last',
    count: 96,
    ports: [[0, 'vault']],
    secret: 'sponsors',
    clue: SECRET_RULES.last.clue,
    challenge: 'Vehicles, gun crews, and zombies attack together.',
    spawn: 'Jeeps, Hueys, tanks, and infantry · all doors',
    gun: 'rocket',
    color: '#f2a0ba',
    pos: [350, 425],
    pattern: [0, 1, 2, 3],
    vehicles: {
      7: 'jeep',
      18: 'helicopter',
      29: 'tank',
      40: 'jeep',
      51: 'helicopter',
      62: 'tank',
      73: 'jeep',
      84: 'helicopter',
      95: 'tank',
    },
    hazard: 'air',
  },
  vault: {
    name: 'THE VAULT',
    short: 'THE VAULT',
    tier: 5,
    theme: 'vault',
    kind: 'bonus',
    ports: [[0, 'house']],
    secret: 'goldroom',
    clue: SECRET_RULES.vault.clue,
    challenge: '18 seconds. 230 prizes spread across the room. Sweep the floor, then use a door.',
    spawn: 'No enemies · 230 separate prize positions',
    color: '#f4cf61',
    pos: [350, 514],
  },
  house: {
    name: 'THE HOUSE',
    short: 'THE HOUSE',
    tier: 6,
    theme: 'boss',
    kind: 'boss',
    ports: [[0, 'finish']],
    secret: 'winners',
    clue: SECRET_RULES.house.clue,
    challenge:
      'Three phases: twin cannons; spiral fire and marked strikes; core pulses and rams. Armor breaks at two-thirds and one-third health.',
    spawn: 'The House plus infantry reinforcements',
    gun: 'rocket',
    color: '#f26a8e',
    pos: [350, 603],
  },
};

const SECRETS = {
  fusebox: {
    name: 'THE FUSE BOX',
    short: 'FUSE BOX',
    parent: 'powder',
    theme: 'vault',
    kind: 'secretBonus',
    color: '#ecad75',
    ports: [],
    challenge: 'The demolition crew left its hazard pay here. Sweep the room, then return.',
  },
  lostfound: {
    name: 'LOST AND FOUND',
    short: 'LOST & FOUND',
    parent: 'haunted',
    theme: 'vault',
    kind: 'secretBonus',
    color: '#b1d9bd',
    ports: [],
    challenge: 'Unclaimed luggage from guests who never checked out. Take your share.',
  },
  backlot: {
    name: 'THE BACKLOT',
    short: 'THE BACKLOT',
    parent: 'paint',
    theme: 'vault',
    kind: 'secretBonus',
    color: '#f184b1',
    ports: [],
    challenge: "Behind the finished mural: the sponsors' prize warehouse.",
  },
  observatory: {
    name: 'THE OBSERVATORY',
    short: 'OBSERVATORY',
    parent: 'drift',
    theme: 'vault',
    kind: 'secretBonus',
    color: '#91bedc',
    ports: [],
    challenge: "An abandoned observation deck, full of the last crew's valuables.",
  },
  mailcar: {
    name: 'THE PRIVATE MAIL CAR',
    short: 'PRIVATE MAIL',
    parent: 'train',
    theme: 'vault',
    kind: 'secretBonus',
    color: '#deb679',
    ports: [],
    challenge: 'The most valuable cargo never appeared on the manifest. Collect it.',
  },

  sanctuary: {
    name: 'THE HUMAN SANCTUARY',
    short: 'SANCTUARY',
    parent: 'robotron',
    theme: 'vault',
    kind: 'lounge',
    challenge:
      'A safe shelter for the rescued humans. Take the supplies and prizes. There is no timer. Return through the marked door.',
    spawn: 'No enemies / 18 prizes / extra life, shield, and invulnerability',
    color: '#b0f8de',
  },
  coinreturn: {
    name: 'THE COIN RETURN',
    short: 'COIN RETURN',
    parent: 'tilt',
    theme: 'vault',
    kind: 'secretBonus',
    challenge: 'A hidden payout tray. Collect the gold before the timer ends.',
    spawn: 'No enemies / 12-second gold sweep',
    color: '#f1ce8d',
  },
  relicvault: {
    name: 'THE RELIC VAULT',
    short: 'RELIC VAULT',
    parent: 'gauntlet',
    theme: 'vault',
    kind: 'secretBonus',
    challenge: 'The hidden royal treasury. Collect the gold before the 12-second timer ends.',
    spawn: 'No enemies / timed relic treasury',
    color: '#e7d29e',
  },
  fanclub: {
    name: 'THE FAN CLUB',
    short: 'FAN CLUB',
    parent: 'money',
    theme: 'fan',
    count: 18,
    gun: 'spread',
    pattern: [0],
    challenge: 'The front row fights back. Clear one door of fast fans.',
    spawn: 'Runner groups · north door',
    color: '#99e4c3',
  },
  garage: {
    name: 'SPARE PARTS',
    short: 'SPARE PARTS',
    parent: 'motor',
    theme: 'motor',
    count: 20,
    gun: 'rapid',
    pattern: [1, 3],
    vehicles: { 4: 'jeep', 14: 'tank' },
    challenge: 'A small armed repair crew guards a parts cache.',
    spawn: 'Jeeps, tanks, and grunts · side doors',
    color: '#dfc276',
  },
  coldstore: {
    name: 'COLD STORAGE',
    short: 'COLD STORAGE',
    parent: 'dead',
    theme: 'cold',
    count: 24,
    gun: 'flame',
    pattern: [0, 2],
    challenge: 'Heavy zombies guard a frozen prize shipment.',
    spawn: 'Zombies and brutes · north and south',
    color: '#a2ded6',
  },
  hangar: {
    name: 'HANGAR NINE',
    short: 'HANGAR NINE',
    parent: 'rotor',
    theme: 'rotor',
    count: 22,
    gun: 'minigun',
    pattern: [0, 1],
    vehicles: { 3: 'helicopter', 12: 'helicopter' },
    challenge: 'Flight crews defend a hidden hangar.',
    spawn: 'Hueys and gunners · north and east',
    color: '#86d2e4',
  },
  offcamera: {
    name: 'OFF CAMERA',
    short: 'OFF CAMERA',
    parent: 'cross',
    theme: 'cross',
    count: 22,
    gun: 'laser',
    pattern: [3],
    challenge: 'A single firing line. Mines block the direct approach.',
    spawn: 'Gunners and mines · west door',
    color: '#d8b3eb',
  },
  coldfeed: {
    name: 'COLD FEED',
    short: 'COLD FEED',
    parent: 'furnace',
    theme: 'cold',
    count: 26,
    gun: 'flame',
    pattern: [2, 3],
    challenge: 'Fast zombies rush the cooling room from two sides.',
    spawn: 'Zombie hunters · south and west',
    color: '#91cfdc',
  },
  sponsors: {
    name: 'SPONSOR SUITE',
    short: 'SPONSOR SUITE',
    parent: 'last',
    theme: 'fan',
    count: 28,
    gun: 'rocket',
    pattern: [0, 1, 2, 3],
    challenge: 'Security has one last small-print clause. Clear the room.',
    spawn: 'Gunners and runners · all doors',
    color: '#f2d798',
  },
  goldroom: {
    name: 'THE GOLD ROOM',
    short: 'GOLD ROOM',
    parent: 'vault',
    theme: 'vault',
    kind: 'secretBonus',
    challenge: 'A hidden reserve. Collect 40 gold bars before 12 seconds pass.',
    spawn: 'No enemies · timed gold sweep',
    color: '#ffe39b',
  },
  winners: {
    name: "WINNER'S LOUNGE",
    short: 'WINNER LOUNGE',
    parent: 'house',
    theme: 'fan',
    kind: 'lounge',
    challenge: 'The private prize shelf. Take every gift, then leave by the door.',
    spawn: 'No enemies · final fan gifts',
    color: '#b8ffe0',
  },
};
// These are the same spawn rules used by the game and the room editor.
// Mix rows: [enemy, weight, first slot]. Override rows: [enemy, slot, repeat every].
// Slots are zero-based internally and repeat with the room's spawn cycle.
const ORDINARY_SPAWN_MIXES = {
  money: {
    mix: [
      ['runner', 18, 15],
      ['grunt', 82, 0],
    ],
  },
  motor: {
    mix: [
      ['runner', 23, 0],
      ['gunner', 12, 0],
      ['grunt', 65, 0],
    ],
  },
  dead: {
    mix: [
      ['zrunner', 20, 0],
      ['zombie', 80, 0],
    ],
    overrides: [['zbrute', 12, 13]],
  },
  rotor: {
    mix: [
      ['gunner', 30, 0],
      ['runner', 22, 0],
      ['grunt', 48, 0],
    ],
  },
  cross: {
    mix: [
      ['gunner', 43, 0],
      ['runner', 20, 0],
      ['grunt', 37, 0],
    ],
    overrides: [['mine', 8, 9]],
  },
  furnace: {
    mix: [
      ['zrunner', 21, 0],
      ['zombie', 79, 0],
    ],
    overrides: [['zbrute', 6, 7]],
  },
  last: {
    mix: [
      ['gunner', 20, 0],
      ['runner', 16, 0],
      ['mine', 7, 0],
      ['zbrute', 13, 0],
      ['zombie', 19, 0],
      ['grunt', 25, 0],
    ],
  },
  fanclub: { mix: [['runner', 100, 0]] },
  garage: { mix: [['grunt', 100, 0]] },
  coldstore: { mix: [['zombie', 100, 0]], overrides: [['zbrute', 5, 6]] },
  hangar: {
    mix: [
      ['gunner', 40, 0],
      ['grunt', 60, 0],
    ],
  },
  offcamera: { mix: [['gunner', 100, 0]], overrides: [['mine', 2, 3]] },
  coldfeed: { mix: [['zrunner', 100, 0]] },
  sponsors: { mix: [['runner', 100, 0]], overrides: [['gunner', 0, 3]] },
};
const ROOM_EDITOR_ENEMIES = {
  grunt: 'Grunt',
  runner: 'Runner',
  gunner: 'Gunner',
  mine: 'Mine',
  zombie: 'Zombie',
  zrunner: 'Zombie hunter',
  zbrute: 'Zombie brute',
  jeep: 'Jeep',
  tank: 'Tank',
  helicopter: 'Helicopter',
};
const ROOM_EDITOR_ARENAS = {
  pit: 'Money Pit',
  motor: 'Motor Pool',
  zombie: 'Dead Air',
  rotor: 'Rotor Dome',
  cross: 'Crossfire',
  furnace: 'Furnace',
  last: 'Last Stand',
  fan: 'Fan room',
  cold: 'Cold storage',
};
const ROOM_EDITOR_DOORS = ['North', 'East', 'South', 'West'];
const ROOM_EDITOR_TABS = ['room', 'layout', 'spawning', 'share'];
const ROOM_EDITOR_BOUNDS = { l: 12, r: 948, t: 22, b: 538 };
// To ship an exported edit, put its `room` object here under the original source ID.
// Local saves never write to these defaults or change a normal circuit run.
const SHIPPED_ROOM_BLUEPRINTS = {};
const ROOM_BLUEPRINTS = Object.fromEntries(
  Object.entries(ORDINARY_SPAWN_MIXES).map(([id, s]) => {
    const r = ROOMS[id] || SECRETS[id],
      e = ENCOUNTERS[id];
    return [
      id,
      SHIPPED_ROOM_BLUEPRINTS[id]
        ? { initialEnemies: [], ...SHIPPED_ROOM_BLUEPRINTS[id], id, source: id }
        : {
            id,
            source: id,
            initialEnemies: [],
            name: r.name,
            arena: r.theme,
            color: r.color,
            weapon: r.gun || 'none',
            entry: 2,
            hazard: r.hazard || 'none',
            hazardInterval: r.hazard === 'heat' ? 5.2 : 6.8,
            supplies: true,
            supplyInterval: 11.5,
            mode: 'adaptive',
            duration: e.seconds,
            cap: e.cap,
            target: [...e.target],
            burst: e.burst,
            interval: e.interval,
            startDelay: 0.12,
            warning: 0.5,
            surge: true,
            adaptivePace: true,
            doors: [...r.pattern],
            doorMode: 'cycle',
            doorBatch: id === 'money' ? 5 : 1,
            avoidPlayer: true,
            cycle: r.count,
            mix: s.mix.map(([type, weight, from]) => ({ type, weight, from })),
            overrides: [
              ...Object.entries(r.vehicles || {}).map(([at, type]) => ({ type, at: Number(at), every: 0 })),
              ...(s.overrides || []).map(([type, at, every]) => ({ type, at, every })),
            ],
            waves: [
              { at: 0, every: 5, until: Math.min(30, e.seconds), type: 'grunt', count: 4, doors: [...r.pattern] },
            ],
          },
    ];
  }),
);
const ROOM_EDITOR_KEY = 'bmbp-room-editor-v1';
const roomEditor = {
  rooms: [],
  draft: null,
  selected: 'money',
  baseline: '',
  returnTo: null,
  test: null,
  status: '',
  storageOK: true,
  tab: 'room',
  undo: [],
  redo: [],
  historyKey: null,
  placed: -1,
  brush: { tool: 'place', type: 'grunt', formation: 'single', count: 5, spacing: 60, snap: true },
  drag: null,
};
function roomSpawnPlan(id = circuit?.current) {
  return roomEditor.test && id === 'money' && devSessionAllowed() ? roomEditor.test.plan : ROOM_BLUEPRINTS[id] || null;
}
function roomSpawnProfile(id) {
  const p = roomSpawnPlan(id);
  return p
    ? { seconds: p.duration, target: p.target, cap: p.cap, burst: p.burst, interval: p.interval }
    : ENCOUNTERS[id] || ENCOUNTERS.money;
}
function roomMixEnemy(plan, index, n) {
  const slot = index % plan.cycle,
    override = plan.overrides.find((r) => slot >= r.at && (r.every ? (slot - r.at) % r.every === 0 : slot === r.at));
  if (override) return override.type;
  const pool = plan.mix.filter((r) => r.weight > 0 && slot >= r.from),
    total = pool.reduce((sum, r) => sum + r.weight, 0);
  let threshold = 0;
  for (const r of pool) {
    threshold += r.weight;
    if (n * total < threshold) return r.type;
  }
  return pool.at(-1)?.type || 'grunt';
}
function roomScheduleStep(wave, plan) {
  let live = hostileCount();
  const due = [];
  for (let i = 0; i < plan.waves.length; i++) {
    const row = plan.waves[i];
    while (wave.next[i] !== null && wave.next[i] <= wave.elapsed + 1e-7) {
      due.push({ row: i, at: wave.next[i], left: row.count, spawned: 0 });
      const next = wave.next[i] + row.every;
      wave.next[i] = row.every > 0 && next <= row.until + 1e-7 ? next : null;
    }
    if (wave.next[i] !== null && wave.next[i] - wave.elapsed <= plan.warning)
      for (const side of row.doors) {
        doors[side].warn = Math.max(doors[side].warn, 0.1);
        doors[side].timer = Math.max(doors[side].timer, 0.4);
      }
  }
  due.sort((a, b) => a.at - b.at || a.row - b.row);
  wave.queue.push(...due);
  while (wave.queue.length && live < plan.cap) {
    const batch = wave.queue[0],
      row = plan.waves[batch.row],
      side = row.doors[batch.spawned % row.doors.length];
    spawnEnemy(row.type, side);
    state.spawned++;
    live++;
    batch.spawned++;
    batch.left--;
    if (!batch.left) wave.queue.shift();
  }
  if (wave.elapsed >= wave.duration - 1e-7 && !wave.queue.length) {
    wave.closed = true;
    state.caption = 'No more arrivals. Clear the remaining enemies.';
    state.captionT = 4;
  }
}
let circuit = null,
  mapReturn = 'pause',
  mapSelection = 'money',
  abandonedRides = [];
function roomDef(id = circuit?.current) {
  const original = ROOMS[id] || SECRETS[id] || ROOMS.money,
    plan = roomSpawnPlan(id);
  const base = plan
    ? {
        ...original,
        name: plan.name,
        short: plan.name.replace(/^THE /, '').slice(0, 24),
        theme: plan.arena,
        color: plan.color,
        gun: plan.weapon === 'none' ? null : plan.weapon,
        hazard: plan.hazard === 'none' ? null : plan.hazard,
        pattern: plan.doors,
        count: plan.cycle,
      }
    : original;
  if (roomEditor.test && id === 'money') {
    base.secret = null;
    base.clue = '';
    base.challenge = 'Clear the room.';
  }
  if (!dev.active) return base;
  const patterns = { all: [0, 1, 2, 3], ns: [0, 2], ew: [1, 3], north: [0], east: [1], south: [2], west: [3] };
  return {
    ...base,
    gun: dv('room.' + id + '.gun', base.gun),
    pattern: patterns[dv('room.' + id + '.doors', 'original')] || base.pattern,
  };
}
function roomRecord(id = circuit.current) {
  return (
    circuit.records[id] ||
    (circuit.records[id] = {
      visited: false,
      cleared: false,
      gift: false,
      secretUnlocked: false,
      secretVisited: false,
      kills: 0,
      vehicles: 0,
      air: 0,
      fire: 0,
      chain: 0,
      wipes: 0,
      deaths: 0,
      damageHits: 0,
      continues: 0,
      score: 0,
      prizes: 0,
      time: 0,
    })
  );
}
function initCircuit(demo = false) {
  circuit = {
    mode: CIRCUIT_MODE,
    current: 'money',
    records: {},
    path: demo ? [] : ['money'],
    edges: [],
    entry: 2,
    travel: null,
    doorLock: 0.8,
    hazardT: 4,
    roomsCleared: 0,
  };

  abandonedRides = [];
  roomRecord('money').visited = !demo;
  mapSelection = 'money';
  if (!demo) {
    makeFloor('pit');
    paintRoomFloor();
  }
}
function chooseRoomEnemy(id, index) {
  const forced =
    dv('spawn.override', 'room') === 'room' ? dv('room.' + id + '.mix', 'room') : dv('spawn.override', 'room');
  if (
    forced !== 'room' &&
    ENEMY_SPECS[forced] &&
    (!X_SPECS[forced] || X_ENEMY_THEME[forced] === id) &&
    (!GEO_SPECS[forced] || id === 'geometry') &&
    (!T_SPECS[forced] || id === 'tilt') &&
    (!R_SPECS[forced] || id === 'robotron') &&
    (!H_SPECS[forced] || id === 'halo')
  )
    return forced;
  const n = Math.random(),
    plan = roomSpawnPlan(id);
  if (plan) return roomMixEnemy(plan, index, n);
  return id === 'geometry' ? chooseGeoEnemy(index) : 'grunt';
}
function conditionMet(id) {
  const r = roomRecord(id),
    rule = SECRET_RULES[id];
  return (
    !!rule &&
    r.cleared &&
    r.deaths === 0 &&
    r.wipes === 0 &&
    r.continues === 0 &&
    r.damageHits <= rule.maxHits &&
    (!rule.seconds || r.time <= rule.seconds + 1e-7) &&
    !!rule.met(r)
  );
}
function clueStatus(id) {
  const r = roomRecord(id),
    rule = SECRET_RULES[id];
  if (r.secretVisited) return 'VISITED';
  if (r.secretUnlocked) return r.cleared ? 'SECRET DOOR OPEN' : 'OPEN AFTER CLEAR';
  if (!rule) return '';
  if (r.secretChecked) return 'MISSED THIS RUN';
  if (
    r.deaths ||
    r.wipes ||
    r.continues ||
    r.damageHits > rule.maxHits ||
    (rule.seconds && r.time > rule.seconds + 1e-7)
  )
    return 'MISSED THIS RUN';
  return (
    rule.progress(r) +
    ' / ' +
    r.damageHits +
    '/' +
    rule.maxHits +
    ' HITS' +
    (rule.seconds ? ' / ' + Math.ceil(r.time) + '/' + rule.seconds + 's' : '')
  );
}
