# Drawing

Everything on the game canvas. There are no image files: sprites are text grids (`sprites.js`), lettering is the
built-in pixel font (`font.js`), the title screen art is drawn in code (`title-art.js`).

| File | Contents |
| --- | --- |
| `scene.js` | `render()`: one frame, back to front |
| `camera.js` | the view (arena, follow, tilted), world/screen conversion, camera settings and layout |
| `floor.js` | arena floors, the floor beyond the walls, the circuit backdrop |
| `units.js` | players, enemies, vehicles, guns, doors, the House boss |
| `effects.js` | pickups, gifts, shots, particles, warnings, damage numbers, perk effects |
| `hud.js` `room-hud.js` | the HTML HUD (score, lives, weapon, boss bar) and the themed rooms' HUD parts |
| `stage.js` | the contestant entrance on the show stage |
| `canvas.js` `font.js` `sprites.js` `title-art.js` | canvas setup, pixel font, sprites and palettes, the title screen art |

## Rules

- Read the world, never change it: drawing may run 0, 1 or several times per simulation step.
- Visual randomness uses `fxRandom`/`fxRnd`, never the gameplay stream (it would change replays).
- Room-specific drawing belongs in the room's `render.js`, reached through plugin hooks (`drawWorld`, `drawSurround`,
  `hud`...).
