# 0013 The owner's perk list replaces the eight lettered perks

**Decision.** From the owner's perk list, `docs/perks.md` (2026-09-25), the part of the design brief (0011) that was
left out at first; it was deleted once built and never committed, so `PERKS` now holds every number it gave. The 32
perks are data in `sim/perks/perks.data.ts` (`PERKS`): each takes perk slots and perk points to wear (a contestant
wears as many as their slots and points allow, one Space-bar perk and one size perk at a time: `perkClash`), and is
unlocked with Prize Money at $1,000 a perk point (the Veteran owns all of them).
- **Stats are data, and count only where perks work.** A perk's `stats` join `bonusValue` through `perkStat`, so the
  bonus totals, the HUD, gifts and every rule that reads a stat see them; in themed rooms (and their secret rooms) they
  switch off with the rest of the perk. Health (`hp`) counts from the start of the show, like upgrades, and never takes
  a contestant below 1 HP. `gun` (a special's extra seconds and its own boost), `aoe`, `bingo`, `size` and `action` are
  data too; everything else asks `hasPerk` where its rule lives (weapons, bullets, vehicles, pickups, enemies, damage).
- **Where the list left room:** "Bingo Radius" is how close a Bingo is picked up from (a Bingo already clears the whole
  room) and the reach of Retribution's blast (150 units before Bingo Radius; a Bingo's damage, not a used wipe).
  Adrenaline is full at 20 and drains 5 a second once 2.4 s (the kill chain window) pass without a kill; a full meter
  drains too. Chain lightning reaches 260 units, then jumps 170 units, up to 6 enemies, 6 damage each (times the
  damage bonus and the team scale), stuns for 1 s, and waits without a cooldown when nothing is in reach. Ripley's
  holds every kind of special at once (6). Particular goes to level 4 (three upgrades) and a refill is full time + 3 s.
  Time, What Is Time? adds its 5 s to special weapons (its Weapon Duration), vehicles, shields and the gold star, and
  slows enemies (at spawn) and their shots for the whole team while its wearer is in the show. Sneaky's shield takes
  one hit and the player stays unseen; enemies with nobody in sight hold still (The House still sees everyone). A held
  trigger counts as shooting (even while the gun reloads), and touch auto-fire holds its fire while the player is
  unseen. A vehicle a size perk's wearer got in a themed room waits outside the next room where the perk works.
  Gigantaur and Tiny Tim scale the body's radius (the drawing follows `p.r`); their touch reach grows with it.
  Dual Wield doubles the own guns' shots. All these numbers are Dev Mode tuning (`ability.*`).
- **The old perks:** A (Wipe Pocket) became Deep Pockets (no longer starts with a stored Bingo, except in Dev Mode and
  editor tests), D Weapon Hog, E Ripley's, F Particular, H I am Samus. B (Two-Gun Act), C (Pull) and G (Double Deal)
  are gone with their code. Saved contestants (roster version 2) rename the letters and refund B, C and G at their old
  price; old sessions read the letters the same way. Sessions record gameplay version 3.

**Instead of** keeping the lettered perks beside the list (two perk systems, and B, C and G had no slot or point cost
from the owner), or storing perk stats in `Player.base` at the start (they would stay on in themed rooms, where the
rest of each perk is off).

**Check.** `sim/perks/*.test.ts` (every perk's stats and Health, each rule), `sim/weapons/weapons.test.ts`,
`sim/contestant/contestant-build.test.ts` (fitting perks), `ui/screens/contestants/contestant-shop.test.ts`,
`persistence/save-keys.test.ts` (the version 1 roster), `sim/session/session.test.ts` (lettered perks in old sessions).
