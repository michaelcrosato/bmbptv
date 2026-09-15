# Menu UI review — September 12, 2026

> Historical note (September 14, 2026): the fixed nine-level circuit later replaced the pathing and linear maps and removed the route selectors described below.

Rebuilt and reviewed the game's menus from baseline `14ab64e`. The in-game player HUD, arena rendering, controls, combat rules, save formats, and online protocol remain unchanged.

## Findings and changes

| Area | Finding | Result |
| --- | --- | --- |
| Main menu | On phones, five practice tiles pushed co-op and the general menus below the initial screen. Small monospaced body text made descriptions harder to scan. | Main run modes come first, followed by co-op, records, help, and settings, then the practice guides. Menu body text uses a larger system font while preserving the arcade headings and gold/teal palette. |
| Records | Account setup dominated the page, tabs scrolled with the content, and 18 lifetime metrics formed one undifferentiated list. | Five persistent sections separate stats, prizes, achievements, leaderboard, and account setup. Stats are grouped into show history, combat, winnings/prizes, and circuit progress. Save status remains visible across sections; all original metrics are retained. |
| Circuit map | Many overlapping connections obscured the rooms and routes. Inspecting rooms on a phone required scrolling around a large diagram. | Show the selected room's outgoing connections plus the route already taken. A persistent room picker follows the map's visual order, and named exit buttons open the destination's details. Phone layouts put room details before the diagram. Both the 14-room pathing map and 27-room linear map retain their rules and destinations. |
| Co-op | Run mode appeared above hosting and joining as a shared, ambiguous choice. Connection instructions crowded out the setup. | Separate host and join panels share the contestant name. Hosting owns the route choice. Connected parties show the roster, room code, route and personal perk together; guests see the host's disabled route selector. Rules and advanced networking remain available in disclosures. Existing control nodes and listeners are preserved. |
| Starting perk and class | Class selection used a different modal structure with small descriptions. Perk instructions were dense. | Both use the shared header, scrolling content and fixed timer/action area. Cards have readable descriptions and keyboard cues. Defaults, ten-second timers, loadouts and team waiting rules are unchanged. |
| Results | Scores, continuation, navigation and developer actions were mixed together. | Separate the winnings and run summary from continue/new-run actions and records/main-menu navigation. Developer tools sit in a disclosure. Compact landscape results show winnings and summary side by side. |
| Settings, help and guides | Text sizes varied, settings content was cramped, and some help text referred to outdated menu locations or an absent current run. | Larger text and consistent spacing across all tabs and five theme guides. Perk help is split into three short entries. Touch settings point to Settings → Controls; guide footers reflect where they were opened. |
| Developer tools | Fifteen shortcuts appeared as one flat grid; phone users had to scroll through twelve tabs; initial footers showed several unavailable actions. | Group launch presets into rooms, bosses/late waves and the bonus room. A phone section selector reaches all twelve tool sections and clears search when changing section. Footer actions reflect whether a test is active. |
| Navigation and confirmation | Rebuilding containers risks lost listeners, focus and exit actions. Selecting an SVG room replaced the focused node. | Reuse existing controls, preserve menu return paths and focus traps, and restore focus after map selection. Confirmations still default to Cancel. Headers and action areas remain reachable when content scrolls. |

## Validation

- `npm test -- --workers=1` — build succeeded; **7 Node/database/build checks and 147 browser tests passed**. The browser suite completed in 7.8 minutes across Chromium, mobile Chromium, and WebKit, without retries.
- Two WebKit smoke tests timed out in an earlier two-worker run. Both passed when rerun serially, and the final complete serial suite passed. Test timeouts and assertions were not relaxed.
- Manual browser review covered the desktop menus, phone navigation, connected co-op layout, class/perk selection, pause and confirmation, and results. Final browser error log was empty.
- `git diff --check` passed. Source comparison confirmed unchanged embedded assets and large recording lines, original LF endings, and the existing HUD style prefix.

New regression coverage in [tests/menu-layout.spec.mjs](../tests/menu-layout.spec.mjs) runs in Chromium, mobile Chromium and WebKit. It checks phone navigation placement, all record sections, map inspection without travel, short landscape and phone choices/results, developer navigation, continuation, and HUD node/style preservation through pause-menu round trips.

The existing three-player native WebRTC test now uses the visible host/join buttons and checks route controls moving into the connected lobby, guest restrictions, and readiness resetting after the host changes modes. Account tests use the new Account section while retaining real bundled-client, PKCE, persistence and retry assertions.

Checks also preserve the standalone delivery, original LF line endings, embedded recordings and existing HUD style prefix. The review uses local browser sessions, simulated signaling, and isolated authentication/database fixtures; no deployment, dependency, schema or credential changes are part of this work.

## GitHub follow-up

The [first GitHub run after publication](https://github.com/michaelcrosato/bmbptv/actions/runs/34730263621) passed 145 browser tests and all 7 Node checks, with two test timeouts.

- Resume inherited a one-pixel hover lift and a three-pixel pressed offset. Returning from Help could leave the pointer on its lower edge, repeatedly moving the hit target out from under the pointer. WebKit spent 34 seconds waiting for it to settle. Menu primary actions now keep their position while retaining color and shadow feedback. A regression measures the target after hover and activates its lower edge; the original style fails the position check.
- The three-player native WebRTC scenario reached run startup as its shared 30-second budget expired. Its expanded flow includes three page loads, visible host/join and ready controls, route changes, combat, and reconnection. This scenario now has a 60-second total budget. All assertions, per-assertion limits, and the reconnect check remain; no retries were added.

Validation: the production build and **28 targeted browser/delivery checks passed** in 2.1 minutes: all 21 menu-layout cases, the three-player scenario, Tilt practice in all three browsers, and the three delivery checks. Source comparison confirmed that only the menu primary-button rule changed; all other game bytes, embedded assets, and LF endings are preserved.

## Visual evidence

Before/after captures and a local comparison page are in `playwright-report/menu-review/` (ignored generated artifacts). The comparison page is `index.html`. These captures cover the main menu, records, leaderboard, co-op, circuit map, settings/help, room guides, class/perk selection, pause/confirmation, results and developer tools, plus compact layouts.

The tracked source remains [bmbptv.html](../bmbptv.html). `npm run build` produces both standalone delivery files.
