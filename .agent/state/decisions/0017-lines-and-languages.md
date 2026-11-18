# 0017 Every word is a line: the game is ready for translation

**Decision.** From 2026-11-18 (plan Phase 3) the game follows AI Hub Languages v1. Every word players read is a line
with an id (`area.part.name`, lowercase), kept in its area's `*.lines.data.ts` table (plain values: `lines`, and
`notes` and `max` where a line needs them) and listed in `src/lines.ts`, a registry like `room-sims.ts` (merged with
the union strategy; `tools/boundaries.mjs` lets it, and only it, import line tables directly, so the build can import
it in Node). Code shows a line with `t(id, values)` from `lang/`; a counted thing has plural forms picked by `{count}`;
numbers, money (`formatMoney`: always dollars) and durations are formatted for the language; `{key:action}` asks the
game's control labels; whole sentences have named blanks, never glued pieces. Shared things have shared ids:
`prize.<key>.name`, `room.<id>.name`, `perk.<id>.name`, `card.<id>.name`, `weapon.<id>.name` (ids lowercased).
Dev Mode, tuning labels and diagnostics are developer text and stay out of the list.

The simulation makes no text: banners, captions, notices, door labels, floating labels and the host's captions are
`LineRef`s (`{id, values}`, values may nest lines) in events and the World, and the screens, renderer and net checks
turn them into words with `lineText()`. Joiners check every LineRef a host sends (id pattern, value names, depth and
length limits). Themed rooms keep LineRefs in their state, so sessions record gameplay version 4. Room lines still
in the room code's old sentences wait in `src/rooms/rooms-pending.lines.data.ts` until each room's own table takes
them.

The build writes the block into the page's head (`tools/one-file.mjs`); the app chooses the language once at boot
(`startLanguage`: `?lang=`, the saved choice under `lang:` + the page's path, the browser's languages, English) and a
choice from the Language menu reloads the page. That makes the shown language one explicit, page-wide value installed
by a single call before anything draws (`installLanguage`), the only module state of its kind; unit tests install
English (`tools/test-setup.ts`). A missing or broken translation always shows the original line.

**Instead of** translating text objects in place by their paths (ids would be invented by code no one can grep, and
moving a key would silently drop a translation), or passing a language object through every draw call (thousands of
call sites, for a value that never changes while the page runs).

**Check.** `src/lang/lang.test.ts` (blanks, plurals, numbers, the fallback, isolates, test languages, matching,
wrapping), the gate's `lines` stage (`tools/lines-check.mjs`: the block builds, every `t()` id exists, every line is
used, and the literals still outside lines never rise above their ceiling), the catalogue checker (the block reads).
