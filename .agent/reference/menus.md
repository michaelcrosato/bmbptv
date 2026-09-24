# Menus: rebuild reference

Legacy source: `legacy/js/game.js` 7706-8846 (menu styles, show art, show styles, menu code), plus the menu-facing parts of `legacy/index.html` and `legacy/css/*.css`. Related code outside the range is cited by line. Sibling specs that own neighbouring pieces: `records.md` (records screen, contestant pass data), `coop.md` 3.19 and 3.23 (lobby logic, guest local menus), `gauntlet.md` 3.18 (class choice logic), `circuit.md` (map drawing), `rulecards-entrance.md` (briefing card, entrance), `renderer-hud.md` (HUD, `setOverlay`, frame loop), `devmode.md` (Dev Mode), `editor.md` (room editor), `input-frame-boot.md` (input wiring, boot).

## 1. Purpose

Every full-screen DOM screen that sits over the canvas: the title show (splash, main menu, contestant pass), featured maps and the ten themed-room guides, settings, pause, help, map, records, co-op lobby, starting perks, class choice, results, confirmations and the Dev Mode frame.
It also owns the "game show" look (code-drawn host, logo, stage and curtains, the Showtime font, the blue/pink/gold skin) and one shared navigation layer: focus trap, Back, default action, keyboard and gamepad menu control.
It changes no simulation rule. It restyles and restructures markup that other areas create, then routes keys and pad buttons while a screen is open.

## 2. Line index

| Sub-feature | Legacy lines |
|---|---|
| `MENU_REFRESH_CSS` start; boss hint + co-op perk seat styles | 7706-7709 |
| `body.menu-ui` tokens (`--menu-font`, border, muted, surface, ink, accent) | 7710 |
| Overlay base, focus ring, inputs, `.secondary/.primary/.tool/.text-button`, `p` | 7711-7722 |
| Classic title-card styles (mostly dead, see 9.4) | 7723-7769 |
| `.policy-links` (menu skin) | 7770-7771 |
| Shared dialog frame `.menu-dialog/.menu-header/.menu-body/.menu-footer/.menu-tabs` | 7772-7791 |
| Theme guide styles | 7792-7805 |
| Pause + settings styles | 7806-7831 |
| Help styles (`.menu-perk-help`, `.menu-key-table`, `#howOverlay`) | 7832-7843 |
| Map styles (menu skin) | 7844-7857 |
| Records styles (menu skin) | 7858-7881 |
| Co-op styles (menu skin) | 7882-7899 |
| Perk + class choice styles | 7900-7912 |
| Results + confirm styles | 7913-7925 |
| Developer styles | 7926-7936 |
| Responsive rules for all of the above | 7937-7981 |
| `SHOW_HOST` host sprite rows (verbatim, 37×34) | 7986 |
| `SHOW_HOST_PAL` host palette (verbatim) | 7987 |
| `drawShowArt()`: palette 7989-7990, `sheet` 7991, `poly` 7993, `burst` 7994, `halftone` 7995, `glyphs` 7997, `title` 7998-8002, `ribbon` 8003-8007, `spark` 8008, host 8009, seeded random 8010 | 7988-8049 |
| `paper` sheet | 8012 |
| `splashLogo` sheet 224×184 | 8013-8018 |
| `menuLogo` sheet 272×84 | 8019-8023 |
| `stage` sheet 209×118 (curtains, beams, valance, drape, confetti, host, podium, prizes) | 8024-8047 |
| `SHOW_ASSETS` (+ font path) | 8051 |
| `SHOW_CSS`: `@font-face Showtime`, paper variable, show tokens | 8052-8055 |
| Show overlay base and focus ring | 8056-8057 |
| Title card unit system and stage | 8058-8064 |
| Title layout: logo, actions, show buttons, Start, route note, links, utility, foot, splash | 8065-8092 |
| Supporting dialogs in the show skin; featured grid | 8093-8116 |
| Phone / small layout (`max-width:900px),(max-height:560px)`) | 8117-8143 |
| Tall tablet | 8144-8153 |
| Landscape phone | 8154-8168 |
| Very narrow / short phone | 8169-8170 |
| Contestant pass styles (+ responsive) | 8171-8221 |
| Map compact styles | 8222-8232 |
| `menuUI` state object | 8235 |
| `MENU_THEMES` (5 from `X_MENU_THEMES` + halo 8237-8240, gauntlet 8241-8244, tilt 8245-8248, robotron 8249-8252, geometry 8253-8256) | 8236-8257 |
| `X_MENU_THEMES` data (powder 2389, haunted 2390, paint 2391, drift 2392, train 2393, id mapping 2394) | 2388-2394 |
| `menuIcon` (11 inline SVG path sets, verbatim) | 8258-8273 |
| DOM helpers `menuEl`, `menuButton`, `menuHeader`, `menuNewOverlay` | 8274-8283 |
| `menuSnapshot`, `menuOverlayFor`, `menuRestore` | 8284-8295 |
| Settings open/close | 8296-8302 |
| Confirm open/cancel/accept | 8303-8310 |
| `menuHome`, `menuAskHome` | 8311-8322 |
| `menuStartPractice`, `menuRestart` | 8323-8338 |
| `menuThemeGuide` | 8339-8349 |
| `menuTabs` (tab component) | 8350-8367 |
| Contestant pass: `GOOGLE_MARK` 8370-8374, `PASS_QUIPS` 8376-8389, `passRemaining` 8390-8393, `passFacts` 8394-8408, `passSpotlights` 8410-8428, `menuPassChoice` 8429-8432, `menuPassCard` 8433-8441, `menuPassSync` 8442-8459 | 8368-8459 |
| `menuBuildTitle` (title + featured overlay) | 8460-8501 |
| Splash collapse / enter; featured open/close | 8502-8512 |
| `menuBuildThemes` (10 guide dialogs, Halo loadout) | 8513-8531 |
| `menuBuildSettings` | 8532-8551 |
| `menuBuildPause` | 8552-8568 |
| `menuBuildHelp` | 8569-8592 |
| `menuFrameExisting` | 8593-8596 |
| `menuBuildMap`, `menuMapDetails` | 8597-8613 |
| `menuBuildRecords` | 8614-8624 |
| `menuBuildCoop`, `menuLobbySync` | 8625-8644 |
| `menuBuildPerks` | 8645-8653 |
| `menuBuildClasses` | 8654-8661 |
| `menuBuildResults` | 8662-8673 |
| `menuBuildDeveloper`, `menuDevSync` | 8674-8688 |
| `menuBuildOtherScreens` (+ confirm dialog) | 8689-8695 |
| `menuSync` (runs on every `setOverlay`) | 8696-8723 |
| `menuActiveOverlay`, `menuFocusables`, `menuFocusStep` | 8724-8746 |
| `menuBack`, `menuDefaultAction` | 8747-8766 |
| `menuKeydown` (+ install 8802) | 8767-8802 |
| Click-to-focus capture | 8803-8808 |
| `menuSetup`: boss hint, style tag, body classes, builders, 3 wrappers, gamepad menu | 8809-8845 |
| Markup the menus restructure | `index.html` title 45-52, co-op 56-70, co-op wait 71, perks 80-97, pause 98-105, map 106, help 107-109, records 110-123, results 124-126 |
| Setting inputs, sound/CRT tools | `index.html` 98-102 (inputs), 129 (toolbar tools) |
| Setting load/save (`bmbp-tv-v1`) | 25-33, 488 (`geoGlow`) |
| Setting listeners | 8849 (volume, music, announcer, effects, glow, sound, CRT), 9359-9361 (touch auto, show HUD, full screen) |
| Base `setOverlay` | 1032 |
| Perk timer and choice: `finishPerkSelection`, `updatePerkCountdown`, `beginPerkSelection`, `startGame` | 1034-1037 |
| `syncSettings`, `toggleSound`, pause, help | 3524-3530 |
| Results text: `endRun` | 1332 |
| Original gamepad poll `pollPadMenu` | 8928-8944 |
| Class choice overlay creation and CSS | 7674-7699 |
| Room-editor additions to menus (utility grid CSS, buttons, wrappers) | 9211-9212, 9343-9356 |
| Boot: `menuSetup()` after `recordSetup/coopSetupUI/resetRun/...` | 9363-9364 |

## 3. Mechanics

### 3.1 Boot order (`menuSetup`, 8809-8845; called at 9364)

It runs after every other setup (`arcadeSetupPresentation`, `devSetup`, `gSetup`, `tSetup`, `rSetup`, `hSetup`, `xSetup`, `adaptiveSetupStyles`, `arcadeSetup`, `viewRouteSetup`, `refineSetup` at 8847; `recordSetup`, `coopSetupUI`, `resetRun(true)`, `syncViewport`, `syncSettings`, `updateHUD(true)`, first `requestAnimationFrame` at 9363). Only `roomEditorSetup` (9365) runs later. In order:

1. Appends `<p class="boss-hint" id="bossHint" hidden role="status">` to `#screenWrap` (the HUD boss hint; filled by `syncBossHint`, see renderer-hud.md).
2. Appends `<style id="menuRefreshStyles">` = `MENU_REFRESH_CSS + SHOW_CSS` to the end of `<head>`.
3. Adds `menu-ui` and `host-show` to `<body>` (never removed).
4. Builds, in this order: title (+ featured overlay), 10 theme guides, settings, help, pause, then map, records, co-op, perks, classes, results, developer, confirm. Order matters: settings must run before pause, because it moves the setting rows out of the pause card.
5. Wraps `devStart`: when called from mode `dev` or `devStep`, clears `menuUI.practice` first.
6. Wraps `setOverlay(name)`: base, then toggles `hidden` on `menuSettingsOverlay`, `menuConfirmOverlay`, `geoGuide`, `menuFeaturedOverlay` (shown only if `id===name`), then `menuSync(name)`.
7. Wraps `pollPadMenu` (3.7).
8. `menuUI.ready=true`; `setOverlay('titleOverlay')`; focus `#showEnter`.

`drawShowArt()` runs earlier, at script load (8051), because `SHOW_ASSETS` is a top-level `const`.

### 3.2 The overlay system

- An overlay is a `div.overlay` inside `#screenWrap`, `position:absolute; inset:0`, flex-centred, `z-index:8!important` (responsive-layout.css:34). Only one is visible at a time: `setOverlay(name)` hides every other id it knows. The base list (1032) is the 5 `X_IDS` guides plus title, perk, pause, how, end, map, coop, records, dev, gntGuide, tiltGuide, robGuide, haloGuide, gClassOverlay. The menu wrapper adds settings, confirm, geoGuide and featured. The editor wrapper (9349) adds `roomEditorOverlay`.
- Base `setOverlay` also sets `body[data-mode]=state.mode`, calls `audio.music(state.mode==='play')` (so music plays only in play), and sets the touch perk button's `show` class (which has no visual effect: responsive-layout.css:30-31 hides `.touch-pulse` and `.touch-pulse.show` alike and shows it only under `body.touch-mode[data-mode=play]`). `body[data-mode]` changes only on `setOverlay`, and CSS keys off it (for example `#touchPause`, `#arenaView` and the compact HUD show only in `play`).
- **`menuSync(name)`** (8696), after every `setOverlay` once `menuUI.ready`:
  1. If the splash is still up and `name!=='titleOverlay'`, collapse the splash (any direct entry, such as F8 or an OAuth return that opens records, lands on the main menu afterwards).
  2. `menuUI.activeOverlay=$(name)` (or null).
  3. For every `.overlay`: `inert = hidden`, `aria-hidden = hidden`.
  4. `canvas.inert = !!name`.
  5. Title: `menuUI.spot += 1`, then `menuPassSync()`.
  6. Pause: `#menuRunScore = money(state.score)`; `#menuRunMeta = MODE + ' · ' + lives + ' LIVES'` where MODE is `ROOM TEST` (editor test) / `SOLO PRACTICE` (`menuUI.practice`) / `DEVELOPER TEST` (`dev.active`) / `PLAYTEST CIRCUIT`; the Room guide button shows only when `circuit.current` is a themed room id, labelled `<theme.title> guide`; `#menuPauseHome` reads `Leave game` in co-op, else `Main menu`.
  7. Map: sets `.map-instruction` by `mapReturn` (5.9). The co-op `openMap` wrapper (4606) overwrites it afterwards in co-op.
  8. Perk: `#menuPerkMode` = `PLAYTEST CIRCUIT / 9 LEVELS / STARTING PERK` (a `WARS OF GEOMETRY / PRACTICE` branch exists but is unreachable, see 12); `#menuPerkBack` hidden in co-op.
- The editor wrapper calls `menuSync(name)` a second time on every `setOverlay` (9349). See 12.
- `menuActiveOverlay()` returns `menuUI.activeOverlay` only if it is not inert and not hidden.
- `menuFocusables(root)`: enabled `button`, `a[href]`, `input`, `select`, `textarea`, every `summary`, and `[tabindex]`, with `tabIndex>=0`, not inside `[hidden]` or `[inert]`, and with client rects (visible).

### 3.3 The 24 overlays

| # | Overlay id | Created | `state.mode` | Opened by | Back (Esc, pad B) | Default action (pad Start; Enter off-button on title/pause/end) | First focus |
|---|---|---|---|---|---|---|---|
| 1 | `titleOverlay` | index.html 45; rebuilt 8460 | `title` | boot, `menuHome`, returns | none | splash: `#showEnter`; else `#startBtn` | `#showEnter` / `#startBtn` |
| 2 | `menuFeaturedOverlay` | 8489 | `featured` | title "Featured maps" (title mode only) | `menuCloseFeatured` | no `.primary`, so Back | `#menuFeaturedBack` |
| 3-7 | `powderGuide`, `hauntedGuide`, `paintGuide`, `driftGuide`, `trainGuide` | 8515 (`menuNewOverlay`) | same as id | featured grid, help room list, pause Room guide | `menuThemeGuide(id,false)` | START PRACTICE if visible, else Back | the guide's Back |
| 8 | `haloGuide` | 6284, content replaced 8527 | `haloGuide` | same + `hGuide()` | same | same | same |
| 9 | `gntGuide` | 5152, replaced | `gntGuide` | same + `gGuide()` | same | same | same |
| 10 | `tiltGuide` | 5419, replaced | `tiltGuide` | same + `tGuide()` | same | same | same |
| 11 | `robGuide` | 5757, replaced | `robGuide` | same + `rGuide()` | same | same | same |
| 12 | `geoGuide` | 8515 | `geoGuide` | same | same | same | same |
| 13 | `menuSettingsOverlay` | 8533 | `menuSettings` | title Settings, pause Settings (title/pause only) | `menuCloseSettings` | DONE | `#menuSettingsBack` |
| 14 | `menuConfirmOverlay` | 8691 | `menuConfirm` | `menuConfirm()` (pause exits, restart, editor) | `menuCancelConfirm` | **Accept** (the only `.primary`) | `#menuConfirmCancel` |
| 15 | `pauseOverlay` | index.html 98; rebuilt 8552 | `pause` | Esc/P in play, pad Start, HUD pause button, frame error (8958) | `resumeGame` | `resumeGame` | `#resumeBtn` |
| 16 | `howOverlay` | index.html 107; rebuilt 8569 | `help` | title How to play, pause How to play | `closeHow` | DONE (`#closeHowBtn`) | `#closeHowBtn` |
| 17 | `mapOverlay` | index.html 106; framed 8597 | `map` | Q in play only (the menu key layer swallows Q on title and pause); title/pause "Circuit map" buttons; HUD MAP (`#openMap`). Pad Select in play opens it for one frame only (bug 1) | `closeMap` | Back | `#mapClose` |
| 18 | `recordsOverlay` | index.html 110; framed 8614 | `records` | Player records on title/pause/end | `closeRecords` | Back | `#recordsClose` |
| 19 | `coopOverlay` | index.html 56; framed 8625 | `lobby` | title Online co-op (`coopOpen` 3929) | `coopBack` = `coopDisconnect(true)` | first visible, enabled `.primary`: CREATE ROOM →, READY (guest) or START (host, disabled until all are ready); if none, Back = **leave the room** (bug, 12) | `#coopName` |
| 20 | `perkOverlay` | index.html 80; framed 8645 | `perk` | `startGame` → `beginPerkSelection` | `menuHome` (solo only) | no `.primary`, so Back = **`menuHome`** (bug, 12) | `#perkA` |
| 21 | `gClassOverlay` | 7689; framed 8654 | `classChoice` | `gChoiceBegin` (Gauntlet entry), Dev start | menu keys bypassed except Tab; its own handler (3.5) | its own pad handler | `#gClass-warrior` |
| 22 | `endOverlay` | index.html 124; framed 8662 | `end` | `endRun`, `coopEndUI` | `menuHome` | `#continueBtn` if shown and enabled, else `#againBtn` | none (see 12) |
| 23 | `devOverlay` | 6891; regrouped 8674 | `dev` | F8, Developer tools buttons, badge, dock | menu keys bypassed; Dev handler (6962-6970) | Dev handler | `#devClose` |
| 24 | `roomEditorOverlay` | 9298 | `roomEditor` | Room editor buttons (title, pause, Dev) | `roomEditorClose` (wrapper 9351) | first `.primary` | editor |

