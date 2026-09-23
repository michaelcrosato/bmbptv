# Menus and screens

The HTML around the canvas. `index.html` writes out every menu and overlay; screens that are cloned or filled from
data are `<template>`s (`menuTemplate(id)` clones one). Styles are in `styles.css` and `css/`, in cascade layers
`base` < `rooms` < `menus` < `overrides`.

| File | Contents |
| --- | --- |
| `state.js` | `pres`: presentation state (frame clock, focus, return targets, caches); the simulation never reads it |
| `overlays.js` | `setOverlay(id)`: the one way a screen is shown; `screenReaderSay(text)` for the aria-live line |
| `menu.js` `menu-screens.js` `menu-nav.js` | the menu system: themes and templates, each screen's wiring, focus and keyboard/controller navigation |
| `pause.js` `map.js` `settings.js` `perk-choice.js` `rules-card.js` `end-screen.js` | those screens |
| `viewport.js` | page size, fullscreen, orientation, the arena layout classes, the arena-view button |
| `setup.js` | boot steps that wire buttons and listeners |

Career records have their own folder (`src/records/`: `records.js` data and sync, `screen.js` the records screen).

## Rules

- Show a screen with `setOverlay()`; never toggle an overlay's `hidden` yourself.
- Element ids are written in `index.html` where possible. `tests/unit/dom-ids.test.js` counts ids that exist only in
  scripts or are built from data; those numbers may only go down.
- CSS: every rule sits in a layer (a unit test checks) and `!important` is not used (ratchet at 0). Prove a visual
  change touched only what you meant: `npm run check:styles` (DOM, computed styles and screenshots of 368 screens
  against a commit) and `npm run check:cascade` (which rule wins, at every breakpoint and hover/focus state).
- Game modes change only through `setMode()`, and every mode must be listed in `MODES` (`src/sim/state.js`).
