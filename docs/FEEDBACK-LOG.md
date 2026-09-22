# Feedback log

One line per feedback-driven change. Read before retuning anything so values don't oscillate.

Format: `YYYY-MM-DD | what the playtester said | before -> after | covering test`

2026-09-22 | (refactor bug sheet, owner-approved default) Robotron tank shells ignored the outer 55 px of the arena | shell walls at x 67/893, y 77/481 -> the real arena edges (BOUNDS inset by shell radius) | tests/smoke/fixes-combat.spec.js
2026-09-22 | (refactor bug sheet, owner-approved default) Colour Director armor almost never applied | armor checked the floor after each hit's own splash -> checks the floor it stood on (fight ~11% longer) | tests/smoke/fixes-xrooms.spec.js
