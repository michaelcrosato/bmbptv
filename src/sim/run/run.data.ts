// A run's words and numbers: the end captions, the continue announcement, the entrance's next room, and the title
// demo's opening floor.

export const RUN_TEXT = {
  won: 'Broadcast complete. The grand prize is yours.',
  testDone: 'Room test complete. Nothing was recorded.',
  lost: 'Signal lost. Use a free credit to return to this room.',
  out: "Signal lost. That's the show.",
  continueTitle: 'BACK ON AIR!', continueCaption: 'Our next contestant looks strangely familiar.',
  continueVoice: 'luckNeed',
} as const;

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
