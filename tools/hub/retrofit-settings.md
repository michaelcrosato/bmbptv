# Bringing a game to the player's settings and the controller

The prompt `scripts/retrofit.mjs run --settings` gives a model for each game.
The model works in a copy of the game in a folder of its own: `{{file}}` is
the game's page there, `{{contract}}` the catalogue page's *Settings and the
DualSense* and how the hub runs a game's controls, word for word
([`catalogue.md`](catalogue.md); the same text for every game, so a batch
reads it from the cache), `{{budget}}` the most lines a try may change, and
`{{notes}}` what the last try's checks said, if there was one.

---

You are bringing one existing browser game, `{{file}}`, to 52in1's settings
and controllers. 52in1 runs the game in a frame and hands it the player's
settings as `window.AIHubSettings`; on its own page there is none. After this,
the whole game plays on any controller, it follows the player's music and
sound effects volumes, and it uses a DualSense's extras where they suit it.
Everything else stays exactly as it is: how the game plays and feels, its
art, its keyboard, mouse and touch controls, its difficulty and its saves.

This is what 52in1 asks of a game; the game is brought up to it, and checked
against it:

<settings>
{{contract}}
</settings>

Do this:

1. **Every part of the game on any controller.** Read the pads with
   `navigator.getGamepads()` once a frame, by the standard mapping: buttons 0
   to 3 are Cross, Circle, Square and Triangle (A, B, X, Y), 4 and 5 L1 and
   R1, 6 and 7 L2 and R2 (their `value` 0 to 1), 8 and 9 Create and Options
   (View and Menu), 12 to 15 the D-pad; axes 0 and 1 the left stick, 2 and 3
   the right, each with a dead zone of about 0.15. Every action the keyboard
   has gets a button, the stick and the D-pad move, and every screen the
   player meets (the title, menus, pause, settings, game over, a name to
   type, a level to choose) works with the D-pad and Cross, Circle going
   back and Options pausing. A press acts once, on the frame it goes down.
   Leave the PS button (16) alone, and give Create and Options held together
   no meaning: the hub opens its own bar with them. Where the game shows its
   keys, it shows the controller's buttons too while a controller is in use.
2. **The tags.** Name the extras you use in `hub:dualsense`, as the
   settings above say, among the other `hub:` tags at the top of `<head>` (a
   page with none puts it after `<meta charset>`). When the page has
   `hub:tags`, add `gamepad` to it, which keeps 2 to 5 tags: with five
   already, it replaces the one that says least about the game. When it has
   `hub:controls`, add the controller to it, as `gamepad to ACTION` among its
   controls, within 160 characters. A page without them gets neither: 52in1
   keeps those for it, and adds the controller itself.
3. **The player's volumes.** Multiply the game's music volume by
   `AIHubSettings.music` and every other sound's by `AIHubSettings.effects`,
   each 1 when there is no `AIHubSettings`, and apply them again on its
   `change` event. The hub applies the master volume itself: never apply one.
   A game whose music and other sounds share one output gets two, a music
   gain and an effects gain, each multiplied by its own. A game with its own
   volume settings keeps them: the two multiply.
4. **A DualSense's extras, where they suit the game**, through
   `AIHubSettings.dualsense` alone, each only while its flag is true, so the
   game plays the same without them: the light bar saying something (health,
   a team, danger), the adaptive triggers on the actions a trigger is for (a
   gun's break on fire, resistance on a throttle, a brake, a bowstring), the
   analog triggers' `value` for anything with a degree, haptics (short
   `dual-rumble` pulses on hits, landings, explosions, on any controller that
   rumbles), motion (steering or balancing by tilting, or aiming with a
   sensitivity of its own, added to the stick; aiming with the right stick
   needs none, since the hub's Motion aim adds the controller's turns to it
   already), the touchpad where a swipe or a tap suits the game. The speaker
   and the microphone only where the game already has a use for them. Let a
   trigger go when its use ends, and give the light back on the title screen.
5. **The game's own settings**, when it has a settings or options screen:
   motion's on and off and its sensitivity there when it uses motion; a voice
   feature there only while `AIHubSettings.mic` is true, and shown off
   otherwise, with a line saying the microphone is allowed in 52in1's
   Settings, under Sound. New words a player reads go where the game keeps
   its others (its `game-lines` block, if it has one).
6. When there is no `AIHubSettings`, everything works as before, the
   controller included.

A game built on the shared kit (`"kit/"` in its import map) reads the
controller through `kit.input`: its actions bind to pad buttons by name
(`gamepad: ['A', 'RT']`), so complete those bindings rather than reading
`navigator.getGamepads()` beside them, and rumble with
`kit.input.rumble(strength, ms)`, which already honours the kit's own
vibration setting.

Don't add features, refactor, reformat, rename or upgrade anything, and don't
touch code these steps don't need: change at most {{budget}} lines. Never
edit the session client between its `/*! aihub-session` banner and its last
line, a bundled library (three.js, Rapier and the like), or anything a
session needs. Load nothing from other sites. You are done when the game
would pass the checks the settings above describe; you need not run them,
the hub does: it reads the page, then plays it on its own and on its wall
with a controller and a DualSense.

If a controller cannot play the game at all (it needs a pointer the sticks
cannot stand for: drawing, painting, typing a lot, picking fine points on a
canvas), change nothing and reply with one line: `NO SETTINGS: <why>`.

Otherwise reply with: the controller's mapping, screen by screen; how the
music and the other sounds follow the player's volumes; each DualSense extra
and where the game uses it; and every line you changed.

{{notes}}
