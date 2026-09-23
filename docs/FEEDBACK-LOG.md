# Feedback log

One line per feedback-driven change. Read before retuning anything so values don't oscillate.

Format: `YYYY-MM-DD | what the playtester said | before -> after | covering test`

2026-09-22 | (refactor bug sheet, owner-approved default) Robotron tank shells ignored the outer 55 px of the arena | shell walls at x 67/893, y 77/481 -> the real arena edges (BOUNDS inset by shell radius) | tests/smoke/fixes-combat.spec.js
2026-09-22 | (refactor bug sheet, owner-approved default) Colour Director armor almost never applied | armor checked the floor after each hit's own splash -> checks the floor it stood on (fight ~11% longer) | tests/smoke/fixes-xrooms.spec.js
2026-09-22 | (refactor decision sheet, owner-approved default) room banners were capped at 2.2 s and never showed their subtitle | 2.2 s cap -> each banner's own duration (2.5-3.8 s), subtitle drawn under the title | tests/smoke/fixes-menus.spec.js
2026-09-23 | owner: a weapon or vehicle that doesn't exist in a themed room doesn't carry over; leave the vehicle at the door | vehicles drove into Tilt/Robotron/Gauntlet, and left vehicles could not be re-boarded -> parked in the previous room at the door, timer stopped, re-boardable | tests/smoke/fixes-combat.spec.js (vehicle waits parked)
