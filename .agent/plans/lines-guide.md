# Moving an area's words into lines (plan Phase 3, decision 0017)

The spec is `tools/hub/languages.md` (AI Hub Languages v1, *Building*). The engine is `src/lang/` (`lang-api.ts`), the
registry `src/lines.ts`. The worked example is Player records: `src/records/records.lines.data.ts` and the code that
uses it (`records-screen.ts`, `pass.ts`, `records-format.ts`, `ui/screens/records/`).

## The steps for an area

1. Make the area's table: `src/<folder>/<name>.lines.data.ts` exporting `<NAME>_LINES = {lines, notes?, max?} as
   const` (plain values only). Add it to `src/lines.ts` (one import, one entry; the file merges by union).
2. Each player-facing string becomes one line under an id `area.part.name`: lowercase letters, digits and
   underscores between dots. Ids say where the line is used and are kept once published. Delete the old text
   constants as their users move.
3. Code shows a line with `t('id', values)` from `lang/lang-api.ts` (folders that may: ui, render, records, editor,
   dev, app, rooms' `*-view.ts` files; the simulation never makes text, see below). Compute text when it is shown,
   never at module load (the language is installed at boot, after modules load).
4. `npm run gate` passes, including the `lines` stage: every `t('…')` id exists, every line is used (by a literal id,
   or a `t(\`prefix.${…}\`)` call whose prefix covers it), and the count of literals still outside lines is at or
   below `LITERAL_CEILING` in `tools/lines-check.mjs`. Lower the ceiling to your new count when you land.
5. Check the area at `?lang=en-XA` (`npm run dev`, port 27182, or the built `bmbptv.html`): any plain English is a
   line you missed; any `]` missing is a box that cuts text off. Then `zh-XC` (no `?` or boxes, wrapping) and
   `ar-XB` (right to left).

## What a line is

- **Whole sentences with named blanks**, never glued pieces: `'Secret found: {room}. Use the purple door.'`, not
  `SECRET.found + name + SECRET.door`. A `{before, after}` pair becomes one line with a blank.
- **Counted things get plural forms** picked by the blank named `{count}`: `{one: '{count} kill', other: '{count}
  kills'}` (add `zero` for exactly none when it reads better). Replace `n === 1 ? '' : 'S'` and local `plural()`
  helpers with plural lines. Two counted things in one sentence make two lines. A line that only shows a number
  ("Wave {wave}", "HP {hp}/{max}") is a plain line.
- **Numbers**: pass numbers, not formatted strings, so `t()` groups them the language's way. Money:
  `formatMoney(n)` (always `$`); times: a line per unit pattern (see `records.duration.*`). Years, codes and room
  numbers that are not amounts: pass as text.
- **Ordinals**: "Place {place}", or one line per position.
- **Controls are tags**: `{key:move}`, `{key:aim}`, `{key:fire}`, `{key:perk}`, `{key:room}`, `{key:exit}`,
  `{key:gun}`, `{key:pause}`, `{key:map}`, `{key:camera}`, `{key:confirm}`, `{key:back}`, `{key:mute}`,
  `{key:fullscreen}`, and Ringfall's own `{key:reload}`, `{key:swap}`, `{key:grenade_type}`, `{key:melee}`,
  `{key:take}` (`src/input/controls.lines.data.ts` names each per device). Never write "Press T" or "W A S D"
  into a sentence. A sentence whose wording changes with the device gets a line per device: `help.map.keyboard`,
  `help.map.pad`, `help.map.touch` (`t(\`help.map.${device}\`)`).
- **Capitals**: write a label in natural case and make the capitals where the game shows them: `upper(t('id'))`
  from lang (Turkish i is İ; the pixel font capitalises by itself) or CSS `text-transform` (the page's `lang` is
  set). Keep a line in capitals only when it mixes capitals with something that must not change: a typed name
  (`'PLAY AS {name}'`) or a unit (`'INVULNERABLE / {seconds}s'`). Never call `toUpperCase()` on text. The UI, the
  editor and the renderer follow this; older tables (records, the simulation's) are still written in capitals.
- **Boxes**: a label that must fit a fixed button gets a `max`; on the title, `fitLabels()` (`ui/kit/fit-labels.ts`)
  shrinks any label that still does not fit, so a longer language never spills out of its button.
- **Tight labels** (buttons, HUD, pixel-font labels) get `max`: their width in letters (CJK counts two). Lines that
  need context get a note: who speaks, to whom, where it shows.
- **Not lines**: Dev Mode, tuning labels and diagnostics (developer text); key codes, CSS classes, ids; decorative
  signs painted into the arena may stay as art. Mark a literal that the check counts but is not for players with
  `// lines-ok <why>` on its line.

## Shared ids (one owner each)

| Thing | Id | Owner |
|---|---|---|
| A prize's name | `prize.<key>.name` | `src/content/prizes.lines.data.ts` |
| A room's name, short name | `room.<id>.name`, `room.<id>.short` | the room's own table (route rooms and their secrets: `src/content/`; themed rooms: `src/rooms/<room>/`) |
| A perk's name and text | `perk.<id>.name`, `perk.<id>.text` | `src/sim/perks/` |
| A Challenge Card | `card.<id>.name`, `card.<id>.text` | `src/sim/contestant/` |
| An upgrade or stat | `upgrade.<id>.name`, `stat.<id>.name` | `src/sim/contestant/` |
| A weapon's name, short name | `weapon.<id>.name`, `weapon.<id>.short` | `src/sim/weapons/` |
| A vehicle, an enemy | `vehicle.<id>.name`, `enemy.<id>.name` | `src/sim/vehicles/`, `src/sim/enemies/` |

Ids lowercase the thing's own id (`hotTub` → `prize.hottub.name`; `deepPockets` → `perk.deeppockets.name`).

## The simulation makes no text

The simulation (core, content, tuning, sim, rooms' non-view files) is exact and runs the same on every copy, so it
never makes sentences. Where it now builds a banner, caption, notice, door label or other text into the World or an
event, it carries a `LineRef` instead: `{id: 'circuit.secret_found', values: {room: {id: 'room.fanclub.name'}}}`
(the type is in `core`; values are numbers, strings that are not words, or nested `LineRef`s). Views turn it into
text with `lineText(ref)` from lang. Co-op guests then get ids, not English. If what sessions record or compare
changes, bump the gameplay version and keep old sessions loading.

## Drawing text in other writing systems

Text drawn on the canvas goes through the pixel font only for characters it has; `render/sprites` hands the rest to
the device's font (plan 3.4). Text boxes on the canvas wrap with `wrapText()`; right-to-left is `textDirection()`.
