# Pixel contestant stage

The illustrated entrance has been replaced in `bmbptv.html` with a top-down pixel room. Its cobalt walls, pink trim, gold marquee and aisle markings carry the selected splash/menu palette into the ordinary game's pixel style. The entrance draws the exact `spriteCache.player` animation frames and the game's bitmap lettering; it does not load the menu stage artwork or call the Paint character renderer.

Four booths, numbered P1–P4, stay visible in solo and co-op. Each connected contestant starts in the booth matching their player number. Unoccupied booths are marked OPEN. After a short hold, contestants walk straight down through the booth openings to a shared aisle, turn right and leave through the visible arena door. The whole party enters the Money Pit after 4.6 seconds. Combat, personal cooldowns and run time stay paused; pause/resume also pauses the entrance.

The room stays upright on phones and adapts its presentation while preserving the host's shared positions. Direct practice and developer tests still open their selected map immediately.

## Rendered evidence

These are captures of the actual game canvas, without image editing.

| View | Four booths | Leaving the booths | Right-hand door | Solo |
| --- | --- | --- | --- | --- |
| Desktop · 1440 × 810 | [View](qa/desktop-four-booths.png) | [View](qa/desktop-down-from-booths.png) | [View](qa/desktop-right-door.png) | [View](qa/desktop-solo-booth.png) |
| Phone · 390 × 844 | [View](qa/phone-four-booths.png) | [View](qa/phone-down-from-booths.png) | [View](qa/phone-right-door.png) | [View](qa/phone-solo-booth.png) |
| Small phone · 320 × 568 | [View](qa/small-phone-four-booths.png) | [View](qa/small-phone-down-from-booths.png) | [View](qa/small-phone-right-door.png) | [View](qa/small-phone-solo-booth.png) |
| Landscape · 667 × 375 | [View](qa/landscape-four-booths.png) | [View](qa/landscape-down-from-booths.png) | [View](qa/landscape-right-door.png) | [View](qa/landscape-solo-booth.png) |

The [capture manifest](qa/manifest.json) records the source hash, simulation time, every player position, viewport geometry and browser errors. The [native four-player capture](qa/native-four-player-phone-door.png) shows the third player's phone during the shared right-door exit. The [offline recording](qa/solo-entrance.webm) follows the shipped HTML's real animation loop from splash to the first room; [offline verification](qa/offline-check.json) records that no private test hook or network was used. See the [verification record](qa.md) for the requirement audit and test results.

## Repeat the checks

With the test server on port 3108, `node design/contestant-stage/capture-review.mjs` captures solo and four-player staging at four viewport sizes. `node design/contestant-stage/verify-offline.mjs` opens the standalone file with networking disabled and records a real solo start.

`tests/arcade-evolution.spec.mjs` checks the down-then-right path, frozen combat, pause/resume and first-room arrival. `tests/contestant-stage.spec.mjs` verifies the ordinary sprite source, stable booth numbers after disconnects, resize isolation, and four native WebRTC peers sharing the stage and arriving together across different screen sizes. Responsive staging also runs in Chromium, mobile Chromium and WebKit through `tests/menu-layout.spec.mjs`.
