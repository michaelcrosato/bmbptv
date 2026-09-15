# Big Money Big Prizes TV — three visual directions

[Compare all six concepts](review-board.html) · [Browse gameplay screenshots](gameplay-review.html)

Each direction includes a separate splash/title screen and matching main menu. These are concept images; the game has not been changed. “Slash screens” was interpreted as splash screens.

| Direction | Personality | Splash | Main menu | Exact generation prompts |
| --- | --- | --- | --- | --- |
| **01 · Showtime Jackpot** | Bright, flashy televised spectacle: cobalt, pink, gold, marquee lamps, stage cameras, and an absurdly prestigious toaster. | [View](01-showtime-jackpot/splash.png) | [View](01-showtime-jackpot/menu.png) | [Prompts](01-showtime-jackpot/prompts.md) |
| **02 · After Hours TV** | Worn late-night broadcast: amber studio lights, mint CRT screens, enamel pushbuttons, and a looming production apparatus. | [View](02-after-hours-tv/splash.png) | [View](02-after-hours-tv/menu.png) | [Prompts](02-after-hours-tv/prompts.md) |
| **03 · Prize Riot** | Comic arcade energy: bold ink, halftone, cream/red/teal/yellow, an expressive contestant, and household prizes treated as treasure. | [View](03-prize-riot/splash.png) | [View](03-prize-riot/menu.png) | [Prompts](03-prize-riot/prompts.md) |

My pick for the requested game-show direction is **Showtime Jackpot**. Its logo and stage immediately communicate the premise. Prize Riot is the strongest alternate if character expression and irreverent humor matter more than spectacle. After Hours TV emphasizes the sinister studio behind the show.

## What the repo and gameplay suggest

- **The brand has room to lead.** The current title menu makes “THE MONEY PIT” its headline, although that is the first room. The document title and README identify the overall game as Big Money Big Prizes TV / The Broadcast Circuit. All three concepts promote the overall game name. See [current menu](screenshots/00-current-main-menu.png) and `menuBuildTitle()` in [bmbptv.html](../../bmbptv.html).
- **The personality already exists in play.** The teal contestant, olive/red/purple enemies, cash, toaster and TV prizes, sponsor gifts, and the television-faced House are usable identity anchors. They come from the sprite palette, `PRIZES`, `HOST_LINES`, room definitions, and actual rendered gameplay. See [Money Pit](screenshots/02-money.png), [Motor Pool](screenshots/03-motor.png), [Vault](screenshots/09-vault.png), and [House](screenshots/10-house.png).
- **The current entry screen reads like a directory.** At the time of this round, two route cards, four utility actions, and ten featured-map cards occupied most of the menu. The concepts propose one prominent Start Show action with a Pathing/Linear selector, while retaining co-op, map, records, help, settings, and a smaller Featured Maps entry.
- **The standard arenas share a restrained industrial language.** Their floor treatments and enemy mixes vary, while the four-door arena, subdued palette, and small pixel actors stay consistent. The concepts use the splash and menu to establish a louder show identity. Their illustrated contestant treatments, emblems, and the golden host sculpture in After Hours TV are proposed art direction rather than existing game assets.

## Gameplay evidence

The gallery includes **all nine core rooms outside the ten Featured Theme Maps**, plus **all eighteen secret rooms**, which use the standard arena renderer. Nine of those secrets belong to featured themes and are clearly labeled as additional references. The current desktop and phone menus are included too.

Core rooms: The Money Pit, Motor Pool, Dead Air, Rotor Dome, Crossfire, The Furnace, Last Stand, The Vault, and The House.

Screenshots are 1920×1080; the phone menu is 390×844. Captures use the actual canvas renderer through the existing local developer tools and the repository's response-only Playwright test hook. The simulation uses ordinary movement/aiming input, the default test loadout, three lives, and skipped introductions. God mode is off; normal respawn protection can appear. The visible DEV TEST / RECORDS OFF label is retained. No enemies, prizes, or scenery were painted into the screenshots.

[Capture metadata](capture-manifest.json) records each room, simulation state, source hash, and method. [Capture script](capture-gameplay.mjs) can be rerun from the repo root with the dev server on port 3108:

```powershell
node design/concepts-2026-09-13/capture-gameplay.mjs
# Re-capture one room:
node design/concepts-2026-09-13/capture-gameplay.mjs money
```

## Generation and checks

All six concept images were made with the **built-in image-generation tool** and saved unchanged in this folder. Each is 1672×941, approximately 16:9. Each menu used its matching splash as a style reference. Exact prompts and per-image generation metadata are stored alongside the images. Menu text is part of the concept artwork; the controls are illustrative.

The unmodified local game loaded and played without browser errors. The existing Chromium smoke test passed for start, render, pause, help, and resume. The capture script verified the correct room, a living contestant, records disabled, and no browser errors for all 27 rooms. All six final concept images were visually checked for readable titles, required menu labels, and consistent treatment within each pair.

The browser-openable comparison pages use the Creative Production shared review renderer. They are the local review fallback because its board tool is not directly callable through this session's tool interface.
