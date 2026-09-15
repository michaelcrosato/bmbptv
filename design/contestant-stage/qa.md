# Contestant stage verification

The requirement is a pixel contestant room that replaces the illustrated entrance, keeps the menu/splash palette, seats up to four players in separate booths, and sends them down and out the right-hand door before the game begins.

| Requirement | Current evidence |
| --- | --- |
| Replace the illustrated entrance | `arcadeDrawEntrance` builds an offscreen pixel canvas and uses ordinary `spriteCache.player` frames. The sprite-source test captures every image draw and verifies all four are regular player frames. The entrance no longer loads the menu stage/logo images or calls the Paint character renderer. |
| Match the menu colours with core-game pixels | Reviewed the rendered cobalt room, pink/gold trim, bitmap marquee and ordinary player sprites at 1440 × 810, 390 × 844, 320 × 568 and 667 × 375. Lettering and sprites align to the two-world-unit pixel grid. |
| Four separate contestant booths | All four numbered booths remain visible in solo and co-op. Solo captures show three unoccupied booths. Tests verify a disconnected player does not shift the remaining players into different booths. |
| Start Show brings players here | The shipped file's offline UI flow goes from splash through main menu and perk H to the stage. The four-player test starts through the real native WebRTC lobby. |
| Run down, then exit right | Solo and four-player tests sample the vertical leg with fixed X, the horizontal leg with fixed Y, and departure beyond the room boundary. The rendered arrows, booth openings, shared aisle and door follow the same path. |
| Begin the game after departure | At 4.55 seconds every contestant has left the stage. At 4.6 seconds the party enters the Money Pit from its left doorway. The native test checks all four peers arrive in combat with zero elapsed run time. |
| Pause and screen changes remain safe | Tests check input is blocked during staging, pause freezes the entrance, resume continues it, and resize/render does not change player positions. Phone, small-phone and short-landscape staging runs in all three browser projects. |

The [capture manifest](qa/manifest.json) and [offline check](qa/offline-check.json) contain matching SHA-256 hashes of the reviewed source. The build copies match that source byte for byte and the standalone HTML retains LF line endings. The [offline recording](qa/solo-entrance.webm) uses the real animation loop with networking disabled and no private test hook. The local game also loaded and played the entrance in the in-app browser with no recorded console errors.

Targeted checks passed during implementation: 12 entrance/responsive/native-co-op checks, then the two dedicated stage tests.

Final validation on 2026-09-14: `npm test -- --output=test-results/contestant-stage-full` exited successfully with **7 database checks and 316 browser tests passed**. The browser suite completed in 8.9 minutes across desktop Chromium, mobile Chromium and WebKit. It includes the new four-player stage checks, ordinary gameplay, every Dev-tour room, themed-room practice, menus, records, native networking and standalone-file delivery.

The tested, captured and offline-verified source SHA-256 is `77392042191b92728f49f092c3a89b43856f0e27718a3a3c0cac18206796bc00`. Both generated distribution files match it exactly.
