# Where things stand

*Plain-language status for the owner. Updated at the end of each big piece of work.*

## Contestants, health points and Challenge Cards (2026-09-24)

Everything in the design brief (`docs/game_prompt_instructions.md`) is in the game, plus the extra rules you asked for.

### What changed for players
- **Health instead of lives.** A hit costs 1 HP and gives 3 seconds of protection. At 0 HP you go down where you
  stand; a teammate who stands over you for 5 seconds revives you (both get 3 seconds of protection). Downed players
  also come back at the next room's door, and everyone gets +1 HP at each $250,000. Solo, going down ends the show
  (free credits still bring you back).
- **Contestants.** Start Show asks who plays: three save slots (create, pick or delete) or the Veteran (for testing:
  every upgrade, perk and card, and four guns). Each show's winnings become that contestant's Prize Money, spent in
  the hub on the five paired stats (each side to level 3, then a slider, then the 4th/5th/6th upgrades that widen
  it), perk slots and points, card slots, a discount, perks and Challenge Cards. A win opens a Prize Box (two for
  an S-rank show). In co-op each player brings their own contestant.
- **21 Challenge Cards**, each doing what the brief says, for the whole team.
- **RRRR:** while sponsor gifts are on offer, a RE-ROLL pad at the bottom right gives you three new gifts.
- **Guns:** the blaster is now the HANDGUN; the Veteran also has a shotgun, SMG and rifle (E, gamepad B or the GUN
  button switches). Vehicles last 20 seconds. A Pull Range penalty pushes items gently away instead of pulling them.
- **Themed rooms:** you keep the guns a room allows, otherwise you get its own gun; a vehicle it allows keeps going,
  one it doesn't waits outside for the next room that allows it.
- **Save replay** is now a plain button on the pause and results screens, and works on phones.

### Choices I made where the brief left room (easy to change)
- Prices (Prize Money): a stat level $15,000 / $40,000 / $90,000; a pair's 4th/5th/6th upgrade $200,000 /
  $400,000 / $750,000; perks $30,000 to $90,000; cards $40,000 to $80,000. Perk points per perk: A, B, C, H 25;
  E, F, G 50; D 75. Only one Space-button perk (A, B, C or H) can be equipped at a time.
- A revive brings a contestant back with half their Health (rounded up). RRRR re-rolls count per show.
- "Bingo radius +25%": a Bingo already clears the whole room, so the card makes Bingos 25% easier to reach instead.
- "We Pissed Them Off" doubles enemies in the route's rooms (themed rooms keep their own waves).
- Only the Veteran has the shotgun, SMG and rifle; other contestants have the handgun, as the brief says.
- The Gauntlet, Robotron, Paint the Town and Ringfall use their own gun in place of your own guns; Tilt, Ringfall
  and the five newer rooms have no room for vehicles.

### Worth a playtest
- Difficulty with 3 HP and 3 seconds of protection per hit (a life used to come with a respawn and 6 seconds of
  protection), and the prices above against a typical show's winnings.
- A co-op revive, and the Veteran with a Challenge Card.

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