Screens that are not `.overlay` and are owned elsewhere: co-op waiting panel `#coopWait` (index.html 71, coop.md), room briefing card `#arcadeRules` (rulecards-entrance.md), revive panel `#coopRevive`, records toast, touch hint.

`menuOverlayFor(mode)` (8285), used by `menuRestore`: title, pause, help→howOverlay, map, records, end, lobby→coopOverlay, perk, dev, classChoice→gClassOverlay, gntGuide, tiltGuide, robGuide, haloGuide, geoGuide, menuSettings, menuConfirm, featured→menuFeaturedOverlay; the editor adds roomEditor. Anything else maps to `null` (no overlay).

### 3.4 Navigation between screens

- **Snapshot** `menuSnapshot()` = `{mode: state.mode, focus: document.activeElement}`. Taken when opening settings, a confirm, a theme guide (one per theme id in `menuUI.themeReturns[id]`) and featured maps.
- **Restore** `menuRestore(s)`: `state.mode=s.mode`; a co-op guest sets `coop.localMenu = mode==='play' ? null : mode`; `clearInputs()`; `setOverlay(menuOverlayFor(mode))`; focus `s.focus` if it is still connected, visible and enabled, else `#startBtn` (title), `#resumeBtn` (pause) or the canvas, with `preventScroll`; `updateHUD(true)`.
- **Settings** `menuShowSettings()`: only from `title` or `pause`. Snapshot; mode `menuSettings`; guest `localMenu`; `clearInputs`; `audio.stopVoice()`; show; focus Back. `menuCloseSettings()` restores if mode is `menuSettings`.
- **Confirm** `menuConfirm(title, copy, label, action)`: snapshot; store action; set heading, body copy and accept label; mode `menuConfirm`; guest `localMenu`; `clearInputs`; stop voice; show; focus Cancel. Cancel: drop the action, restore. Accept: take the action, drop it, **restore first, then run the action**.
- **Home** `menuHome()`: `roomEditorEndSession()`; `menuUI.practice=null`; if co-op is running, or the role is not solo, or a session is starting: `coopDisconnect(true)` and stop (that returns to the title itself). Otherwise clear the perk interval, `geoPractice=false`, stop voice, `devDisable()` if Dev Mode is on, `resetRun(true)` (sets mode `title`), show title, `updateHUD(true)`, focus `#showEnter` if the splash is up, else `#startBtn`.
- **Ask home** `menuAskHome()` (pause "Main menu"/"Leave game"): from `end` or `perk` goes home directly. Otherwise a confirm: heading `RETURN TO MAIN MENU?`, accept `Leave run`, copy by case (5.6).
- **Restart** (pause "Restart run"): a capture-phase click listener on `#restartBtn` (8567) cancels the old listener and opens a confirm: `RESTART THIS RUN?` → `menuRestart()`.
- **`menuRestart()`**: Dev tour active and solo → `devStartAll()`; else a practice id and solo → `menuStartPractice(id)`; else Dev Mode active and solo → `devStart(circuit.current)`; else `startGame()`. Editor wrapper (9354): an editor test re-runs the test instead. In co-op the host's `startGame` wrapper returns the team to the lobby (coop.md).
- **Practice** `menuStartPractice(id)`: requires `devSessionAllowed()` (solo, not running, not starting); silently does nothing otherwise. Sets `menuUI.practice=id`, then halo → `hPractice('relays', #haloPrimary, #haloSecondary)`; gauntlet → `gPractice()` (warrior; the class choice still appears unless the Dev value `gnt.skipClassChoice` is on); tilt → `tPractice()` (`banks`); robotron → `rPractice()` (wave 1); the five `X_IDS` → `devStart(id)`; geometry → `beginGeometryPractice()` (not Dev Mode: `geoPractice=true`, straight into play, no perk choice). Themed practice starts through Dev Mode, so records are off.
  Side effects of the Dev-backed starts (5125, 5401, 5729, 6236, 6632): Halo, Tilt and Robotron first reset every Dev value to the schema defaults (`devBuiltIn('default')`), Gauntlet to the `gauntlet` preset; all four then set the test room, **5 lives** and the blaster (plus stage, wave or Halo loadout). `devStart` saves the Dev values (`devPersist`), so a practice run overwrites the player's stored Dev tuning. The five X rooms call `devStart(id)` directly, **without** a reset, so they inherit whatever Dev values were last saved (starting lives, whose schema default is 3, god mode, `test.perk`, spawn tuning, and so on, if the player ever changed them in Dev Mode or ran a Halo/Tilt/Robotron/Gauntlet practice first). Every Dev start also sets `state.devTest`, `state.perk = dev.values['test.perk']`, hides `#devDock`, focuses the canvas and requests full screen (`enterImmersive()`, via the 7325 wrapper).
- **Theme guide** `menuThemeGuide(id, open=true)`: close = if mode is that guide, restore its snapshot. Open only from `title`, `featured`, `pause`, `help`. `testing = mode is title or featured`. Status line text by case (5.3). START PRACTICE and (Halo) the Starting weapons block are shown only when testing. Mode = the overlay id; guest `localMenu`; `clearInputs`; stop voice; show; focus the guide's Back. The rooms' own `gGuide/tGuide/rGuide/hGuide(open)` forward here.
- **Featured** `menuOpenFeatured()`: title only; snapshot in `menuUI.featuredReturn`; mode `featured`; `clearInputs`; show; focus Back. `menuCloseFeatured()` restores.
- **Splash** `menuEnterShow()`: title only; `menuCollapseSplash()` (`menuUI.splash=false`; `#showSplash` hidden + inert; `#showMenu` shown, not inert); focus `#startBtn`. The splash appears once per page load.
- **`menuBack()`** (8747), in order: featured → close featured; menuSettings → close settings; menuConfirm → cancel; a theme guide mode → close guide; help → `closeHow`; map → `closeMap`; records → `closeRecords`; pause → `resumeGame`; lobby → `coopBack`; dev → `devClose`; perk and not co-op → `menuHome`; end → `menuHome`; roomEditor → `roomEditorClose` (wrapper). Title: nothing.
- **`menuDefaultAction()`** (8754), only with an active overlay: title → click `#showEnter` (splash) or `#startBtn`; pause → `resumeGame`; end → click `#continueBtn` if visible and enabled, else `#againBtn`; otherwise click the first `.primary` in the overlay that is visible, enabled and not inside `[hidden]`; if none, `menuBack()`.

### 3.5 Keyboard (`menuKeydown`, window capture listener installed at 8802, before every other key handler)

Order of checks on each keydown:

