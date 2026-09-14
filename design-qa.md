# Host's Big Show implementation QA

This report records the branding milestone. Its captures and validation results precede the later [fixed circuit](design/playtest-circuit/README.md) and [Dev Mode tour/diagnostics](docs/PLAYTESTING.md); current behavior and controls follow those updates.

final result: passed

The splash, main menu, and supporting menus adopt the selected Host's Big Show direction: Showtime Jackpot's cobalt, hot pink and gold palette with Prize Riot's chunky comic lettering, thick black outlines and print texture. The host is the only person featured in the branding.

## Visual evidence

Source visual truth: [selected menu](design/concepts-2026-09-13/round-2/02-hosts-big-show/menu.png) and [selected splash](design/concepts-2026-09-13/round-2/02-hosts-big-show/splash.png), both 1672 × 941 pixels.

Final source-and-render comparisons combine the reference and actual implementation side by side in the same image:

- [Menu comparison](design/host-big-show/qa/pass4-menu-comparison.png)
- [Splash comparison](design/host-big-show/qa/pass4-splash-comparison.png)
- [Focused control comparison](design/host-big-show/qa/pass4-controls-comparison.png)

Desktop captures use a 1672 × 941 CSS viewport and device scale factor 1, matching the reference dimensions. The full comparison canvases are 3344 × 977, including labels. The focused comparison uses matching 780 × 475 crops at x40/y340; its labeled canvas is 1560 × 511.

Responsive captures cover 390 × 844 phone, 667 × 375 short landscape, 820 × 1180 portrait tablet, and 320 × 568 small phone. The [final manifest](design/host-big-show/qa/pass4-manifest.json) records all 16 captured states. Splash and menu were captured at every size; Featured Maps and settings were also captured at desktop, phone and landscape sizes. Capture console/page errors: none.

## Comparison and correction history

1. Pass 1 identified a clipped small-phone splash action (P1), undersized desktop action lettering and row-height drift (P2), excess empty space on tall tablets (P2), small supporting-menu action text and old slider accents (P2), and busy artwork showing through compact controls (P2).
2. Pass 2 increased optical type sizes, tightened utility rows, reserved splash action space with a grid, enlarged tall-tablet artwork and controls, set readable dialog action sizes, changed slider accents to gold, and made compact blue controls opaque. The remaining small-phone splash label wrapped and its footer extended below the fold.
3. Pass 3 added responsive non-wrapping splash lettering and compact small-phone spacing, embedded an official fat-check icon, and added a quiet cobalt paper texture. Circuit Map now previews the selected route. All actionable visual P0/P1/P2 findings were resolved.
4. Pass 4 followed the final held-key fix and records-reload test correction. The combined menu/splash images, focused controls, small-phone layout and tablet layout were visually reviewed again. No visual regression or actionable P0/P1/P2 finding remained.

Before pass 1, technical alpha cleanup removed the generated logos' opaque checkerboard, including enclosed gaps, while preserving the cream subtitle ribbon. Original PNGs and prompts remain available; the production WebP files retain alpha.

## Accepted minor differences

Editable display text uses embedded Luckiest Guy, whose glyphs differ slightly from the reference's drawn lettering. Logos retain generated lettering in the selected style. Native pink/gold controls have simpler surface texture and omit the reference's small decorative action rays. The stage and blue controls retain print texture. Minor regenerated host and logo linework differences preserve the selected identity, pose, palette and composition.

Visible keyboard focus indicators and existing score, developer and policy links are intentional functional additions. Body text keeps the existing readable system font. These differences do not block the selected direction.

## Functional validation

- `npm run build` passed after the final source change.
- `npm run test:records-db`: 7 passed.
- Initial targeted Chromium menu/layout/smoke checks: 41 passed.
- The broad Playwright run finished with 243 passed and one failed test. The failure was an old reload expectation in the records test that tried to click through the new splash; the test now dismisses the splash first.
- New regression cases reproduced a held Enter/Space issue that could skip the menu. The activation repeat guard now prevents a held key from triggering the newly focused action.
- After both corrections and a rebuild, `npx playwright test tests/menu-layout.spec.mjs tests/menus.spec.mjs tests/player-records.spec.mjs tests/delivery.spec.mjs` passed all 59 cases across Chromium, mobile Chromium and WebKit. This includes route selection/map preview, keyboard/controller activation, focus, records reload, responsive controls, HUD preservation, production-byte equality and announcer integrity. The full suite was not repeated after these targeted fixes.
- `node design/host-big-show/verify-offline.mjs` passed against the standalone HTML with the browser network disabled: all five images decoded, the embedded font loaded, and splash → menu → Linear → perk → play → pause succeeded with no errors. See [offline evidence](design/host-big-show/qa/offline-file-check.json).
- `git diff --check` passed. The refreshed local preview has no console errors or warnings.

The final source remains self-contained in `bmbptv.html`. Gameplay simulation, recordings, saves, network protocol and arena artwork retain their existing behavior. No external publishing or deployment was performed.
