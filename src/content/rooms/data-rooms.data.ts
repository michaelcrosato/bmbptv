// The data rooms: the seven ordinary route rooms, The Vault, and their eight secret rooms. Rows only; the shared
// circuit, wave and prize-room code runs them. Ported from the legacy catalogue (ROOMS, SECRETS, SECRET_RULES).
// Their words are lines: content/rooms.lines.data.ts.
import type {RoomEntry} from '../room-entry.ts';

export const DATA_ROOMS: readonly RoomEntry[] = [
  {
    id: "money",
    tier: 1,
    theme: "pit",
    kind: "combat",
    color: "#69e3d1",
    map: [350, 45],
    links: [
      [0, "motor"]
    ],
    parent: null,
    secret: "fanclub",
    gun: "minigun",
    doors: [0, 1, 2, 3],
    count: 44,
    vehicles: {},
    hazard: null,
    rule: {
      maxHits: 0,
      seconds: 60,
      kills: 160,
      chain: 80
    }
  },
  {
    id: "motor",
    tier: 2,
    theme: "motor",
    kind: "combat",
    color: "#d6b46a",
    map: [165, 137],
    links: [
      [0, "dead"]
    ],
    parent: null,
    secret: "garage",
    gun: "rapid",
    doors: [1, 3],
    count: 66,
    vehicles: { 9: "jeep", 20: "tank", 31: "jeep", 42: "tank", 53: "jeep", 64: "tank" },
    hazard: null,
    rule: {
      maxHits: 0,
      seconds: 75,
      chain: 80,
      vehicles: 16
    }
  },
  {
    id: "dead",
    tier: 2,
    theme: "zombie",
    kind: "combat",
    color: "#b8d983",
    map: [535, 137],
    links: [
      [0, "rotor"]
    ],
    parent: null,
    secret: "coldstore",
    gun: "flame",
    doors: [0, 2, 1, 3],
    count: 88,
    vehicles: {},
    hazard: null,
    rule: {
      maxHits: 0,
      seconds: 75,
      chain: 120,
      fire: 200
    }
  },
  {
    id: "rotor",
    tier: 3,
    theme: "rotor",
    kind: "combat",
    color: "#8dcad7",
    map: [135, 245],
    links: [
      [0, "cross"]
    ],
    parent: null,
    secret: "hangar",
    gun: "minigun",
    doors: [0, 2],
    count: 78,
    vehicles: {
      8: "helicopter",
      19: "helicopter",
      30: "helicopter",
      41: "helicopter",
      52: "helicopter",
      63: "helicopter",
      74: "helicopter"
    },
    hazard: "air",
    rule: {
      maxHits: 0,
      seconds: 90,
      chain: 100,
      air: 18
    }
  },
  {
    id: "cross",
    tier: 3,
    theme: "cross",
    kind: "combat",
    color: "#c3a0e1",
    map: [350, 245],
    links: [
      [0, "furnace"]
    ],
    parent: null,
    secret: "offcamera",
    gun: "laser",
    doors: [1, 3, 0, 2],
    count: 80,
    vehicles: {},
    hazard: null,
    rule: {
      maxHits: 0,
      seconds: 90,
      kills: 240,
      chain: 120
    }
  },
  {
    id: "furnace",
    tier: 3,
    theme: "furnace",
    kind: "combat",
    color: "#ffa16b",
    map: [565, 245],
    links: [
      [0, "last"]
    ],
    parent: null,
    secret: "coldfeed",
    gun: "flame",
    doors: [1, 2],
    count: 84,
    vehicles: {},
    hazard: "heat",
    rule: {
      maxHits: 0,
      seconds: 95,
      chain: 120,
      fire: 220
    }
  },
  {
    id: "last",
    tier: 4,
    theme: "last",
    kind: "combat",
    color: "#f2a0ba",
    map: [350, 425],
    links: [
      [0, "vault"]
    ],
    parent: null,
    secret: "sponsors",
    gun: "rocket",
    doors: [0, 1, 2, 3],
    count: 96,
    vehicles: {
      7: "jeep",
      18: "helicopter",
      29: "tank",
      40: "jeep",
      51: "helicopter",
      62: "tank",
      73: "jeep",
      84: "helicopter",
      95: "tank"
    },
    hazard: "air",
    rule: {
      maxHits: 0,
      seconds: 105,
      chain: 120,
      vehicles: 24,
      score: 150000
    }
  },
  {
    id: "vault",
    tier: 5,
    theme: "vault",
    kind: "bonus",
    color: "#f4cf61",
    map: [350, 514],
    links: [
      [0, "house"]
    ],
    parent: null,
    secret: "goldroom",
    gun: null,
    doors: [],
    count: 0,
    vehicles: {},
    hazard: null,
    rule: {
      maxHits: 0,
      seconds: 0,
      prizes: 230,
      timeLeft: 3
    }
  },
  {
    id: "fanclub",
    tier: 0,
    theme: "fan",
    kind: "combat",
    color: "#99e4c3",
    map: [0, 0],
    links: [],
    parent: "money",
    secret: null,
    gun: "spread",
    doors: [0],
    count: 18,
    vehicles: {},
    hazard: null,
    rule: null
  },
  {
    id: "garage",
    tier: 0,
    theme: "motor",
    kind: "combat",
    color: "#dfc276",
    map: [0, 0],
    links: [],
    parent: "motor",
    secret: null,
    gun: "rapid",
    doors: [1, 3],
    count: 20,
    vehicles: { 4: "jeep", 14: "tank" },
    hazard: null,
    rule: null
  },
  {
    id: "coldstore",
    tier: 0,
    theme: "cold",
    kind: "combat",
    color: "#a2ded6",
    map: [0, 0],
    links: [],
    parent: "dead",
    secret: null,
    gun: "flame",
    doors: [0, 2],
    count: 24,
    vehicles: {},
    hazard: null,
    rule: null
  },
  {
    id: "hangar",
    tier: 0,
    theme: "rotor",
    kind: "combat",
    color: "#86d2e4",
    map: [0, 0],
    links: [],
    parent: "rotor",
    secret: null,
    gun: "minigun",
    doors: [0, 1],
    count: 22,
    vehicles: { 3: "helicopter", 12: "helicopter" },
    hazard: null,
    rule: null
  },
  {
    id: "offcamera",
    tier: 0,
    theme: "cross",
    kind: "combat",
    color: "#d8b3eb",
    map: [0, 0],
    links: [],
    parent: "cross",
    secret: null,
    gun: "laser",
    doors: [3],
    count: 22,
    vehicles: {},
    hazard: null,
    rule: null
  },
  {
    id: "coldfeed",
    tier: 0,
    theme: "cold",
    kind: "combat",
    color: "#91cfdc",
    map: [0, 0],
    links: [],
    parent: "furnace",
    secret: null,
    gun: "flame",
    doors: [2, 3],
    count: 26,
    vehicles: {},
    hazard: null,
    rule: null
  },
  {
    id: "sponsors",
    tier: 0,
    theme: "fan",
    kind: "combat",
    color: "#f2d798",
    map: [0, 0],
    links: [],
    parent: "last",
    secret: null,
    gun: "rocket",
    doors: [0, 1, 2, 3],
    count: 28,
    vehicles: {},
    hazard: null,
    rule: null
  },
  {
    id: "goldroom",
    tier: 0,
    theme: "vault",
    kind: "secretBonus",
    color: "#ffe39b",
    map: [0, 0],
    links: [],
    parent: "vault",
    secret: null,
    gun: null,
    doors: [],
    count: 0,
    vehicles: {},
    hazard: null,
    rule: null
  },
];

// The nine-level route (the Money Pit's north door); secret rooms are earned side trips. Its south door leads a solo
// show onto the themed route instead (sim/circuit/themed-route.ts).
export const CIRCUIT_ROUTE = ['money', 'motor', 'dead', 'rotor', 'cross', 'furnace', 'last', 'vault', 'house'] as const;