1. Not ready, or no active overlay → do nothing (the play-mode handler at 8850 runs).
2. Mode `roomEditor` and no Alt: `roomEditorKeydown(e,target)`; if it handled the key, stop.
3. Ctrl, Meta or Alt held → do nothing.
4. **Tab**: stop propagation. Focusables of the overlay; if none, `preventDefault`, give the overlay `tabIndex=-1` and focus it. Shift+Tab on the first (or with focus outside) → last; Tab on the last (or outside) → first. Otherwise native Tab.
5. Mode `dev` or `classChoice`, or F8/F9 → do nothing (their own handlers run).
6. **Held key guard**: Enter or Space with `e.repeat`, outside text fields → `preventDefault`, stop. A held key never activates a newly focused button.
7. Title with splash up, Enter or Space → `menuEnterShow()`.
8. Focus on a `[role=tab]` and ArrowLeft/Right/Home/End → do nothing (the tab's own handler moves the tab).
9. **Escape** → `preventDefault`, stop, `menuBack()` unless repeat. This runs even when focus is in a text field.
10. Mode `perk`, `KeyA`..`KeyH` (any code `Key<X>` where X is a perk id) → `finishPerkSelection(X)` unless repeat.
11. Focus in `input/select/textarea/[contenteditable]` → stop propagation, keep native behaviour.
12. Focus inside a map node `[data-room]` → do nothing (the map's own Enter/Space handler, 8963, and the play handler at 8850 run; arrows do not move focus there). Because the play handler runs, with a node focused P and Q close the map (`togglePause`/`openMap` both close it in `map` mode), M mutes and F toggles full screen.
13. **Arrows** → `preventDefault`, stop, `menuFocusStep('up'|'down'|'left'|'right')`.
14. **M** → `toggleSound()` unless repeat.
15. **P** in pause → `resumeGame()`.
16. **Q** in map → `closeMap()`.
17. **Enter** not on a button/link/summary → `preventDefault`; unless repeat: title → default action; pause → resume; end → default action.
18. Finally stop propagation for every other key, so no menu key reaches the arena. Native button activation (Enter/Space on the focused button) still works.

Consequences: F (full screen), Q (open map) and E work only when no menu screen is open; in the pause menu Q does nothing. Tab is trapped by this handler even in Dev Mode and class choice, because the Tab check comes before their bypass.

The tab component's own keys (8358-8361): ArrowLeft/ArrowRight cycle with wrap; Home first; End last; the new tab is selected and focused.

Other key owners while a menu is open: Dev Mode (F8 anywhere outside text fields opens Dev, F9 inspects; Escape in dev closes), class choice (`refineSetup` 7692-7698: Tab trap, Digit1-4 pick, everything but Enter/Space swallowed), room briefing card (1672: Tab focuses LET'S GO, Enter/Space/T dismiss; mode is `play` so no overlay), editor.

### 3.6 Spatial focus (`menuFocusStep(direction)`, 8726-8746)

1. Horizontal on a `[role=tab]`: the enabled tabs of that tablist; next = `(index ± 1 + n) % n`; `click()` it and focus it.
2. Horizontal on `input[type=range]` or `select`: select → move to the next enabled option by ±1, **clamped, no wrap**; range → `stepUp(±1)` (1 unit; the volume sliders are 0-100 step 1, so 1%). If the value changed, dispatch bubbling `input` then `change`. Keyboard never reaches this branch (text fields return at step 11 of 3.5), so it serves the gamepad.
3. Otherwise: list = focusables of the active overlay. If focus is not in the list, focus the first and stop. From the current centre `(cx, cy)`, for each other node compute `dx, dy` between centres. `primary` = distance along the direction (`-dx` left, `dx` right, `-dy` up, `dy` down); skip if `primary <= 3` px. `secondary` = `|dy|` for left/right, `|dx|` for up/down. Score = `primary + 3 × secondary`; lowest wins. Focus it (`preventScroll`) and `scrollIntoView({block:'nearest', inline:'nearest'})`. No wrap at edges.

### 3.7 Gamepad (wrapped `pollPadMenu`, 8817-8843; runs every animation frame from `frame`)

- Pad = the first pad with `connected` true. Button indices (standard mapping): 0 A, 1 B, 3 Y, 6 LT, 8 Select/View, 9 Start, 12-15 D-pad up/down/left/right. Axes 0/1 = left stick, threshold `±0.6`.
- **Briefing card up** (`mode==='play' && state.roomBriefing`): Start edge → `pauseGame()`; A edge or Y edge (Y compared with `xLocal.pad`) → `arcadeDismissRules()`. Then latch `xLocal.pad = rLocal.pad = tLocal.pad = gRuntime.potionPad = Y`, `padPrevious.wipe = LT`, `padPrevious.confirm = A`, `padPrevious.start = Start`, `menuUI.pad = {direction:null, confirm:A, back:B, start:Start}`; return (so Y cannot also fire a room action and Select does not open the map here).
- **No active overlay, or mode `dev`, `devStep`, `classChoice`**: run the original `pollPadMenu` (8928: class choice pad first, room Y actions, then Select → `openMap` edge, Start → `togglePause` edge, B → leave vehicle in play; in dev/devStep B closes/opens Dev), then set `menuUI.pad = {direction:null, confirm:A, back:B, start:Start}` so one Start press pauses once and does not resume on the next frame. Note `map` is **not** latched here (bug, 12).
- **An overlay is active** (and a pad exists):
  - Direction: D-pad up/down/left/right, else stick `axes[1] < -.6` up, `> .6` down, `axes[0] < -.6` left, `> .6` right (checked in that priority order). If a direction is held and it differs from last frame's, or 210 ms have passed since the last step (`menuUI.padAt`, `performance.now()`), run `menuFocusStep(direction)`. So: immediate on change, then every 210 ms while held, with no longer first delay.
  - A edge: if focus is inside the overlay and is an enabled `button, summary, a, input[type=checkbox], input[type=radio]`, `click()` it; if focus is outside the overlay, `menuDefaultAction()`. A on a select or slider does nothing (use left/right).
  - B edge → `menuBack()`. Start edge → `menuDefaultAction()`. Select edge in map → `closeMap()`.
  - Latch `menuUI.pad = {direction, confirm, back, start, map}` and copy A/B/Start/Select into `padPrevious` so the play handler does not re-fire on return.
- Only the first connected pad drives menus. There is no rumble or sound.

### 3.8 Pointer

- A window capture `click` listener (8805) focuses the clicked `button, a[href], summary` when it is inside the active overlay. WebKit does not focus buttons on click; this makes the "return focus" logic and later keyboard use work.
- All buttons use `touch-action:manipulation`; text-scroll areas use `touch-action:pan-y` with `overscroll-behavior:contain`.

### 3.9 Tabs component (`menuTabs(root, items, label)`, 8350)

`nav.menu-tabs[role=tablist][aria-label=label]`. Each item `{id, label, panel}`: panel gets `id`, `role=tabpanel`, `aria-labelledby=id+'Tab'`; tab = `button#<id>Tab[role=tab][aria-controls=id]`, roving `tabIndex` (0 selected, -1 others). `select(i)`: set `aria-selected`, `tabIndex`, `hidden` on panels; reset `.menu-body` scroll to 0. The first tab is selected at build. The DOM persists, so the last chosen tab stays selected the next time the screen opens in the same page session. The body `div.menu-body` holding all panels is appended after the nav.

### 3.10 Title screen (`menuBuildTitle`, 8460-8501)

Keeps these existing nodes: `#startBtn`, `#titleMap`, `#titleBest`, `#coopOpen`, `#titleRecords` (made by `recordSetup` 4522), `#howBtn`, `#devTitle` (made by `devSetup` 6888), the `.policy-links` nav, and the theme buttons (`haloTry`, `gntTry`, `tiltTry`, `robTry`, `geoPracticeBtn` made by the rooms; the five X buttons are created here). Clears `.title-card`, gives `#titleOverlay` `role=dialog`, `aria-modal=true`, `aria-labelledby=menuTitle`, then builds:

```
.title-card
  h1.show-sr#menuTitle            "Big Money Big Prizes TV — The Broadcast Circuit" (visually hidden)
  img.show-stage                  stage sheet, alt="", not draggable
  section.show-splash#showSplash  aria-label "Welcome to the show"
    img.show-splash-logo          splashLogo sheet
    button#showEnter.show-button.show-enter   "Press Start" → menuEnterShow
  section.show-menu#showMenu      hidden + inert until the splash collapses; aria-label "Main menu"
    img.show-logo                 menuLogo sheet
    div.show-actions
      #startBtn.show-button.show-start  "Start Show" (aria-describedby showRouteDescription)
      p.show-route-note#showRouteDescription  "9 LEVELS · ONE ROUTE · SECRETS TO EARN"
      section.show-pass#showPass  contestant pass (3.24)
      nav.show-links "Game menus": #coopOpen "Online co-op", #titleMap "Circuit map", #titleRecords "Player records"
    nav.show-utility "More game menus": #howBtn "How to play", #menuSettingsTitle "Settings",
                                         #menuFeaturedTitle "Featured maps", #roomEditorTitle "Room editor" (added at 9343)
    footer.show-foot: span.show-best "Best " + #titleBest; #devTitle.text-button "Developer tools"; nav.policy-links PRIVACY, TERMS
```

The link and utility buttons get `aria-haspopup=dialog`. Inline styles are removed. `#startBtn` click (8849): `menuUI.practice=null; startRoute()` → only when solo and not running → `startGame()` → perk choice. `#titleBest` text = `money(best)` refreshed by `updateHUD` (~12 times a second). PRIVACY/TERMS link to `privacy.html` and `privacy.html#terms`, `target=_blank rel=noopener`; the page is hosted elsewhere and must stay linked.

The old `index.html` title card content (`WELCOME TO THE MONEY PIT`, `ENTER THE ARENA`, the prize seal `GRAND PRIZE $50,000 BEAT THE HOUSE`, etc.) is discarded or hidden; see 5.1.

The canvas title demo keeps running behind the opaque title screen (update runs in `title` mode, render always).

### 3.11 Featured maps (8489-8500)

`article.modal-card.menu-dialog` in `#menuFeaturedOverlay`. Header: eyebrow `THE BROADCAST CIRCUIT`, heading `FEATURED MAPS` (`#menuFeaturedHeading`), Back `← Back`. Body: note, then `.menu-theme-grid` with the 10 `MENU_THEMES` buttons in order. Each button: class `menu-theme`, `--theme` = theme colour, `aria-label "View <name> guide"`, `aria-haspopup=dialog`, content `MAP 0n` / name / kind / `VIEW GUIDE →`, `onclick` = `menuThemeGuide(id)`. The geometry button's old `beginGeometryPractice` listener (8849) is removed first. Grid: 5 columns (host-show, 12 px gap); 2 columns on phones.

### 3.12 Theme guides (`menuBuildThemes`, 8513-8531)

For each theme, the overlay (existing or new) gets `aria-labelledby=<heading id>` and its content replaced by:

- `article.modal-card.menu-dialog.theme-dialog`, `--theme` = colour, width 800 px.
- Header: eyebrow `FEATURED THEME MAP / <NAME IN CAPITALS>`, heading = `title`, Back `← Back` (id = `close`).
- Body: `.theme-intro` (the theme's `menuIcon` 48×48 stroked in the theme colour + intro paragraph); `.theme-rule-grid` (3 columns; 1 column at ≤480 px) of 3 `section.theme-rule`: `0n` number in theme colour, `h3` rule title, `p` text; `details.menu-details` "Controls + room rules" with the controls text.
- Halo only: `details#menuHaloLoadout.menu-details` "Starting weapons" with `.halo-loadouts`: `WEAPON ONE` `select#haloPrimary`, `WEAPON TWO` `select#haloSecondary`, each listing every `H_GUNS` entry (key → name). Defaults set after the loop: `assault`, `plasmaPistol`. Not saved.
- Footer: `p.menu-theme-status` + `START PRACTICE →` (`.primary`, id = `start`) → `menuStartPractice(id)`.

### 3.13 Settings (`menuBuildSettings`, 8532-8551)

`div.modal-card.menu-dialog` in `#menuSettingsOverlay` (650 px wide; body fixed at 350 px tall, 310 px at ≤480 px). Header: eyebrow `GAME OPTIONS`, heading `SETTINGS`, Back `← Back`. The existing `.settings` rows are moved from the pause card into three tab panels and relabelled; each range gets an `<output id="<id>Readout">` showing `value%`, updated on `input` along with `aria-valuetext "<n> percent"`.

| Tab | Control | Element | Range / default | Effect (listener) | Saved |
|---|---|---|---|---|---|
| Audio | Master volume | `#volume` range | 0-100, default 65 | `volume=v/100; audio.setVolume(); save()` | yes |
| Audio | Music volume | `#musicVolume` range | 0-100, default 55 | `musicVolume=clamp(v/100,0,1); audio.setMusicVolume(); save()` | yes |
| Audio | Announcer volume | `#announcerVolume` range | 0-100, default 85 | `announcerVolume=...; audio.setAnnouncerVolume(); save()` | yes |
| Audio | Sound on/off | `#soundBtn.tool` (moved from the hidden toolbar; `aria-pressed`; text `SOUND ON`/`SOUND OFF`) | default on (`muted=false`) | `toggleSound()`: `audio.init(); muted=!muted; syncSettings(); stop voice if muted` | yes |
| Display | Screen shake + flash | `#effects` checkbox | default = not `prefers-reduced-motion` | `fx=checked; save()` | yes |
| Display | Neon room glow | `#geoGlow` checkbox | default on | `geoGlow=checked; save()` | yes |
| Display | Show score + lives | `#showHud` checkbox | default on | `showHud=checked; syncSettings()` (toggles `body.hide-hud`, saves) | yes |
| Display | Full screen on start | `#autoFullscreen` checkbox | default on | `autoFullscreen=checked; save(); if on, enterImmersive(true)`. "On start" means the unforced `enterImmersive()` calls in `beginPerkSelection`, `finishPerkSelection`, `beginGeometryPractice` and Dev starts: they request full screen only if this is on, the page is not already full screen, the browser reports an active user gesture, and no earlier unforced attempt was made this page load (`immersiveTried`, 1006) | yes |
| Display | Scan lines | `#crtBtn.tool` (svg + ` Scan lines`, `aria-label "Toggle screen scan lines"`, `aria-pressed`) | default on | `crt=!crt; syncSettings()` (toggles `body.no-crt`) | yes |
| Display | Toggle full screen | `#menuFullscreen.tool` | – | `fullscreen()`: `audio.init()`; exit native full screen if in it, else `enterImmersive(true)` | no |
| Controls | Touch auto-fire + aim assist | `#touchAuto` checkbox, row visible only in `body.touch-mode` | default on | `touchAuto=checked; setInputMode(touch.used); save()` | yes |
| Controls | key table | static | – | – | – |

All values are stored in `localStorage['bmbp-tv-v1']` as `{best, muted, crt, fx, volume, musicVolume, announcerVolume, touchAuto, showHud, autoFullscreen, geoGlow}` (volumes as 0-1). Read at load (25-31, 488); a missing boolean means on, except `muted` (off) and `fx` (reduced-motion based). The range and checkbox initial values are written at 33 and by `syncSettings`.

Footer: `Changes apply at once.` + `DONE` (`.primary`) → `menuCloseSettings`.

### 3.14 Pause (`menuBuildPause`, 8552-8568)

Keeps `#pauseHeading`, `#pauseNote`, `#resumeBtn`, `#pauseMap`, `#pauseHowBtn`, `#pauseRecords`, `#devPause`, `#restartBtn`, `#geoExitPractice`, `#coopLeaveGame`, `#runBoosts`, `#pauseTools`; everything else in the old card is dropped (5.1). Card gets `menu-dialog` (760 px):

- Header: eyebrow `CURRENT RUN`, `#pauseHeading`, `#pauseNote`. No Back button in the header.
- Body: two columns (`1.1fr / 1fr`, one column at ≤480 px):
  - `section.menu-action-list` "Pause actions", buttons with a trailing `→`: `#pauseMap` "Circuit map" (`openMap`), `#menuPauseRoomGuide` "Room guide" (hidden unless in a themed room; label `<TITLE> guide`), `#pauseHowBtn` "How to play" (`openHow`), `#menuPauseSettings` "Settings", `#pauseRecords` "Player records", then `#roomEditorPause` "Room editor" (added at 9344).
  - `aside.menu-run-aside`: `THIS RUN`, `#menuRunScore` (money), `#menuRunMeta`, then `#runBoosts` (perk name, weapon, bonuses; `refreshBoostPanel` 2846, called by `pauseGame`).
  - `details.menu-details.menu-pause-more` "Developer tools" holding `#devPause` "Open playtest tools".
  - `#rePauseTools` (editor frame-step tools, hidden unless an editor test is paused).
- Footer: left `.menu-pause-exit` = `#restartBtn` "Restart run" + `#menuPauseHome` "Main menu"/"Leave game" (`menuAskHome`); right `#resumeBtn` "RESUME GAME →" (`.primary`).
- `#geoExitPractice` and `#coopLeaveGame` stay in the card but are permanently hidden (`display:none`); `#pauseTools` hidden. Their jobs moved to "Main menu".
- Heading/note text: base `pauseGame` (3526) sets `#pauseNote` = `<room name> · [<"Clear the remaining enemies." | "<n> seconds of arrivals left."> · ]<"Secret: "+clue | challenge>`; the co-op wrapper (4610) sets heading `TEAM PAUSED` (host) or `SETTINGS` (guest) and a note, and hides Restart for guests; a frame error sets `BROADCAST INTERRUPTED` (8958); `coopDisconnect` resets `BROADCAST PAUSED` (3956).
- Pausing: `pauseGame` only from play; `clearInputs`; stop voice; focus Resume. `resumeGame`: mode play, `clearInputs`, `audio.init()`, hide overlays, focus canvas. `togglePause`: play → pause; pause → resume; map → close map.

### 3.15 Help (`menuBuildHelp`, 8569-8592)

Reads the old `howOverlay` card: the `.how-grid` pairs, `.how-goal`, the direct `p` children (credits = last, life = the one starting "One hit"), the first `.touch-help`. `#howX` becomes a `.secondary` Back `← Back` (`aria-label "Back"`) in the header; `#closeHowBtn` becomes `DONE`. New card `modal-card menu-dialog` (820 px). Header: eyebrow `GAME GUIDE`, heading `HOW TO PLAY` (`#howHeading`). Tabs "How to play sections":

- **Controls** (`menuHowControls`): a `dl.how-grid` of the pairs whose key is MOVE, AIM + FIRE, SPACE / PERK, TOUCH, PAUSE, MAP (in markup order); SPACE / PERK and MAP text replaced (5.8). Then the touch-help paragraph (visible only in touch mode) and a small-print line.
- **Game rules** (`menuHowRules`): `.how-goal`, then the remaining pairs (PASSIVE PERKS, INVULNERABILITY, SCREEN WIPE, BOARD, LEAVE, FAN GIFTS, DOORS, ROOM ATTACKS, NEW GUNS; NEON ROOM is dropped), then the "One hit" paragraph.
- **Room guides** (`menuHowRooms`): note, then a `.menu-action-list` of 10 buttons `#menuHelp-<id>` labelled with the theme `name` → `menuThemeGuide(id)`, then `details` "Game credits" with the credits paragraph.
- Footer: `Keyboard, mouse, gamepad, and touch.` + `DONE`.
- `openHow` (3529): `howReturn=mode`; remembers focus; clears inputs in play; mode `help`; stop voice; focus DONE. `closeHow`: back to `howReturn` (title/pause overlay, or none), restore focus. Co-op guest wrappers set `localMenu` (4613-4614).

### 3.16 Map (menu side: `menuBuildMap`, `menuMapDetails`, 8597-8613)

`menuFrameExisting('mapOverlay','.map-card','.map-head')` makes `.map-card` a `menu-dialog` (1080 px) with `.map-head` as `.menu-header` and every other child moved into a new `.menu-body`. `#mapClose` = `← Back`. A picker row is inserted between header and body: label `INSPECT A ROOM`, `select#menuMapRoom` (`onchange` → `selectMapRoom(value)`), hint. `#mapDetail` gets `tabIndex=-1`; a click on `[data-map-exit]` inside it selects that room and focuses the detail.

`menuMapDetails()` (called at the end of `drawCircuitMap`): rebuilds the options only when the route changed (`dataset.route !== CIRCUIT_MODE`): `"<n>. <room name>"` for the 9 `CIRCUIT_ROUTE` rooms; sets the value to `mapSelection`; appends a `NEXT LEVEL · NORTH DOOR` section with a button `NEXT <next room name> →` (`data-map-exit`), or, for the House (`circuitNext` = `finish`), a small-print line. Drawing, node keys, status texts and instructions otherwise belong to circuit.md. On ≤700 px or ≤500 px tall the header shrinks and the eyebrow, header paragraph and picker hint are hidden (8224-8231).

### 3.17 Records (menu side: `menuBuildRecords`, 8614-8624)

Framed like the map (960 px). Heading `PLAYER RECORDS`, Back `← Back` (the eyebrow `BMBP / CONTESTANT ARCHIVE` and `#recordIdentity` stay in the header). The card is rebuilt as header, `.record-nav`, body, footer: the section nav is lifted out of the scrolling body so it stays fixed under the header (a tab strip styled like `.menu-tabs`, but it keeps `aria-pressed` buttons, not `role=tab`, so arrows move focus spatially instead of switching tabs; 6-column grid at ≤480 px with the last two spanning 3). Adds an `ACCOUNT` tab button (`#recordAccountTab`, `data-record-tab=account`) to `.record-nav` and moves the account card, profile form, footnote and policy links into `section#recordAccount` "SAVE ACROSS DEVICES" (hidden until that tab). Clicking any records tab resets body scroll. Footer `.menu-record-status` holds `#recordSync`. The leaderboard select label becomes `SCOREBOARD`. Everything else: records.md 3.7 and 5.

### 3.18 Co-op lobby (menu side: `menuBuildCoop`, `menuLobbySync`, 8625-8644)

Framed (900 px). Heading `ONLINE CO-OP`, eyebrow `PLAY WITH FRIENDS / 2–4 PLAYERS`; the header keeps `#coopBack` (its text `BACK`/`LEAVE` is set by `coopLobbyUI`). Body, in order:

1. `#menuCoopName` (grid 180 px / 1fr): `CONTESTANT NAME` label, `#coopName` (max 16, placeholder `Contestant`), `This is the name your teammates will see.`
2. `#coopConnect` restyled as `.menu-coop-options`, two cards: `#menuCoopHost` `HOST A GAME` / `Create a room and share its code with your friends.` + `#menuCoopRoute` (`PLAYTEST CIRCUIT` + `#coopRouteNote`, made at 7463) + `#coopHost` `CREATE ROOM →` (`.primary`); and `JOIN FRIENDS` / `Enter the room code shared by your host.` + `ROOM CODE` label + `.coop-join` (`#coopCode` max 16, placeholder `XXXXXXXX`, `aria-describedby=coopStatus`; `#coopJoin` `JOIN ROOM`). The old `OR JOIN A FRIEND` divider is dropped.
3. `#coopRoom` (shown once connected): room code + COPY, `#coopSeats` (4 columns; 2 at ≤700 px), then `#menuCoopRoomSettings` (2 columns; 1 at ≤480 px) holding `#menuCoopRoute` (moved in by `menuLobbySync` once connected) and the `.coop-perk-choice`, then `p#coopRule` (outside the settings grid), then `.menu-coop-room-actions` with `#coopReady`, `#coopStart`, `#coopLeave` (flex, equal widths).
4. `details.menu-details.menu-coop-rules` "How co-op works": the old info column minus its `ONLINE CO-OP 01 — 04` banner and first paragraph (so: the players/enemy-HP scale and two small-print paragraphs).
5. `#coopNetwork` details, summary renamed `Advanced connection settings`.

Footer: `#coopStatus`. `menuLobbySync()` (called from `coopLobbyUI`): when any player is connected, move `#menuCoopRoute` into the room settings and hide the name block; otherwise put the route back into the Host card. Lobby logic, seats and perk rules: coop.md 3.19.

### 3.19 Starting perk (`menuBuildPerks`, 8645-8653; timer 1034-1037)

- Card becomes `perk-card menu-dialog` (920 px). Header: eyebrow `#menuPerkMode`, heading `CHOOSE A STARTING PERK` (`#perkHeading`), Back `#menuPerkBack` `← Back` → `menuHome` (hidden in co-op). Body: the 8-button `.perk-grid` (3 columns; 1 column at ≤700 px; 3 columns in short landscape). Each button gets a kicker `small.menu-choice-kicker` (4.4); its `strong` line is hidden by CSS. Footer: two-line hint + `#perkCountdown` (`role=timer`, `aria-live=off`, `aria-label "Time before Wipe Pocket is selected automatically"`).
- `beginPerkSelection()`: `#againBtn` text `PLAY AGAIN`; `#geoExitPractice` hidden; `audio.init()`; `audio.resetVoice()`; `resetRun(false)`; stop voice; clear banner; mode `perk`; `perkDeadline = performance.now() + 10000`; `setInterval(updatePerkCountdown, 100)`; show; focus `#perkA`; `enterImmersive()`.
- `updatePerkCountdown()`: `AUTO SELECT A IN <seconds, 1 decimal>s`; at 0 → `finishPerkSelection('A')`. Wall-clock based: it keeps counting while the tab is hidden.
- Choosing: click a card, key A-H, or pad A on a focused card → `finishPerkSelection(code)`: clear interval; `state.perk=code`; reset pull timers; `nukes = code==='A' ? 1 : 0`; mode play; `touchHintUntil = clock + 6`; `#pauseNote` reset; hide overlays; focus canvas; `enterImmersive()`; `announce('PERK <code> LOCKED', <perk hint>, 'intro', 3.2)`; then the entrance (`arcadeBeginEntrance`).
- In co-op the perk comes from the lobby and `finishPerkSelection` runs at once (3967).

### 3.20 Class choice (menu side: `menuBuildClasses`, 8654-8661)

Card gets `menu-dialog` (820 px). Header: eyebrow `THE GAUNTLET / CLASS SELECT`, heading `CHOOSE YOUR CLASS` (no Back). Body: `.gclass-grid` (2 columns; 4 in short landscape ≥600 px wide). Each hero button gets kicker `PRESS 1`..`PRESS 4`, `b` name in the hero colour (`--hero`), `strong` weapon, `span` description. Footer: `#gClassStatus` + `#gClassTimer` (`aria-label "Time before Warrior is selected automatically"`). Timer, status texts, 10-second simulation-time countdown and pad control: gauntlet.md 3.18 (7589-7699).

### 3.21 Results (`menuBuildResults`, 8662-8673; text from `endRun` 1332)

Card gets `menu-dialog` (680 px, heading 36 px). Header: `#endEyebrow`, `#endHeading`. Body: `.menu-result-score` (`TOTAL WINNINGS` + `#endScore` 62 px `--display` (Impact) font, centred); `.result-stats` (3 columns: `#endKills` TAKEDOWNS, `#endPrizes` PRIZES, `#endTime` AIR TIME `mm:ss`); `.result-line` (`#endRankLabel` / `#endRank`); `#endNote`; `details` "Developer tools" with `#devEnd` "Developer tools". Footer: `.menu-result-actions` = `#continueBtn`, `#againBtn` (+ `#reEndEdit` "Back to room editor", 9348); `.menu-end-links` = `#endRecords` "Player records", `#menuEndHome` "Main menu" → `menuHome`. A capture click listener on `#againBtn` (8672): with a practice id or Dev Mode on, it cancels the normal handler and calls `menuRestart()`. The editor adds its own capture listener for editor tests (9355). Co-op: `#coopEndLeave` "LEAVE ONLINE GAME" is inserted after `#endNote` (4155).

Result text rules (`endRun`, solo): see 5.13. `continueBtn` visible only when lost with credits left; `againBtn` is `.primary` when won or out of credits, else `.secondary`. A new best (not geometry practice, not Dev, not an editor test) is saved to `best`.

### 3.22 Confirm dialog (8691-8694)

`#menuConfirmOverlay`, card 540 px. Header: eyebrow `CURRENT RUN` (never changes), heading `#menuConfirmHeading` (default `LEAVE THIS RUN?`). Body: `p#menuConfirmCopy`. Footer, right-aligned: `#menuConfirmCancel` `Cancel` (secondary), `#menuConfirmAccept` (primary, default `Leave run`). Callers: `menuAskHome`, restart, the editor (`DISCARD ROOM CHANGES?`, `DELETE SAVED ROOM?`, `START ROOM TEST?`).

### 3.23 Developer frame (`menuBuildDeveloper`, `menuDevSync`, 8674-8688)

- Regroups the Quick tab's `.dev-shortcuts` buttons into `.menu-dev-presets` sections; each button lands in the first group that matches:
  - `ROOMS`: `[data-h-stage="relays"]`, `[data-rob-wave="1"]`, `[data-tilt-start="banks"]`, `[data-gnt-start="dungeon"]`, `[data-start="geometry"]`;
  - `BOSSES + LATE WAVES`: everything else except `[data-start="vault"]`;
  - `BONUS ROOM`: the rest (Prize Rush).
  Resulting order (the rooms insert at the front): ROOMS = RINGFALL, ROBOTRON, TILT TABLE, GAUNTLET DUNGEON, WARS OF GEOMETRY; BOSSES + LATE WAVES = HUNTERS, HALO / ZEALOT, BRAIN DRAIN, LAST HUMAN, TILT ENGINE, HOLLOW KING, BOSS · PHASE 1/2/3; BONUS ROOM = PRIZE RUSH. Grids are 3 columns (2 at ≤480 px).
- Adds `.menu-dev-section` (`TOOL SECTION` label + `select#menuDevSection` of `DEV_TABS`) at the top of `.dev-main`; it is shown only at ≤760 px, where the sidebar is hidden. Change → clear search, `devSelectTab(value)`. Each sidebar tab gets `aria-label` = its label.
- `menuDevSync()` (called from `devSyncUI` 6782): select = `dev.tab`; `#devEnable` hidden when Dev is active or it was opened from title/end; `#devResume` and `#devInspect` hidden unless active and not opened from end; `#devExit` hidden unless active.
- Everything else about Dev Mode belongs to devmode.md.

### 3.24 Contestant pass (title card; data rules in records.md 3.10 and 4.2-4.3)

`menuPassCard()` builds `section.show-pass#showPass` `aria-label "Contestant pass"`: head (`CONTESTANT PASS` kicker, `#showPassName`, `#showPassState`), `#showPassStats` (4 cells), `#showPassSpot` (`b` kicker with a pink `★ ` prefix via CSS, `span` line, meter `div.show-pass-meter > i`), and `#showSignIn` (`GOOGLE_MARK` + `Continue with Google`, `.show-button.show-signin`, hidden by default, click → `recordLogin()`). `menuPassSync()` fills it on every title show and every `recordRenderAccount`. The spotlight shows `top[menuUI.spot % top.length]` of the three heaviest applicable lines. See 12 for the rotation bug.

## 4. Data tables

### 4.1 `MENU_THEMES` (order = featured grid and help list order)

| # | id | name | title | kind | colour | button | overlay | heading | close | start | practice |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | powder | Powder Keg | POWDER KEG | Bomb chains + breakable arenas | #ecad75 | powderTry | powderGuide | powderHeading | powderGuideClose | powderGuideStart | `devStart('powder')` |
| 2 | haunted | Haunted Hotel | HAUNTED HOTEL | Spirit capture + living weapons | #b1d9bd | hauntedTry | hauntedGuide | hauntedHeading | hauntedGuideClose | hauntedGuideStart | `devStart('haunted')` |
| 3 | paint | Paint the Town | PAINT THE TOWN | Cel-shaded ink battles + territory | #f184b1 | paintTry | paintGuide | paintHeading | paintGuideClose | paintGuideStart | `devStart('paint')` |
| 4 | drift | Star Drift | STAR DRIFT | Zero-gravity salvage + weapon recoil | #91bedc | driftTry | driftGuide | driftHeading | driftGuideClose | driftGuideStart | `devStart('drift')` |
| 5 | train | High Noon | HIGH NOON | Moving train roofs + daring vaults | #deb679 | trainTry | trainGuide | trainHeading | trainGuideClose | trainGuideStart | `devStart('train')` |
| 6 | halo | Halo / Ringfall | RINGFALL | Shield + cover combat | #b6cf8a | haloTry | haloGuide | haloHeading | haloGuideClose | haloGuideStart | `hPractice('relays', p, s)` |
| 7 | gauntlet | The Gauntlet | THE GAUNTLET | Dungeon + class choice | #e9c583 | gntTry | gntGuide | gntGuideTitle | gntGuideBack | gntGuideStart | `gPractice()` |
| 8 | tilt | TILT / Pinball | TILT | Steel balls + target banks | #e2a78b | tiltTry | tiltGuide | tiltGuideTitle | tiltGuideBack | tiltGuideStart | `tPractice()` |
| 9 | robotron | Robotron / Last Human | LAST HUMAN | Human rescue + five waves | #f49aab | robTry | robGuide | robHeading | robGuideBack | robGuideStart | `rPractice()` |
| 10 | geometry | Wars of Geometry | WARS OF GEOMETRY | Neon arena + chain blasts | #83ccee | geoPracticeBtn | geoGuide | geoGuideHeading | geoGuideBack | geoGuideStart | `beginGeometryPractice()` |

Each theme's `intro`, three `rules` `[title, text]` and `controls` text are verbatim at 2389-2393 and 8238-8256 (listed in 5.3). `icon` = the id.

### 4.2 `menuIcon(name)` (8258-8273)

`<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">` + a path set; unknown names fall back to `arrow`. Sets: powder, haunted, paint, drift, train, arrow, halo, gauntlet, tilt, robotron, geometry (verbatim at 8260-8270). Drawn with the page's global svg style (`fill:none; stroke:currentColor; stroke-linecap/linejoin:round`), stroke width 1.3 in the guide intro, stroke colour `var(--theme)`. `assets/licenses/phosphor-icons-LICENSE.txt` (MIT) also ships; the code does not say which icons it covers, so keep it with any icon set carried over.

### 4.3 Show art (7984-8049)

Palette: ink `#07121b`, pink `#ff169c`, rose `#b0086c`, gold `#ffdb37`, amber `#d99a12`, cream `#fff4d6`, cyan `#6ef1d2`. Lettering ramps `[top, fill, low]`: GOLD `#fff7b8, #ffdb37, #f0a91b`; BLUE `#9dbcff, #3b6cff, #1b3fc4`. Halftone base `#0a40d8`, dots `#0633b8`. Burst inner fill `#fff09a`. Ribbon underline `#e9cf8e`. Curtain folds `#1446dc` / `#0d38c0`, fold highlight `#2d5ef2`. Spotlight beams `#ffe98a38` (translucent). Stage floor `#0b1f6e`. Podium panel `#1446dc`.

Helpers (all on a fresh canvas, `imageSmoothingEnabled=false`; `sheet()` returns `toDataURL()` PNG):

| Helper | Rule |
|---|---|
| `poly(g, pts, color)` | Hard-edged scanline fill. For each integer row `y` from `floor(minY)` to `ceil(maxY)-1`, sample at `y+.5`: every edge `(a,b)` with `a.y <= y+.5` differing from `b.y <= y+.5` gives `x = a.x + (y+.5-a.y)/(b.y-a.y)·(b.x-a.x)`; sort; fill each pair `[round(x0), round(x1))` one pixel tall |
| `burst(g, x, y, outer, inner, points, color)` | Star polygon, `2·points` vertices, angle `-π/2 + i·π/points`, radius `outer` for even i, `inner` for odd |
| `halftone(r, w, h, z=1)` | Fill base; for `y = 0; y < h; y += 4z`, for `x = (y/z % 8 ? 2z : 0); x < w; x += 4z`: a `z×z` dot |
| `glyphs(label, z, color)` | Canvas `textWidth(label,z) × 7z` with `pxText(label, 0, 0, z, color, 'left', no shadow)`. `textWidth = max(0, len·6-1)·z`; the 5×7 `FONT` (266) |
| `title(g, label, x, y, z, ramp, edge=2, drop=3)` | `left = round(x - textWidth/2)`. `stamp(color, shift, size)` draws the glyph canvas at every `(dx, dy)` in `[-size, size]²`, offset by `shift`. Order: `stamp(ink, drop, edge+1)`, `stamp(pink, drop, edge)`, `stamp(ink, 0, edge)`, then glyph rows 0-6 (all 7) with `fill`, rows 0-1 with `top`, rows 5-6 with `low` (each a slice of `rows·z` px starting at `from·z`, from `[[fill,0,7],[top,0,2],[low,5,2]]`); row 6 stays `low`, so the bottom glyph row is the dark band |
| `ribbon(g, r, x, y, label)` | `w = textWidth(label,1) + 18`, `left = round(x - w/2)`. For `side = -1, 1`: `inner = x + side·(w/2-4)`, `end = x + side·(w/2+11)`; ink tail `[[inner,y+3],[end,y+3],[end-5side,y+10],[end,y+17],[inner,y+17]]`, rose tail `[[inner,y+4],[end-2side,y+4],[end-7side,y+10],[end-2side,y+16],[inner,y+16]]`. Then ink `(left-1, y-1, w+2, 15)`, cream `(left, y, w, 13)`, `#e9cf8e` `(left, y+11, w, 2)`, label in ink at `(x - textWidth/2, y+3)`, size 1 |
| `spark` | 7×7 sprite `['...o...','..oyo..','.oyWyo.','oyWWWyo','.oyWyo.','..oyo..','...o...']`, o ink, y gold, W cream |
| `host` | `makeSprite(SHOW_HOST, SHOW_HOST_PAL)`: 37×34 host in a pink jacket, blue lapels, gold tie, silver hair, holding a microphone (rows at 7986, palette at 7987: o #07121b, H #f4f6f8, h #c4ccd4, d #7d8794, s #f5bd92, S #d38f66, r #ff8f9e, w #fff9ef, m #8c1238, p #ff2fa6, P #c0107a, b #2f63ff, y #ffdb37, Y #d99a12, g #fff08a, k #2b303b, K #b9c3cf, W #ffffff) |
| `random()` | Park–Miller: `seed = seed·16807 % 2147483647`, return `seed/2147483647`, `seed` starts at 11. The stage is identical on every load |

Sheets:

| Sheet | Size | Contents, in draw order |
|---|---|---|
| `paper` | 64×64 | `halftone(z=4)` (4 px dots every 16 px, alternate rows offset 8 px) |
| `splashLogo` | 224×184 | bursts at (112,104): (70,50,16 pts, ink), (66,47, gold), (54,41, `#fff09a`); `BIG MONEY` at (112,8) z3 GOLD; `BIG PRIZES` at (112,38) z3 GOLD; `TV` at (112,78) z7 BLUE, edge 3, drop 4; ribbon at (112,150) `THE BROADCAST CIRCUIT`; sparks at (12,72), (204,12), (200,118), (20,128) |
| `menuLogo` | 272×84 | bursts at (234,36): (35,25,12 pts, ink), (32,23, gold), (24,18, `#fff09a`); `BIG MONEY` (98,5) z3; `BIG PRIZES` (98,33) z3; `TV` (234,22) z4 BLUE edge 2 drop 3; ribbon (98,64) |
| `stage` | 209×118 | halftone z1 over all; `set = 114`: 8-px curtain folds from x=114 alternating `#1446dc`/`#0d38c0` with a 1-px `#2d5ef2` line at x+2; ink divider (112,0,2,h); beams `[[124,0],[136,0],[160,74],[132,74]]` and `[[188,0],[198,0],[190,74],[160,74]]`; pink valance (114,0,95,6) with ink/pink scallops every 8 px (`[[x-1,6],[x+9,6],[x+4,11]]` / `[[x,6],[x+8,6],[x+4,10]]`); gold band (114,4,95,2); bulbs 2×2 at (x,1) for x = 117, 123, … alternating cream/amber by `(x/6|0)%2`; side drape: ink x=198, pink 199-208, rose stripes at 202-203 and 206-207; 46 confetti; host at (121,12) scaled 2× (74×68, centred on x=158); floor (114,113,95,5) `#0b1f6e` with a gold top line; podium: ink (133,66,50,5), gold (134,67,48,2), 2×1 bulbs at x=136..176 step 5 (cream/amber), ink body (135,71,46,47), pink (136,71,44,47), ink (140,75,36,43), blue panel (141,76,34,42), star burst (158,94) (13,6,5 pts ink) and (11,5, gold); prizes at 2×: tv (110,56), cash (110,86), cash (104,100), gold (116,106), toaster (174,56), gold (176,86), gold (184,100), gold (172,106) (tv and toaster use their 16×16 normalised cells, cash and gold their 14×8 sprites; `ICONS` 292-316); 8 more confetti |

Confetti = `rect(114+3 + rand·(209-114-16), 12 + rand·52, 1 + (rand < .4), 1 + (rand < .4), [pink, gold, cyan, cream][rand·4|0])`, 5 random draws each, evaluated left to right.

### 4.4 Perks on the perk screen

| Key | Title (`b`) | Kicker | Card text (`span`) | Hidden `strong` |
|---|---|---|---|---|
| A | A · WIPE POCKET | CLEAR THREATS | Store one screen wipe. Use your perk to clear threats. (7368) | START WITH + HOLD 1 WIPE |
| B | B · TWO-GUN ACT | KEEP A RESERVE | Carry two special guns. Use your perk to throw and swap. (7369) | HOLD 2 SPECIAL WEAPONS |
| C | C · PULL | GATHER SUPPLIES | Use your perk to pull nearby items. Recharges in 10 seconds. (7370) | INSTANT ITEM PULL |
| D | D · FOREVER ARMED | KEEP YOUR SPECIAL | Special weapons never expire. Pickups replace your equipped gun. Starting perks are disabled in themed rooms. | NO WEAPON TIME LIMIT |
| E | E · TRIPLE THREAT | FIRE THREE TOGETHER | Fire 3 different specials together for half as long. Duplicates refresh; a fourth replaces the oldest. Starting perks are disabled in themed rooms. | 3 GUNS / HALF DURATION |
| F | F · SPECIALIST | BUILD YOUR FAVORITE | Collect your equipped special again to upgrade and refresh it. Three levels per weapon. New weapons start at level 1. | UPGRADE TO LEVEL 3 |
| G | G · DOUBLE DEAL | GROW EVERY BONUS | Double your benefit from every sponsor gift you collect. | DOUBLE EVERY GIFT |
| H | H · TACTICAL ROLL | DODGE THE DANGER | Space rolls in your movement direction, or toward your aim while standing still. You are invulnerable throughout the roll. Recharges in 3 seconds. | ROLL THROUGH DANGER |

The `PERK <X> LOCKED` announcement caption uses `STARTING_PERKS[X].hint` (347-356).

### 4.5 Title layout units (desktop and large screens)

`--show-unit = min(100vw/1672, 100dvh/941)` (written `min(.0598086124vw, .106269926dvh)`). The card is `1672 × 941` units, centred on a `#063cc6` overlay; one stage pixel = 8 units (the 209×118 stage covers it with `object-fit:cover`).

| Element | left | top | width | height | Notes |
|---|---|---|---|---|---|
| `.show-logo` | 34 | 16 | 872 | 302 | `object-fit:contain` |
| `.show-actions` | 94 | 334 | 718 | auto | column, gap 12 |
| `.show-start` | – | – | 100% | 122 | radius 33, font 104u, gold, pink drop shadow `5u 8u` |
| route note | – | – | 100% | auto | font `clamp(10px, 21u, 18px)`, bg `#072daa`, 2px `#efc834` border, radius 8px |
| `.show-links` | – | – | 100% | 66 each | grid `1fr 1fr 1.2fr`, gap 10, font 30u |
| `.show-utility` | 34 | 830 | 778 | 63 each | 4 columns (editor CSS 9211), gap 12, font 26u |
| `.show-foot` | 44 | 903 | 752 | auto | font `600 max(10px, 11u)`, space-between |
| `.show-splash-logo` | 30 | 22 | 878 | 730 | `object-fit:contain` |
| `.show-enter` | 99 | 790 | 560 | 106 | pink bg, gold text, font 78u, radius 52 |

Show button base (8067): height 72u (min 44 px), 5u black border, radius 27u, bg `#0048ce99`, cream text, `inset 0 0 0 5u gold` + `0 3u 0 black`, Showtime 48u uppercase, `-webkit-text-stroke: 7u black` with `paint-order: stroke fill`, text shadow `0 3u 0 black`; hover bg `#ff169c` gold text; active `#ec0089`. Links and utility buttons use the paper texture (64 px tiles), removed on hover.

Phone and small screens (≤900 px wide or ≤560 px tall, 8117-8143): the card fills the overlay and scrolls; stage 260 px tall, anchored right-top (the host shows); menu column max 560 px centred, padding-top 264 px; logo 136 px tall at top 128; buttons 48 px/28 px text; Start 64 px/43 px; links stacked; utility 2 columns, 48 px, 20 px text; foot wraps. Splash: grid rows `1fr / 68px`, top padding `min(34dvh, 300px)`, stage height the same while the splash shows, Enter 68 px tall, `clamp(28px, 10vw, 43px)`. Tall tablets (600-900 wide, ≥1000 tall, 8144): stage 44dvh (max 560). Landscape phones (≥600 wide, ≤560 tall, 8154): stage full height, menu column 57% on the left, links in 3 columns, splash 54% wide. ≤599 wide and ≤650 tall: stage 156 px (menu padding-top 148, logo top 38, 110 tall).

Utility row, effective values: the room editor's style block (9211-9212) is appended after `menuRefreshStyles` with the same selectors and `!important`, so it wins every tie: 4 columns and 26u text on large screens; 2 columns and **20 px** text whenever `(max-width:900px),(max-height:560px)` matches. That overrides SHOW_CSS's own small-screen utility sizes (18 px phone, 27 px tall tablet, 17 px landscape phone, 16 px at ≤359 wide), which are therefore dead; only their heights (48/60/44 px) still apply.

### 4.6 Skin tokens

| Token | `body.menu-ui` (7710) | `body.host-show` (8055, wins) |
|---|---|---|
| menu font | `"Segoe UI", system-ui, sans-serif` | same |
| border | #35505a | #4566c2 |
| muted | #a0b6bc | #bdcbf7 |
| surface | #10232d | #102968 |
| ink | #e8efdf | #fff9df |
| accent | #f4cf61 | #ffec32 |
| show colours | – | blue #064af2, pink #ff169c, gold #ffec32, black #070713, cream #fff9df |

Global (main.css:1): `--yellow #f4cf61`, `--cyan #69e3d1`, `--pink #f26a8e`, `--mono 'Courier New'`, `--display Impact, 'Arial Narrow', 'Arial Black'`. Display font: `@font-face Showtime` from `assets/fonts/luckiest-guy.ttf` (Luckiest Guy; license `assets/licenses/luckiest-guy-LICENSE.txt` must ship), `font-display:swap`; also used by the briefing card and Paint the Town canvas text.

Dialog skin (host-show, 8093-8108): `.menu-dialog` 3 px black border, 5 px gold top, radius 16, bg `#10265f`, shadow `7px 8px 0 pink, 0 24px 70px #0008`; header bg `#123caa` with 3 px black bottom; `h2` Showtime gold, 2 px black stroke, `2px 3px 0` black shadow; eyebrow `#f9b9e8`; header/footer text `#d2ddff`; footer bg `#0b1e50`, 2 px `#4167be` top; tabs bg `#123caa`, text `#e4eaff`, selected gold text + gold underline on `#c3006d`; `.secondary` bg `#133b98`, cream text, 2 px `#5270bf`, radius 8, `0 2px 0` black shadow, hover `#234fae` gold border; `.primary` gold bg, black text, 2 px black border, radius 10, `3px 4px 0` pink shadow, Showtime 20 px/1.25, hover `#fff687`; fields bg `#0a1a45`, border `#647bc5`, radius 7; `accent-color` gold. Overlay backdrop `#020b35e8`. Focus ring: 3 px cream outline, offset 5 px, plus `0 0 0 8px` pink shadow.

Dialog frame (7772-7791): header padding `22px 26px 19px`, eyebrow 11 px, `h2` 32 px (28 at ≤700, 25 at ≤480 or short), header `p` 13 px max 560 px; body padding `24px 26px`, scrolls; footer padding `17px 26px 20px`, flex space-between, `.primary` min 200 px; tabs 44 px tall, `10px 17px`, 3 px underline. Buttons at least 44 px tall. Dialog widths: settings 650, confirm 540, end 680, pause 760, default 780, theme 800, help 820, class 820, co-op 900, perk 920, records 960, featured 1000, map 1080; all `max-width:100%`, `max-height:100%`.

### 4.7 Settings key table (Controls tab)

| Term | Text |
|---|---|
| MOVE | W A S D · Left stick |
| AIM + FIRE | Arrow keys · I J K L · Right stick / Or hold the left mouse button. |
| PERK | Space · ordinary rooms only |
| CAMERA | Z changes between the full arena and close view. |

## 5. Player-facing text

### 5.1 Markup text discarded or hidden by the rebuild (do not port unless wanted)

Title card: `BIG MONEY · BIG PRIZES TV`, `WELCOME TO` / `THE MONEY PIT`, `YOUR ROUTE. YOUR RISK. YOUR PRIZE.`, `Clear nine levels. Earn the secret rooms. / Take the cash. Then beat the House.`, `ENTER THE ARENA`, `TRY WARS OF GEOMETRY` / `SOLO TEST / NO SAVED SCORE`, `VIEW THE CIRCUIT MAP`, `ONLINE CO-OP / UP TO 4`, `HOW TO PLAY ↗`, `PLAYER RECORD + LEADERBOARD`, `DEV MODE / PLAYTEST TOOLS`, room try buttons (`TRY THE GAUNTLET`, `TRY TILT / THE PINBALL ROOM`, `TRY ROBOTRON / LAST HUMAN`, `TRY HALO / RINGFALL`); the hidden prize seal `GRAND PRIZE $50,000 BEAT THE HOUSE`. Pause: eyebrow `A WORD FROM OUR SPONSOR`, `BACK ON AIR`, `CIRCUIT MAP + SECRET CLUES`, `CONTROLS + RULES`, `NEW CONTESTANT`, `RETURN TO TITLE`, `LEAVE ONLINE GAME`, `CIRCUIT 1 · SUPPLIED ANNOUNCER CLIPS`, `ESC / P TO RESUME · M TO MUTE`, `Drag on the left to move and fire automatically. Drag on the right to aim. Lift your fingers to stop.`, room pause buttons (`GAUNTLET / FIELD GUIDE`, `TILT / ROOM RULES`, `ROBOTRON / RESCUE RULES`, `RINGFALL / FIELD GUIDE`), the arcade note (7376) `The same controls apply in every room. On touch screens, your perk and room action stay at the bottom. Room controls are available below.` and the camera note (7464) `View: ALL shows the full arena. In portrait, the arena turns to fit the tall screen. NEAR returns to the close view. Up stays up during the one-second turn. Z also changes the view. Each screen direction keeps its choice.` Setting labels in capitals (`MASTER VOLUME`, `HIDE BROWSER BARS ON START`, …). Perk card: `CONTESTANT LOADOUT / STARTING PERK`, `CHOOSE YOUR EDGE.`, `Choose one perk for ordinary rooms. Themed rooms disable starting perks and keep earned sponsor stats. If you do not choose, Wipe Pocket is selected automatically.` Help: `CONTESTANT BRIEFING`, `MAKE IT A GOOD SHOW.`, `GOT IT`, the NEON ROOM entry. Co-op: `BMBP / FRIENDS ON AIR`, `FOUR PLAYERS. ONE BIG PAYDAY.`, `HOST A SHOW`, `OR JOIN A FRIEND`, `JOIN`, `CONNECTION SETTINGS`, `ONLINE CO-OP 01 — 04`, `Same crowd. Tougher enemies. Bring your friends to the show.` Results: the inline `TOTAL WINNINGS` label. Records: `YOUR PLAYER RECORD`, `SHOW`.

### 5.2 Title and featured

- Hidden heading: `Big Money Big Prizes TV — The Broadcast Circuit` (also the page `<title>`).
- Splash: `Press Start`; region `Welcome to the show`. Lettering: `BIG MONEY`, `BIG PRIZES`, `TV`, ribbon `THE BROADCAST CIRCUIT`.
- Main menu: `Start Show`; `9 LEVELS · ONE ROUTE · SECRETS TO EARN`; `Online co-op`, `Circuit map`, `Player records`; `How to play`, `Settings`, `Featured maps`, `Room editor`; `Best $N`; `Developer tools`; `PRIVACY`, `TERMS`. Landmarks: `Main menu`, `Game menus`, `More game menus`, `Game policies`.
- Contestant pass: `CONTESTANT PASS`; name `LOCAL CONTESTANT` / arcade name / `SIGNED-IN CONTESTANT`; state `SAVED TO YOUR ACCOUNT` / `NOT SAVED / THIS DEVICE ONLY` / `SAVED IN THIS BROWSER`; stats `BEST SHOW`, `TAKEDOWNS`, `CIRCUIT n / 9`, `AWARDS n / 12`; `Continue with Google`; spotlight kickers and lines and `PASS_QUIPS`: verbatim at 8375-8428 (records.md 4.2-4.3).
- Featured: eyebrow `THE BROADCAST CIRCUIT`, heading `FEATURED MAPS`, `← Back`, `Pick a room, learn the rules, then take a practice run. Practice scores and records are not saved.`; cards `MAP 01`..`MAP 10`, name, kind, `VIEW GUIDE →`, accessible name `View <name> guide`.

### 5.3 Theme guides

- Eyebrow `FEATURED THEME MAP / <NAME>`; heading = title; `← Back`; `Controls + room rules`; `START PRACTICE →`.
- Status: from title/featured `Solo practice. Scores and records are not saved.`; from pause `Room guide. Return to your current run when ready.`; from help `Room guide. Open a practice run from the main menu.`
- Halo loadout: `Starting weapons`, `WEAPON ONE`, `WEAPON TWO`; options = `H_GUNS` names: MA5 ASSAULT RIFLE, BR55 BATTLE RIFLE, M6D MAGNUM, PLASMA PISTOL, PLASMA RIFLE, NEEDLER, M90 SHOTGUN, SRS99 SNIPER RIFLE, M41 SPNKR, ENERGY SWORD (5771+).
- Intro, rules and controls text per theme, verbatim:

| Theme | Lines |
|---|---|
| Powder Keg | 2389 |
| Haunted Hotel | 2390 |
| Paint the Town | 2391 |
| Star Drift | 2392 |
| High Noon | 2393 |
| Ringfall | 8238-8240 |
| The Gauntlet | 8242-8244 |
| TILT | 8246-8248 |
| Last Human | 8250-8252 |
| Wars of Geometry | 8254-8256 |

Rule titles, for a quick check: LIGHT THE FUSE / REBUILD THE ARENA / BREAK THE FOREMAN; WEAKEN A SPIRIT / SWING AND CAPTURE / FINAL CHECKOUT; SHOOT TO PAINT / CLAIM THE PRESSES / COLOUR THE DIRECTOR; THRUST AND COAST / BRING IT HOME / FACE THE COLLECTOR; RIDE THE ROOFS / MAKE THE JUMP / CRACK THE ENGINE; USE COVER / CAPTURE THE RELAYS / COMPLETE THE MISSION; CHOOSE A CLASS / OPEN THE KEEP / DEFEAT THE KING; MOVE THE BALLS / BREAK THE TARGETS / STOP THE ENGINE; SAVE THE HUMANS / CHARGE THE EMP / SURVIVE FIVE WAVES; KEEP MOVING / HIT THE HEAD / USE BLACK HOLES.

### 5.4 Settings

Eyebrow `GAME OPTIONS`; `SETTINGS`; `← Back`; tabs `Audio`, `Display`, `Controls` (tablist `Settings sections`); labels `Master volume`, `Music volume`, `Announcer volume`, `Screen shake + flash`, `Neon room glow`, `Show score + lives`, `Full screen on start`, `Touch auto-fire + aim assist`; readouts `n%` (`n percent`); `SOUND ON`/`SOUND OFF`; ` Scan lines` (`Toggle screen scan lines`); `Toggle full screen`; `Press M at any time to mute or unmute. These levels are saved on this device.`; key table 4.7; `On touch screens, drag on the left to move. Drag on the right to aim and fire.`; `Changes apply at once.`; `DONE`.

### 5.5 Pause

Eyebrow `CURRENT RUN`; heading `BROADCAST PAUSED` / `TEAM PAUSED` / `SETTINGS` / `BROADCAST INTERRUPTED`; note (3.14; co-op notes `The whole team is paused. Keep this tab open.` / `The game is still live. Your player can be hit while this menu is open.`; initial `The doors can wait.`); actions `Circuit map`, `<TITLE> guide`, `How to play`, `Settings`, `Player records`, `Room editor`; `Pause actions`; `THIS RUN`; `$N`; `PLAYTEST CIRCUIT|SOLO PRACTICE|DEVELOPER TEST|ROOM TEST · N LIVES`; boosts panel (2846: perk name or `STARTING PERKS DISABLED`, `Themed room: use its room action. Earned sponsor stats stay active.`, weapon line, `YOUR BONUSES · n[ · NEXT GIFT ×2]`, rows, `Bonuses stay through lives and continues. A new run resets them.`, vehicle line `… armor hit left · N seconds. E or B to leave.`); `Developer tools` / `Open playtest tools`; `Restart run`; `Main menu` / `Leave game`; `RESUME GAME →`.

### 5.6 Confirmations

| Heading | Copy | Accept |
|---|---|---|
| RETURN TO MAIN MENU? | solo: `End this run and return to the main menu? You cannot resume this run.`; co-op host: `Leave the online game? This ends the session for all players.`; co-op guest: `Leave the online game and return to the main menu?` | Leave run |
| RESTART THIS RUN? | `Start again from the beginning? This resets the current run and sponsor boosts. Player records will not be deleted.` | Restart run |
| (editor) DISCARD ROOM CHANGES? / DELETE SAVED ROOM? / START ROOM TEST? | editor.md (9137, 9179, 9300) | – |

Eyebrow always `CURRENT RUN`; cancel `Cancel`.

### 5.7 Starting perk

Eyebrow `PLAYTEST CIRCUIT / 9 LEVELS / STARTING PERK` (initial `NEW RUN / STARTING PERK`); `CHOOSE A STARTING PERK`; `← Back`; cards 4.4; footer `Choose with a click, tap, or A–H. Wipe Pocket is the default.` / `Themed rooms disable starting perks; earned sponsor stats stay.`; `AUTO SELECT A IN 10.0s`; announcement `PERK X LOCKED` + hint.

### 5.8 Help

Eyebrow `GAME GUIDE`; `HOW TO PLAY`; `← Back`; tabs `Controls`, `Game rules`, `Room guides` (tablist `How to play sections`); footer `Keyboard, mouse, gamepad, and touch.`, `DONE`.
- Controls entries (index.html 108): MOVE `W A S D · Left stick`; AIM + FIRE `Arrow keys · I J K L · Right stick / Or aim with the mouse and hold left click.`; SPACE / PERK replaced by a list: `A · Wipe Pocket` `Use a stored screen wipe to clear threats.`; `B · Two-Gun Act` `Throw your equipped special gun and swap to the stored gun.`; `C · Pull` `Collect nearby items instantly. Recharges in 10 seconds.`; TOUCH `Drag on the left to move and fire automatically. / Drag on the right to aim and fire. / Change automatic fire in Settings → Controls.`; PAUSE `Escape / P · Gamepad Start`; MAP replaced: `Q · Gamepad Select · Pause menu` / `Inspect room rules, exits, and secret clues. Travel through doors during play.` Then (touch only) `The arena fits either screen direction. The camera can follow you. All rooms use the same scale. Tap the pause icon for sound and display settings.` and `Press Z to change between the full arena and close view. Change sound and display options in Settings.`
- Game rules: `.how-goal` `Pathing Mode lets you choose a route. Linear Mode visits all rooms, including secrets. Clear a room, take one gift, then use a door. Q opens the map. Z changes the view.`; PASSIVE PERKS, INVULNERABILITY, SCREEN WIPE, BOARD, LEAVE, FAN GIFTS, DOORS, ROOM ATTACKS, NEW GUNS: verbatim in index.html 108; then `One hit costs one life. A shield blocks hits. Pick up guns for 7 seconds of extra power. The default blaster has no time limit. Fast kills raise your cash multiplier. Earn an extra life at each $250,000.`
- Room guides: `Open a room guide to read its objective and controls. These guides do not start a new run.`; 10 buttons with theme names; `Game credits`: `Original art and code. Music: Circuit 1. Twelve supplied announcer clips, plus original game calls. An unofficial arcade homage.`

### 5.9 Map (menu-owned lines)

`← Back`; `INSPECT A ROOM`; `Inspect a level and its secret requirement. Follow the arrows from 1 to 9.`; options `n. <room name>`; `NEXT LEVEL · NORTH DOOR`; `NEXT <name> →`; `Clear the House, then use the north door to cash out and finish the show.`; instruction by entry: title `Select a room to read its rules and secret clues. Start a run to travel through the circuit.`; co-op guest `Select a room to read its rules. Your team is still playing while this map is open.` (effectively never visible: the co-op `openMap` wrapper, 4606, overwrites the instruction right after `setOverlay` whenever co-op is running, with `The whole team is paused. All survivors must use the same door to travel. Q or Escape closes the map.` for the host and `Combat continues while this map is open. Return to the arena to move. All survivors must use the same exit.` for guests); otherwise `Select a room to read its rules. Return to the game and use a door to travel. The game is paused.` (co-op wrapper replacements and all other map text: circuit.md).

### 5.10 Records (menu-owned lines)

`PLAYER RECORDS`, `← Back`, `ACCOUNT`, `SAVE ACROSS DEVICES` (`Account and cloud saves`), `SCOREBOARD`. The rest: records.md 5.

### 5.11 Co-op lobby (menu-owned lines)

`PLAY WITH FRIENDS / 2–4 PLAYERS`, `ONLINE CO-OP`, `This is the name your teammates will see.`, `HOST A GAME`, `Create a room and share its code with your friends.`, `CREATE ROOM →`, `JOIN FRIENDS`, `Enter the room code shared by your host.`, `JOIN ROOM`, `How co-op works`, `Advanced connection settings`, `PLAYTEST CIRCUIT` + `9 normal levels, one route. Secret rooms open only when your team meets their requirements.` (7452). Kept from markup: `CONTESTANT NAME`, `ROOM CODE`, `COPY`, `YOUR STARTING PERK`, scale `PLAYERS 1 2 3 4 / ENEMY HP 1× 2× 3× 4×`, both small-print rule paragraphs and the network texts (index.html 60-68). Dynamic lobby text: coop.md 5.

### 5.12 Class choice (menu-owned lines)

`THE GAUNTLET / CLASS SELECT`, `CHOOSE YOUR CLASS`, `PRESS 1`..`PRESS 4`; heroes (4625): WARRIOR / THROWN AXES / `Heavy axes. 120 vitality. Strong single hits.`; VALKYRIE / PIERCING SPEARS / `Spears pass through enemies. 100 vitality.`; WIZARD / ARCANE BOLTS / `Bolts burst on impact. 90 vitality.`; ELF / TWIN ARROWS / `Two fast arrows per shot. 90 vitality. Fast movement.` Timer and status: gauntlet.md.

### 5.13 Results

Solo (`endRun` 1332):

| Field | Won | Lost |
|---|---|---|
| eyebrow | BROADCAST COMPLETE | SIGNAL LOST |
| heading | YOU BROKE THE BANK. | OFF THE AIR. |
| rank label | SHOW RATING | THE SHOW IS NOT OVER |
| rank | continues used → `B · CROWD FAVORITE`; else `deathTotal < 3` → `S · PRIME TIME`; else `A · MAIN EVENT` | `N FREE CREDIT(S) LEFT` |
| continue | hidden | `BACK ON AIR · N CREDIT(S)` if credits > 0 |
| again | PLAY AGAIN | NEW CONTESTANT |
| note | new best: `NEW HIGH SCORE · Saved on this device.` (or `… Saved for this session only.` when storage failed); else `All prizes are fictional. The glory is real.` | new best as won; else `Continue from this room, or start a new run.` |

Geometry practice overrides: `WARS OF GEOMETRY TEST`; `GRID CLEARED.` / `TRY ANOTHER LINE.`; `Practice only. Scores and player records were not saved.`; again `PLAY THE FULL SHOW`; `ROOM TEST` / `NO RECORD SAVED`. Editor test (9208): `ROOM TEST COMPLETE`/`ROOM TEST ENDED`, `ROOM CLEARED.`/`TRY ANOTHER RUN.`, `LOCAL PLAYTEST`, `NO RECORD SAVED`, `RESTART ROOM TEST`, `Return to the editor to adjust this room. Test scores and records are not saved.` Co-op host: again `RETURN TEAM TO LOBBY`; co-op guest (`coopEndUI` 4148): `TEAM DOWN`, `ONLINE TEAM`, `N PLAYERS`, `WAITING FOR HOST / N CREDITS`, `HOST CONTROLS THE NEXT SHOW`, `The host can continue or return the team to the lobby.`, `LEAVE ONLINE GAME`. Menu-owned: `TOTAL WINNINGS`, `TAKEDOWNS`, `PRIZES`, `AIR TIME`, `Player records`, `Main menu`, `Developer tools` (twice). Screen-reader status on end: `You won. ` / `Game over. ` + `Total winnings: $N`.

### 5.14 Developer frame (menu-owned lines)

`ROOMS`, `BOSSES + LATE WAVES`, `BONUS ROOM`, `TOOL SECTION`, `Open playtest tools`, `Developer tools`.

### 5.15 Accessibility names

Canvas `aria-label` (index.html 33); `#a11yStatus` live region; overlays are `role=dialog aria-modal=true aria-labelledby=<heading id>`; hidden overlays get `aria-hidden=true` and `inert`.

## 6. State

| Where | Field | Type | Meaning | Lifetime |
|---|---|---|---|---|
| `menuUI` (8235) | `ready` | bool | Menu layer built | page |
| | `activeOverlay` | Element or null | Overlay shown by the last `setOverlay` | page |
| | `practice` | theme id or null | Current practice run, used by Restart, results "again", pause label | set by `menuStartPractice`; cleared by `menuHome`, Start Show, Dev start from the Dev screen (8814, 6636), editor test (9183) |
| | `settingsReturn`, `confirmReturn`, `featuredReturn` | `{mode, focus}` | Snapshots | until next open |
| | `confirmAction` | function or null | Pending confirm action | one confirm |
| | `themeReturns` | `{[themeId]: snapshot}` | Per-guide snapshots | page |
| | `pad` | `{direction, confirm, back, start, map}` | Last frame's pad state for edges | page |
| | `padAt` | ms | Last focus step time (210 ms repeat) | page |
| | `splash` | bool, starts true | Splash still shown | page (once per load) |
| | `spot` | int, starts 0 | Contestant pass spotlight counter | page |
| Globals used | `state.mode` | string | The screen mode (3.3) | run |
| | `howReturn`, `focusedBeforeModal` | mode, Element | Help return | open/close |
| | `mapReturn`, `mapSelection` | mode, room id | Map return and selection | page |
| | `records.returnMode`, `records.focus` | | Records return | open/close |
| | `dev.returnMode`, `dev.focus`, `dev.tab` | | Dev return and tab | page |
| | `coop.localMenu` | mode or null | A guest's local screen while play continues | session |
| | `perkTimer`, `perkDeadline` | interval id, ms | Perk countdown | perk screen |
| | `state.perk` | 'A'..'H' | Chosen perk | run |
| | `state.gClassChoice` | object | Class choice (gauntlet.md) | room |
| | `geoPractice` | bool | Geometry practice run | run |
| DOM | selected tab per tabbed screen; Halo loadout selects; map picker; co-op form fields | | Persist while the page lives | page |
| `localStorage['bmbp-tv-v1']` | best, muted, crt, fx, volume, musicVolume, announcerVolume, touchAuto, showHud, autoFullscreen, geoGlow | JSON | Settings and legacy best score | device |

Nothing is per enemy. Per room: only whether the pause Room guide shows (`circuit.current` is a themed room) and the class choice. Survives between rooms: the chosen perk, `menuUI.practice`, settings.

## 7. Controls and input

| Input | Where | Action |
|---|---|---|
| Esc | any menu | Back (3.4); in play, pause (8850) |
| P | pause | resume; in play, pause |
| Q | map | close; in play, open map |
| M | any menu (not in form controls, not Dev, not class choice) and play | mute toggle |
| Enter / Space | splash | enter the show |
| Enter (not on a control) | title / pause / end | default action |
| Enter / Space on a control | any | native activation; held repeats ignored |
| Arrows | menus (not in fields, not on map nodes, not on tabs) | spatial focus |
| ←/→/Home/End | on a tab | switch tabs |
| Tab / Shift+Tab | any menu | focus cycles inside the screen |
| A..H | perk screen | choose that perk |
| 1..4 | class choice | choose class (refine handler) |
| F8 / F9 | anywhere (not in fields) | Dev panel / inspect (devmode.md) |
| Z, F, E, Space, T | play only | camera, full screen, leave vehicle, perk, room action |
| Pad D-pad / left stick | menus | spatial focus (0.6 threshold, 210 ms repeat); left/right changes sliders and selects |
| Pad A | menus | click focused control (default action if focus is outside) |
| Pad B | menus | Back |
| Pad Start | menus | default action; in play, pause |
| Pad Select | map | close; in play, open map |
| Pad A / Y / Start | briefing card | dismiss / dismiss / pause |
| Mouse / touch | all | click; click also focuses the control |
| Touch pause button `#touchPause` (top right in play) | play | `togglePause` |

## 8. Sounds and voice lines

- Menus play no UI sounds.
- Music plays only in mode `play`: every `setOverlay` and every frame call `audio.music(state.mode==='play')`, so opening any screen stops it and returning to play resumes it.
- `audio.stopVoice()` on opening settings, a confirm, a theme guide and on `menuHome`; also in `pauseGame`, `openHow`, `openMap`, `openRecords`, `devOpen`, `coopOpen`, `beginPerkSelection`, `gChoiceBegin`. In co-op the host's `stopVoice` is forwarded to guests as an event (4619).
- `audio.init()` (unlocks audio on a user gesture): `beginPerkSelection`, `resumeGame`, `toggleSound`, `fullscreen`, `closeMap` to play, `continueGame`, `devStart` (so every practice start), co-op host/join.
- `toggleSound` (M, Sound button): mutes or unmutes everything; muting also stops the voice.
- Triggered by menu choices: perk lock → voice `intro` with the `PERK X LOCKED` announcement (3.2 s); Continue → `luckNeed` (`continueGame`); results → `win` (won) or `finishDeathVoice()` (lost) in `endRun`.

## 9. Drawing

### 9.1 What the menus draw

Only the show art, once at load, to four PNG data URLs (4.3): `paper` (CSS background), `splashLogo`, `menuLogo`, `stage` (`<img>` with `image-rendering:pixelated`). Everything else is DOM + CSS. Nothing is drawn on the game canvas, and the `fx` setting changes nothing in menus. Under `prefers-reduced-motion`, title button transitions and transforms are off (7949) and main.css turns off all transitions; the map scrolls to details without smooth scrolling.

### 9.2 Layers

Canvas → vignette (z 3) → scanlines (z 4, opacity .2; `body.no-crt` hides) → HUD bits (z 5) → overlays (z 8, `!important`; Dev 30 and class choice 25 also `!important`) → `#coopWait` (z 9). The briefing card is z 20 but not an overlay.

### 9.3 Live stylesheets and the cascade

Order: `<head>` links main.css, responsive-layout.css, expansion.css, circuit.css, coop-lobby.css, geometry.css, dev.css, timed-protection.css; then the runtime `<style>` blocks appended to `<head>` in setup order (rule cards 1649, Dev diagnostics 6915, Gauntlet 5145, Tilt 5410, Robotron 5747, Halo 6262, adaptive rooms 7039, `sharedArcadeUI` 7331 (`body.arcade-ui`), view route 7455, class choice 7674, `menuRefreshStyles`, room editor 9297); then records.css, which is linked from `<body>` and so comes **last** in the cascade. `body.menu-ui`, `body.host-show` and `body.arcade-ui` are always on. Where rules tie in specificity, `SHOW_CSS` beats `MENU_REFRESH_CSS` (same tag, later).

### 9.4 Live versus hidden CSS

| File / block | Live | Hidden or dead |
|---|---|---|
| main.css | `:root` tokens; base body, button, svg; `.life` (compact HUD lives); canvas, `.scanlines`, `.vignette`, `.no-crt`; `.overlay` base; `.primary`, `.secondary`, `.text-button`, `.tool`; `.modal-card`; `.how-grid`, `.small-print`, `.how-goal`, `.settings`; `.result-*`; `.touch-pulse`, `.touch-pause`; `.sr-only` | responsive-layout.css:6 hides `.station-bar`, `.masthead`, `.toolbar`, `.control-strip`, `.footer`, `.broadcast-bar` and `.hud` with `!important` (the live HUD is `.compact-hud`, responsive-layout.css:13-26). So the old HUD, host caption bar, route strip and key strip are invisible (`updateHUD` still writes to them). Dead: `.title-card` classic rules, `.big-heading`, `.title-tag`, `.title-copy`, `.card-bottom`, `.prize-seal` (also hidden at responsive-layout.css:35), `.modal-close` (`#howX` loses the class), `.key` |
| responsive-layout.css | all layout: full-viewport app, safe-area variables, compact HUD, touch buttons, overlay z-index and padding, `.pause-tools`, `.touch-setting`/`.touch-help`/`.desktop-help` visibility, settings rows | title-card, big-heading, card-bottom rules (36-41, 49-51 in part) |
| expansion.css | `.exit-vehicle`, `.run-boosts`, perk overlay base (overridden in part by `.arcade-ui` and menu rules) | – |
| circuit.css | map base (the menu skin overrides sizes and fonts), `.open-map` | – |
| coop-lobby.css | card, inputs, room code, seats, status, `#coopNetwork`, `.coop-wait`, `.coop-team`, `.coop-notice` | `.coop-grid`, `.coop-info`, `.coop-live`, `.coop-or`, `.coop-setup` (those nodes are discarded) |
| geometry.css | `.geometry-room` rules | `.geometry-launch` (the button becomes `.menu-theme`), `.map-node[data-room=geometry]` (not on the route), `.title-card .card-bottom` |
| dev.css, timed-protection.css | live | – |
| records.css | live, last in cascade; overridden where the menu rules are more specific | – |
| `MENU_REFRESH_CSS` | 7707-7722, 7770-7981 except below; inside 7723-7769 the featured-card rules are **live**: `.menu-theme-grid` (7754), `.menu-theme-index`, `.menu-theme-name`, `.menu-theme-kind`, `.menu-theme-open` (7758-7761), plus their ≤900/≤700/≤480 media parts | 7723-7769 otherwise (classic title: `.menu-ui #titleOverlay .title-card` mostly, `#titleOverlay h1`, `.menu-mast`, `.menu-brand-line`, `.menu-tagline`, `.menu-best`, `.menu-section-*`, `.menu-mode*`, `.menu-featured`, `.menu-theme-symbol`, `.menu-utility*`, `.menu-title-foot`, `#titleMap`, and every `#titleOverlay .menu-theme` rule) plus their media-query parts; `.menu-ui .overlay` background colour (its padding and 5 px blur stay live), `.menu-dialog` top border colour (so the confirm's warm accent and each guide's theme accent on the border never show), `.primary/.secondary` colours: all overridden by host-show. One leftover is live and harmful: `.menu-theme-grid .menu-theme:last-child` at ≤480 px (7946), see Verifier additions V.4 |
| `SHOW_CSS` | all | – |
| `sharedArcadeUI` (7331-7361, `body.arcade-ui`) | compact HUD placement, touch perk/exit buttons, co-op team strip, notice, revive panel, map/camera buttons | its `.perk-card`/`.perk-choice` size rules lose to the more specific `#perkOverlay` menu rules (the `strong` hiding duplicates them) |
| class choice block (7674-7688) | `.gclass-grid` base, `#gClassTimer`, `#gClassStatus`, overlay backdrop `#04101add` and z-index 25 | card width, padding and alignment lose to the menu rules (7908-7912); its `h2` rule (29 px, margin `4px 0 10px`, id selector with `!important`) still wins over the dialog heading size |

## 10. Tuning

The menus read no `dv(...)` tuning key and have no Dev Mode schema entry. Hard-coded numbers the rebuild should keep as named constants:

| Constant | Value | Where |
|---|---|---|
| Perk auto-select | 10 s (wall clock), display step 100 ms, 1 decimal | 1036 |
| Class auto-select | 10 s (simulation time) | 7596 (gauntlet.md) |
| Pad direction repeat | 210 ms | 8836 |
| Pad stick threshold | 0.6 (class choice uses 0.65, repeat 220 ms) | 8835, 7636 |
| Spatial focus | min 3 px ahead, perpendicular weight ×3 | 8743 |
| Spotlight pool | top 3 | 8430 |
| Touch hint after perk lock | 6 s | 1034 |
| Perk announcement | 3.2 s | 1034 |
| Title card | 1672 × 941 units, stage 209 × 118 px | 8058, 8025 |

Related Dev key: `gnt.skipClassChoice` (6557; group `gntSources` "Monster generators", tab `gauntlet`; label `Skip class choice in Dev tests`; default false; 0-1 step 1; applies `Next room`), which skips the class-choice screen in Dev tests.

## 11. Interactions

**Calls out to:** `setOverlay`, `clearInputs`, `updateHUD`, `resetRun`, `audio.stopVoice`, `toggleSound`, `fullscreen`, `enterImmersive` (via listeners), `startGame`/`startRoute`, `finishPerkSelection`, `pauseGame`, `resumeGame`, `openHow`/`closeHow`, `openMap`/`closeMap`, `selectMapRoom`, `circuitNext`, `openRecords`/`closeRecords`, `recordRead`, `recordTotals`, `recordAwards`, `recordDuration`, `recordLogin`, `recordCheckpoint`, `recordRender`, `coopDisconnect`, `coopBack`, `devClose`, `devDisable`, `devStart`, `devStartAll`, `devSessionAllowed`, `devSelectTab`, `hPractice`, `gPractice`, `tPractice`, `rPractice`, `beginGeometryPractice`, `roomEditorEndSession`, `roomEditorKeydown`, `arcadeDismissRules`, the original `pollPadMenu`; helpers `money`, `escapeHTML`, `clamp`, `makeSprite`, `pxText`, `textWidth`, `rect`, `ICONS`; data `X_MENU_THEMES`, `X_IDS`, `H_GUNS`, `STARTING_PERKS`, `CIRCUIT_ROUTE`, `CIRCUIT_MODE`, `ROOMS`, `PRIZES`, `DEV_TABS`, `records`, `coop`, `dev`, `circuit`, `roomEditor`, `state`, `p`, `geoPractice`, `perkTimer`, `mapSelection`, `mapReturn`, `canvas`, `xLocal`, `rLocal`, `tLocal`, `gRuntime`, `padPrevious`.

**Called by:** boot (9364); every `setOverlay` (→ `menuSync`); `drawCircuitMap` (→ `menuMapDetails`); `coopLobbyUI` (→ `menuLobbySync`); `devSyncUI` (→ `menuDevSync`); `recordRenderAccount` (→ `menuPassSync`); rooms' `gGuide`, `tGuide`, `rGuide`, `hGuide` (→ `menuThemeGuide`); the editor (`menuConfirm`, `menuNewOverlay`, `menuEl`, `menuButton`, `menuHeader`, `menuSync`); the frame loop (pad poll).

**Nodes it takes over from other areas:** records (`#titleRecords`, `#pauseRecords`, `#endRecords`, the records card), Dev (`#devTitle`, `#devPause`, `#devEnd`, `.dev-shortcuts`), co-op (the lobby card, `#menuCoopRoute` from 7463), rooms (the 4 guide overlays and their try buttons, which are re-parented and re-wired), the class choice card (7689), the pause and toolbar controls.

**Runtime wrappers that change menu behaviour:**

| Line | Wraps | Effect |
|---|---|---|
| 8814 | `devStart` | clears `menuUI.practice` when started from the Dev screen |
| 8815 | `setOverlay` | toggles the 4 menu-made overlays, then `menuSync` |
| 8817 | `pollPadMenu` | the gamepad menu layer (3.7) |
| 8567 (capture listener) | `#restartBtn` click | confirm before restart |
| 8672 (capture listener) | `#againBtn` click | practice/Dev restart instead of a new run |
| 9349 | `setOverlay` (outermost) | editor overlay toggle, **second** `menuSync`, `roomEditorHUD` |
| 9350 | `menuOverlayFor` | adds `roomEditor` |
| 9351 | `menuBack` | Back closes the editor |
| 9354 | `menuRestart` | editor tests restart themselves |
| 9355 (capture listener) | `#againBtn` | editor test restart |
| 4604-4615 (endRun 4605) | `startGame`, `endRun`, `openMap`, `closeMap`, `pauseGame`, `resumeGame`, `openHow`, `closeHow`, `updateHUD` | co-op: guests' local menus (`coop.localMenu`), pause heading/note, map instruction, host "RETURN TEAM TO LOBBY" |
| 7465 | `openMap` | map header paragraph and key |
| 7646 | `devStart` | shows class choice when a Dev start enters the Gauntlet |
| 7672 | `updateHUD` | class choice UI, boss hint each refresh |
| 7325 | `devStart` | full screen after a Dev start |

## 12. Bugs, oddities and improvements

Proven from the code:

1. **Gamepad Select opens the map and closes it on the next frame.** In play, the original poll opens the map on the Select edge, but the menu wrapper then stores `menuUI.pad` without `map` (8830). On the next frame the map is the active overlay, `pressed(8) && !menuUI.pad.map` is true while the button is still held, so `closeMap()` runs. Start was fixed for exactly this reason (comment at 8828-8829); Select was not. Fix: latch every button in every branch.
2. **Gamepad Start can mean Back.** `menuDefaultAction` falls back to `menuBack` when no visible, enabled `.primary` exists. On the perk screen that is `menuHome` (quits to the title). In a connected lobby the host's START is disabled until everyone is ready and READY is hidden for the host, so a host pressing Start leaves the room and closes it for everyone (`coopBack` → `coopDisconnect`). On featured maps, map, records and a guide opened from pause, Start simply goes back.
3. **Gamepad Start on a confirmation accepts it.** The accept button is the only `.primary`, so Start runs "Leave run" / "Restart run" even though focus starts on Cancel. A destructive dialog's default should be Cancel.
4. **Contestant pass spotlight rotation is broken** (`menuSync` runs twice per `setOverlay`, 8815 and 9349; details in records.md section 12, item 2). The boot show adds 1 (the 9349 wrapper is not installed yet), every later title visit adds 2, so the counter is always odd. With exactly 2 candidates (typical for a new player) it is stuck on index 1, the lighter line; with 3 it still cycles, but by two steps (1, 0, 2, …), so the heaviest line is not shown first. The double call also runs `menuPassSync` and the pause fill twice.
5. **Geometry practice results: "PLAY THE FULL SHOW" restarts the practice.** `endRun` relabels `#againBtn`, but the capture listener at 8672 sees `menuUI.practice==='geometry'` and calls `menuRestart()` → `beginGeometryPractice()`.
6. **Dead perk-screen branch.** `menuSync` shows `WARS OF GEOMETRY / PRACTICE` when `geoPractice`, and `finishPerkSelection` has a geometry branch, but `startGame` always clears `geoPractice` before the perk screen and geometry practice skips it.
7. **Help omits perk H (Tactical Roll).** The SPACE / PERK list covers A-C and PASSIVE PERKS covers D-G; H (which uses Space / left trigger) appears nowhere in help. The Settings key table also lacks the pad perk (LT), pause, map, leave-vehicle and room-action bindings.
8. **Help's goal box describes modes that no longer exist** ("Pathing Mode … Linear Mode …"); the game has one route.
9. **Pause drops useful text**: the camera ALL/NEAR explanation (7464), the arcade note (7376), and the keyboard hint `ESC / P TO RESUME · M TO MUTE` are removed with the old pause card and appear nowhere else.
10. **"1 LIVES"**: `#menuRunMeta` always appends ` LIVES`.
11. **Results screen focuses nothing.** `endRun` does not move focus; the canvas becomes inert, so focus falls to `<body>`. Keyboard and screen-reader users must Tab first (Enter still works through the default action).
12. **Co-op exits without confirmation**: Escape/B in a connected lobby calls `coopBack` (leaves the room; a host closes it for everyone), and Escape/B on the results screen calls `menuHome` → `coopDisconnect` (a host ends the session for all). The pause path asks first; these do not.
13. **`BROADCAST INTERRUPTED` sticks.** After a frame error, `pauseGame` never resets `#pauseHeading` (only `coopDisconnect` does), so every later solo pause shows it.
14. **Confirm eyebrow is always `CURRENT RUN`**, even for the editor's `DELETE SAVED ROOM?`.
15. **`menuOverlayFor` lacks the five X guide modes** (and `devStep`, `netwait`). Not reachable today (no snapshot is taken from those modes), but a restore there would show no screen.
16. **Class-choice timer label** always says "Warrior" although the default is the player's previous hero (`gChoiceDefault`).
17. **Perk countdown uses wall-clock time** (`performance.now` + `setInterval`), so it runs out while the tab is hidden; the class countdown uses simulation time and pauses when hidden.
18. **Gamepad slider steps are 1%** every 210 ms: 21 s from 0 to 100.
19. **The title demo runs and renders every frame behind the opaque title screen**, and `updateHUD` keeps writing to the hidden legacy HUD, caption bar and route strip about 12 times a second.
20. **Theme accent colours are lost on dialog borders** (host-show forces the gold top border), so only rule numbers and the intro icon carry each room's colour. The confirm's warm accent is also lost.
21. **About a third of `MENU_REFRESH_CSS` is dead** (9.4), plus dead rules in main.css, responsive-layout.css, coop-lobby.css and geometry.css.
22. **Fragile rebuilds**: `menuBuildRecords` sets the leaderboard label through `previousSibling` (a text node), `menuBuildHelp` finds paragraphs by position and by the words "One hit", and the builders depend on setup order (settings before pause; rooms' guide overlays and try buttons existing first).
23. **Room guide from the pause menu covers the current room only**; guides for other rooms are reachable through How to play → Room guides.
24. **Developer tools are a visible link on the title** for every player (a design choice; worth a decision).
25. **The Halo starting weapons reset on every page load** and are not saved.

Improvements for the rebuild (keeping every feature and the game-show look):

- One screen registry and one overlay manager (the rewrite map's `ui/overlay` + `ui/nav`): each screen declares its id, mode, heading, Back action, default action, first focus and whether it is destructive. Back, default action and focus return then come from data, which removes bugs 2, 3, 11, 12 and 15 by construction. One guide screen renders all ten themed-room guides from room data.
- Input router with edge detection per button for every mode, so no branch can forget a latch (bug 1). Pad Start = the declared default; for destructive confirms, the default is Cancel.
- Build screens from templates with stable ids instead of moving nodes out of other areas' markup (bug 22). Styles live next to each screen, with the show skin as the single theme: drop the dead classic-title rules.
- Generate help and the key table from the binding data and the perk data, so all eight perks and every binding (including pad LT, Start, Select, B, Y) appear and stay correct (bugs 7, 8, 9). Put back a short keyboard hint and the camera explanation.
- Perk and class timers both count simulation time and pause with the tab.
- Contestant pass: fix the rotation (one sync per screen change), show the heaviest line first, and keep a spotlight next to the sign-in offer (records.md).
- Results: focus the primary action; say "1 LIFE"; keep the geometry "play the full show" label only if that is what the button does (or make it start the full show).
- Confirm before leaving a connected co-op lobby or ending a co-op session from the results screen.
- Pause the world simulation and skip world rendering while an opaque screen covers it (title, and optionally other full screens), or run the planned seeded title demo only where it is visible.
- Keep each guide's accent colour on its dialog border (a tasteful per-room touch that fits the show).
- Gamepad sliders: 5% steps with hold acceleration.
- Remember the Halo practice loadout and the last settings tab on the device (per-viewer convenience).

## Verifier additions

Checked against `legacy/js/game.js` 7706-8846 and the cited call sites, `legacy/index.html` and `legacy/css/*.css`. Spot-checked and confirmed: every dialog width, the `--show-unit` constants (100/1672 vw, 100/941 dvh), all title-layout unit boxes, the show-button base, the dialog skin colours, both token tables, every stage/logo coordinate and colour in 4.3 (host 37×34, placed at x 121 = 158 − 37), the Park–Miller seed, the halftone offsets, the 210 ms / 0.6 pad constants, the 0.65 / 220 ms class-choice pad constants, the 3 px / ×3 focus scoring, the perk timer (10 000 ms, 100 ms interval), the settings defaults and save keys, the `endRun` text table, the Dev preset grouping and order, the key-handler order, the `menuOverlayFor` map and the wrapper line numbers. Corrections made in place: 3.3 row 17 (map openers), 3.5 step 12 (line 8963 and what still reaches the play handler), 3.17 (records nav placement), 3.18 (`#coopRule` placement), 4.3 `title()` rows, 4.5 utility font sizes (editor CSS wins), 5.9 (co-op instruction), 9.4 (live featured rules inside 7723-7769), 11 (co-op wrapper lines), 12 bug 4 (rotation detail). Additions below.

### V.1 Key-handler order (who really owns keys in a menu)

`menuKeydown` is registered while the script is evaluated (8802). Every other window keydown listener is registered later, inside setup functions called at 8847 (`arcadeSetupPresentation` 1672, `xSetup` 2245, `gSetup` 5157, `tSetup` 5425, `rSetup` 5763, `hSetup` 6291, `devSetup` 6962, `viewRouteSetup` 7462, `refineSetup` 7692) or 9363 (`recordSetup` 4533), or at 8850 (the play handler, bubble phase). So `menuKeydown` is always the first capture listener. Consequences:

- The rooms' own guide handlers (Escape and Tab traps for `gntGuide`, `tiltGuide`, `robGuide`, `haloGuide`) and the records handler (Escape → `closeRecords`) never run while their overlay is active: `menuKeydown` handles Escape through `menuBack` and swallows everything else. They are dead code; do not port them.
- The class-choice handler's Tab trap (7692) is dead too (step 4 of 3.5 stops propagation first). Its Digit1-4 choice and its "swallow everything but Enter/Space" rule still run, because `menuKeydown` returns without stopping for mode `classChoice`. So M does not mute on the class screen.
- Dev (6962) receives F8/F9 everywhere and all keys in `dev`/`devStep`, because `menuKeydown` returns early for those.

### V.2 Arrow keys cannot leave a form control (new oddity, bug 26)

Step 11 of 3.5 returns (with `stopImmediatePropagation`) for any focus inside `input, select, textarea, [contenteditable]`, before the arrow step. Checkboxes, sliders, selects and text fields therefore keep only their native arrow behaviour, and a checkbox has none: in Settings → Display, Down from the tab strip lands on the first checkbox and further arrows do nothing. Keyboard users must Tab off these controls. The gamepad is unaffected (it calls `menuFocusStep` directly; vertical moves focus, horizontal changes a slider or select). A rebuild should let Up/Down move focus from checkboxes, and from sliders and selects when the list is closed.

### V.3 Results note when out of credits (new bug 27)

`endRun` sets the lost-run note to `Continue from this room, or start a new run.` whenever there is no new best, even with 0 credits, when `#continueBtn` is hidden and the rank reads `0 FREE CREDITS LEFT`. The note offers an action that does not exist. Fix: use a separate line for 0 credits (for example "No credits left. Start a new run.").

### V.4 Featured maps at ≤480 px wide (new bug 28, from the CSS; not seen in a browser)

A classic-title leftover in `MENU_REFRESH_CSS` (≤480 px block, 7946) is unscoped: `.menu-theme-grid .menu-theme:last-child{grid-column:1/-1;display:grid!important;grid-template-columns:30px 1fr auto;align-items:center;min-height:69px!important}` and `… :last-child .menu-theme-index{display:none}`. It matches the 10th featured card (Wars of Geometry). Its `display:grid!important` beats the host-show `display:flex`, and with the index hidden the name/kind block auto-places into the 30 px column and `VIEW GUIDE →` into the 1fr column, so the name is squeezed into a 30 px strip. Because the card spans both columns, it also moves to its own row, leaving the cell next to card 9 empty. The rebuild should give all ten cards the same layout (2 columns on phones, no special last card).

### V.5 Co-op host "Restart run" (new oddity, bug 29)

For a co-op host, pause → Restart run shows `RESTART THIS RUN?` / `Start again from the beginning? This resets the current run and sponsor boosts. Player records will not be deleted.` / `Restart run`, but `menuRestart` → `startGame` → the co-op wrapper (4604) runs `coopReturnLobby()`: the whole team goes back to the lobby. The copy should say so (for example `RETURN TEAM TO LOBBY?`). Guests never see the button (hidden in the co-op pause wrapper).

### V.6 Practice lives depend on history (new oddity, bug 30)

Halo, Tilt, Robotron and Gauntlet practice save a Dev value set with 5 starting lives (see 3.4, Practice side effects). The five X-room practices do not reset Dev values, so they start with 3 lives on a fresh device and with 5 lives after any of those four practices, or with whatever the player last set in Dev Mode (including god mode or a test perk). Practice should build its own fixed settings and must not write the player's Dev tuning.

### V.7 Base-CSS `!important` rules that still shape the menus

responsive-layout.css loads before every runtime style but uses `!important`, so some of its rules beat the non-important menu rules:

- `.modal-card p{font-size:11px!important}` (43): every plain `p` in a `.modal-card` dialog without a more specific `!important` size renders at 11 px. In practice that is the two Settings notes (`.menu-settings-note`, whose own 13 px rule is not important) and the featured-maps note (`.show-featured-note`). Header, footer, confirm, theme, help small-print, run-boost and class-status paragraphs have stronger `!important` rules (13-14 px).
- `.primary{min-height:48px!important;padding:13px 16px!important}` (40): every primary button (DONE, START PRACTICE →, RESUME GAME →, CREATE ROOM →, Accept) is at least 48 px tall with that padding, above the 44 px minimum in 4.6.
- `.secondary{min-height:44px}` and `.settings label{flex:1}` (45) still apply; `.modal-card{padding:24px 28px!important;width:460px}` (42) loses to `.menu-ui .overlay .menu-dialog{padding:0!important;width:…}`.
- `.menu-ui .overlay [hidden]{display:none!important}` (7713) forces every `[hidden]` node inside any overlay to stay invisible, whatever display its own rules give it. Separately, `#coopLeaveGame` stays invisible even though the co-op pause wrapper sets `hidden=false`, because `menuBuildPause` gave it an inline `display:none` (8566).

### V.8 Small facts the rebuild needs

- `menuSync` reads visibility from the `hidden` **class** on `.overlay` elements, not the `hidden` attribute; `inert` and `aria-hidden` mirror it.
- `beginPerkSelection` calls `updatePerkCountdown()` once at once (so the timer text is right on the first frame) and `updateHUD(true)`. `finishPerkSelection` normalises the code with `cleanStartingPerk`, blurs `#startBtn`, and calls `updateHUD(true)` before `enterImmersive()`.
- Settings readouts start from the saved values (line 33 writes the slider values before the menus are built); `aria-valuetext` is only set after the first `input` event.
- `rect()` (269) rounds x, y, w and h, so the fractional confetti positions in 4.3 land on whole pixels. The podium bulbs sit at y 69, alternating cream/amber by `(x/5|0)%2`.
- In `menuFocusStep`, when focus is outside the list it focuses the first focusable without scrolling it into view.
- `menuBack`'s `dev` branch is unreachable: keys and pad in `dev` bypass the menu layer (V.1, 3.7).
- Gamepad map access: bug 1 means pad Select can never open the map from play (it opens and closes one frame later), and on the title and pause screens Select does nothing. Help's MAP row still advertises `Q · Gamepad Select · Pause menu`. The rebuild must latch Select like Start.
- The co-op lobby's perk select (index.html 64) lists A-G only; H (Tactical Roll) cannot be chosen online (owned by coop.md; the rebuild should drive that list from the perk data).
