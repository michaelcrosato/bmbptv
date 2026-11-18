// A run's numbers: the continue announcement's voice, the room cleared around a continue, and the title demo's
// opening floor (a run's words are lines: run.lines.data.ts).

// The voice line of the continue announcement ("BACK ON AIR!").
export const CONTINUE_VOICE = 'luckNeed';

// Enemies within this distance of a continuing contestant leave (a room may keep some, such as a boss).
export const CONTINUE_CLEAR_RADIUS = 160;

// The title demo: 24 enemies scattered over the floor (none within `keepAway` of the bot, who starts in the middle),
// a few prizes, and more enemies wandering in while fewer than 24 are left.
export const DEMO_FLOOR = {
  enemies: 24, minX: 105, maxX: 855, minY: 100, maxY: 450, keepAway: 90, safeY: 130,
  prizes: 8, prizeMinX: 160, prizeMaxX: 790, prizeMinY: 160, prizeMaxY: 430, prizeTtl: 14,
  extras: [['spread', 280, 315], ['tv', 737, 200]] as readonly (readonly [string, number, number])[],
  refillRate: 5, runnerShare: 0.15,
  path: {x: 480, y: 287, ax: 250, ay: 118, fx: 0.65, fy: 0.97},
} as const;
