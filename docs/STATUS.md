# Where things stand

*Plain-language status for the owner. Updated at the end of each big piece of work.*

## The rebuild (started 2026-09-23)

The game is being rebuilt from scratch in a new, modern setup designed so that AI agents can keep working on it
safely: the old game was one enormous file where any change could break anything; the new one is split into small
parts with clear rules between them, checked automatically before every save.

It is not a straight copy. Every feature stays, known bugs are fixed, and parts are improved along the way.

### Done so far
- The new foundation: the tools, the automatic checks, and the core of the game engine (movement, shooting,
  enemies, rooms, the show's timing). A first version already runs in the browser.
- A detailed written reference of every part of the old game, used as a checklist so nothing is lost.

### In progress
- Every part of the game is being rebuilt in parallel: the player and weapons, enemies, the route of rooms, the
  host and announcer, The House, all ten themed rooms, the screens and menus, records, online co-op, Dev Mode and
  the room editor.

### Next
- Put the parts together, play through everything, fix what's found, and hand the result over for a playtest.
