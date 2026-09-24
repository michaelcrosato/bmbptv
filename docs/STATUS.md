# Where things stand

*Plain-language status for the owner. Updated at the end of each big piece of work.*

## The rebuilt game is live (2026-09-24)

This project now is the live game's project, `github.com/michaelcrosato/bmbptv`: every saved change goes to GitHub,
and Vercel publishes it at https://bmbptv.vercel.app a minute or two later. The history of the version that was live
before is kept alongside this one. Online records (Google sign-in, the leaderboards) are switched on there and use
the same database as before, so everyone's records carry over; players signed in on the old version sign in once more.

## The rebuild is done (2026-09-24)

The whole game has been rebuilt from scratch in the new setup, and it replaces the old version. Everything from the
old game is still here: the nine-level route and The House, every secret room, all ten themed rooms, online co-op for
up to four players, player records and awards, Dev Mode and the room editor. The old game is kept in the project
history if we ever need to look at it.

### What's better for players
- **Known bugs are fixed**, among them: The Backlot secret room can now be earned; bullets no longer linger after a
  boss dies; the gamepad's Select button opens the map properly; Tilt's enemy shots make a sound; in co-op, a host
  muting their sound no longer silences the guests, a guest's vehicle no longer stays tinted red, and players no
  longer land on top of each other after a continue.
- **Fairer and clearer:** finding a secret room now shows on screen ("SECRET FOUND … WEST PURPLE DOOR"); the House
  gives a moment of warning before its fastest attacks; shots can't slip through small enemies; the fans' gift only
  mentions the secret lounge when it's open; the game-over screen reads right when the credits run out.
- **Themed rooms polished:** for example Paint the Town's boss armour now works as intended, High Noon's items land on
  the train roofs, and room titles and exit signs are no longer hidden behind doors.
- **Accessibility:** screen-reader announcements, an optional on-screen captions setting for the host's lines,
  keyboard and gamepad navigation in every menu.
- **Practising a themed room** no longer changes your Dev Mode settings.

### What's better for building the game
- The old game was one enormous file where any change could break anything. The new one is about 600 small files in
  folders with clear rules between them, checked automatically before every save (types, rules, about 900 unit
  tests, 80 browser tests, size limits).
- The game plays out exactly the same way from the same start and inputs, on every browser. That makes bugs
  reproducible: Dev Mode can save a "session" and it replays step by step (`npm run replay`).

### Worth a playtest
- Overall feel and difficulty, especially the Motor Pool and the Rotor Dome, which hit hard (as before).
- Paint the Town's boss fight (its armour rules changed) and the House's phase-3 warnings.
- Vehicles: a boarded jeep, tank or helicopter now takes three hits before it breaks (it broke on the first hit
  before). One Dev Mode setting ("Vehicle armor hits") changes it.
- Online co-op over the internet (tested between two browser tabs and in simulation, not yet between two real
  computers).
- On the live game: signing in with Google, the Account tab, and both leaderboards.

### Not done yet
- A "Press Start" splash screen before the title (left out to keep the title quick).
