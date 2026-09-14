# Gameplay update verification

All four requested changes are implemented in `bmbptv.html`. The production build was regenerated and checked against the source. The local preview is available at `http://127.0.0.1:3000/`.

## Requirement evidence

| Change | Verified behavior | Visual evidence |
| --- | --- | --- |
| Cel-shaded Paint the Town | Seven distinct ink weapon families and attacks; charger hold/release; roller and brush coverage; Brella protection; all three Director phases; standard inventory restored on exit. Paint attacks bypass ordinary missile, minigun and flame behavior. | [Ink combat](qa/desktop-paint-combat.png), [Director](qa/desktop-paint-boss.png), [phone](qa/phone-paint-combat.png) |
| Game-show entrance | Solo and native WebRTC co-op start on the selected host's set, run off-screen, then enter the first room. Simulation stays paused during the entrance. | [Stage](qa/desktop-entrance.png), [run-out](qa/desktop-run-out.png), [small phone](qa/small-phone-entrance.png) |
| Arcade instructions | Three-step cards pause combat, challenge time and cooldowns; the start button, keyboard and controller dismiss them. Contextual T/Y prompts follow the relevant room action. Cleared revisits skip the card. | [Rules](qa/desktop-rules.png), [short landscape](qa/landscape-rules.png) |
| H: Tactical Roll | Space, left trigger and touch perk activation; exactly three-second recharge; immunity throughout the 0.38-second roll, including Gauntlet drain; scenery collision; separate co-op cooldowns and synchronized state. | [Roll](qa/desktop-tactical-roll.png) |

## Checks performed

- `npm test`: production build passed and all **7 database checks passed**. The initial browser run had **253 passes and 26 failures** out of 279. Existing test setups needed to acknowledge the newly paused instructions or finish the entrance before exercising combat. The affected fixtures were updated without weakening their gameplay assertions or increasing timeouts.
- `npx playwright test --last-failed`: **all 26 affected checks passed**, including native co-op and the WebKit practice flows. Thus all 279 browser checks passed across the full run and targeted rerun. See [initial failure IDs](qa/initial-regression-failures.json) and [rerun status](qa/regression-rerun.json).
- Final-source `npx playwright test tests/arcade-evolution.spec.mjs tests/theme-experiments.spec.mjs tests/delivery.spec.mjs --project=chromium`: **48 passed**. This covers the final ink attacks, arena boundaries, entrance, instructions, roll, co-op, original announcer recording checksums and production/source byte identity. See [final status](qa/final-ink-delivery.json).
- Final-source `npx playwright test tests/smoke.spec.mjs -g "paint practice"`: **3 passed** in desktop Chromium, mobile Chromium and WebKit. See [cross-browser status](qa/final-paint-smoke.json).
- `node design/arcade-evolution/capture-review.mjs`: **18 captures**, no document overflow and no browser errors at 1440×810, 390×844, 320×568 and 667×375. Captures were visually reviewed. See [manifest](qa/manifest.json).
- `node design/arcade-evolution/verify-offline.mjs`: **passed** through the actual `file:` page with networking disabled and no private test hooks: splash → H selection → entrance → first-room roll → pause → Paint practice → instructions → ink combat. See [offline result](qa/offline-check.json).
- Local browser preview reloaded, checked for console warnings/errors (none), and left at the main menu.
- `git -c core.safecrlf=false diff --check`: passed.

Browser viewport emulation does not measure performance on a physical phone. Difficulty balance has not been established by these automated checks.
