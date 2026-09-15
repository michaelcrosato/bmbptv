# Starting perks disabled in themed rooms

All eight starting perks are disabled in the ten featured themes and their linked secret rooms. The selected perk remains part of the run and resumes in ordinary rooms. Themed rooms use their own mechanics and retain earned sponsor stat upgrades.

The shared `currentPerk()` check controls active actions, weapon duration, spare/linked weapons, Specialist levels and reward multiplication. Entry ends active roll/Pull effects and suspends the ordinary weapon inventory. Returning to an ordinary room restores that inventory unless the contestant died. Theme practice no longer asks for a starting perk; Gauntlet still offers its class choice.

Double Deal records extra stat stacks when an ordinary-room gift is collected. Those earned stacks persist in themes. A themed-room gift grants its normal benefit and is never doubled later. Long Show extends both active and suspended weapons. Co-op snapshots carry personal earned bonuses and suspended inventories; the shared build identifier at that milestone was `bmbp-online-21-theme-perks-off-1`.

## Completion evidence

| Requirement | Evidence |
| --- | --- |
| Every starting perk disabled in every theme | `tests/themed-perks.spec.mjs` checks A–H in all ten themes: blocked actions, cleared effects, no stored wipes, one timed normal special, no linked guns or Specialist levels, and normal gift values. Ringfall tests exercise ammo consumption and duplicates across all ten weapons. |
| End-of-room stat bonuses remain active | Tests verify all five stats across entry, theme gifts, exits and continues. They distinguish already-earned Double Deal bonuses from normal theme rewards, including a native four-player run and reconnection. |
| Room actions still work | The theme, expansion and audit suites exercise bombs, tethers, Squid Roll, brakes, train vaults, potions, EMP, magnets and Ringfall's normal controls. |
| Room boundaries and co-op enforce the rule | Secret-return and 37-room route tests pass. A native guest's attempted themed-room perk action is blocked; Tactical Roll becomes available again in an ordinary room. Death discards the suspended inventory. Invalid inventory/stat snapshots are rejected. |
| Players can see the rule | Guides, selection/lobby copy, paused instruction cards and the pause summary explain it. The starting-perk button is hidden in themed play, and the room-action button is centered. |

## Validation

- Production build passed. The final delivery checks confirm that both production HTML files match the source and original announcer recordings retain their checksums.
- Full Chromium run: **217 passed, 4 failed**. One failure exposed a touch CSS override; the other three were older layout tests attempting Tactical Roll in a theme. The CSS and assertions were corrected. **All four reruns passed**, so all **221 Chromium checks passed across the run and rerun**. No test timeouts were increased. See [initial status](qa/initial-chromium.json) and [rerun status](qa/chromium-rerun.json).
- **30 additional mobile Chromium/WebKit checks passed**: all ten theme practice flows, three entrance/instruction layouts and two perk/class/result layouts per browser. See [status](qa/mobile-webkit.json).
- Final delivery and Double Deal display checks: **4 passed**. See [status](qa/final-delivery.json).
- Database checks: **7 passed**. `git -c core.safecrlf=false diff --check` passed.
- `node design/theme-perks/verify.mjs` passed. It captures nine deterministic review images and verifies the actual standalone `file:` page offline without test hooks. The flow includes ordinary-room H selection/entrance, then Paint practice with perks disabled. No browser errors or horizontal document overflow were found. See [review result](qa/review.json).
- The local preview was reviewed through its native UI. Rules and paused stats showed the new restriction without console errors.

Review images: [phone instructions](qa/phone-rules.png), [phone controls](qa/phone-controls.png), [landscape instructions](qa/landscape-rules.png), [earned stats in a themed room](qa/desktop-earned-stats.png). Review screenshots use deterministic game-state fixtures; the offline check uses only shipped controls. Viewport emulation does not measure physical-device performance.
