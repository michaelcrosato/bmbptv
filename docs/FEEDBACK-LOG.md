# Feedback log

One line per feedback-driven change. Read before retuning anything so values don't oscillate.

Format: `YYYY-MM-DD | what the playtester said | before -> after | covering test`

2026-09-22 | (refactor bug sheet, owner-approved default) Robotron tank shells ignored the outer 55 px of the arena | shell walls at x 67/893, y 77/481 -> the real arena edges (BOUNDS inset by shell radius) | tests/smoke/fixes-combat.spec.js
2026-09-22 | (refactor bug sheet, owner-approved default) Colour Director armor almost never applied | armor checked the floor after each hit's own splash -> checks the floor it stood on (fight ~11% longer) | tests/smoke/fixes-xrooms.spec.js
2026-09-22 | (refactor decision sheet, owner-approved default) room banners were capped at 2.2 s and never showed their subtitle | 2.2 s cap -> each banner's own duration (2.5-3.8 s), subtitle drawn under the title | tests/smoke/fixes-menus.spec.js
2026-09-23 | owner: a weapon or vehicle that doesn't exist in a themed room doesn't carry over; leave the vehicle at the door | vehicles drove into Tilt/Robotron/Gauntlet, and left vehicles could not be re-boarded -> parked in the previous room at the door, timer stopped, re-boardable | tests/smoke/fixes-combat.spec.js (vehicle waits parked)
2026-09-23 | owner: if the weapon doesn't exist in the themed room it doesn't carry over | every themed room put the gun away (lost on death inside) -> carried into Tilt/Robotron/Geometry/experiment rooms; Ringfall/Gauntlet keep it and give it back on leaving, even after a death | tests/smoke/fixes-combat.spec.js (your gun comes into themed rooms)
2026-09-23 | owner: add the replay save for mobile | F10 only -> pause menu "Save replay (report a problem)" button on touch devices | tests/smoke/flight-recorder.spec.js (on a phone, the pause menu has a button)
2026-09-23 | owner: remove all yellow prompt boxes; flash one hint at a time for 5 s over a themed room's first 30 s, 90s-arcade style, no pausing; standard countdown at the start with the first hint; no hints in standard rooms | rules card (4.5 s pause) + yellow prompt box -> 3.2 s countdown with the room name, then 4 hints (7.5 s apart, 5 s each); prompt box and room notices removed | tests/smoke/room-hints.spec.js
