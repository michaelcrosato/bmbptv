# 0011 Health points, contestants and Challenge Cards (the owner's design brief)

**Decision.** From `docs/game_prompt_instructions.md` (2026-09-24; in git history at 5734d94; the perks below were
later replaced by the owner's perk list, 0013):
- **Health instead of lives.** `Player.hp`/`maxHp`; a hit costs 1 HP (2 in a Volatile Environment) and gives 3 s of
  hit grace (`player.hitInvuln`); at 0 HP the contestant goes down where they stand (no respawn). A living teammate
  standing over the body for 5 s (`team.reviveTime`; 2.5 s with Down but Not Out) revives them with half their
  Health; both get 3 s of grace. Downed players also come back at the next room's door, and when the team reaches the
  next $250,000 (extra HP). The spare-life claim and the `claimLife` command are gone. Rooms' `playerDeath` hook now
  runs on every HP lost (their own armour refills); the unused `respawn` hook was removed. A room record's `deaths`
  counts HP lost there (secrets allow none); `team.deathTotal` and `stats.deaths` count going down.
- **Contestants.** The run config carries each player's `build` (levels, pair tiers and sliders, independent
  upgrades, own guns) and equipped `perks`, and the team's `cards`. `sim/contestant/` holds the tables (data), the
  stat model (`statValue`: levels 0-3, then the slider trades one stat for the other along the brief's up/down
  lists) and the checks used at every edge (`checkBuild`, `allowedPerks`, `checkCards`). A build's bonuses and the
  cards' become `Player.base`, which `bonusValue` adds to gifts; penalties are allowed, and `bonusFactor` keeps
  every multiplier at 10% or more (a Prize Bonus may take a payout to nothing). Several perks can be equipped; the
  action press uses the one action perk (A, B, C or H).
- **Own guns.** The blaster is shown as the HANDGUN; the shotgun, SMG and rifle are own guns too (no timer). E (pad
  B, the touch GUN button) on foot switches between the ones the room allows; a special falls back to the gun in hand.
- **Rooms and doors.** A plug-in room may declare `arms` (the shared guns and vehicles it allows; none means all).
  Through a door, guns the room allows stay; others become its own gun (the blaster, which a room may draw as its own
  weapon). A vehicle it does not allow is parked outside (`Player.parked`, timer paused) and waits for its driver at
  the door of the next room that allows it (a `Ride` with an `owner`). Perks-off rooms put only the perks' extra guns
  aside.

**Instead of** keeping lives and adding HP inside them (two meters for one idea), or storing the contestant's
effective stats in the config (a guest could then send any numbers; levels are small, checkable and replay exactly).

**Check.** `sim/players/players.test.ts` (hits, going down), `sim/team/team.test.ts` and `team-coop.test.ts`
(revives), `sim/contestant/*.test.ts` (the brief's tables, every card), `sim/weapons/weapon-carry.test.ts`,
`sim/vehicles/vehicle-carry.test.ts`, `sim/session/session.test.ts` (old sessions still read), `tests/coop.spec.ts`
(a revive over the network). Sessions record gameplay version 2.
