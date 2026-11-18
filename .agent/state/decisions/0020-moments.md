# 0020 Moments: short stretches of the show, set up by plain data and judged by the simulation

**Decision.** From 2026-11-18 (plan 4.6) the game offers 52in1 six moments (`src/sim/moments/moments.data.ts`), each a
`moment` run (`RunConfig.moment`, plain data recorded in sessions) seeded from `AIHub.rng(info.moment)`: `gold-rush`,
`money-pit-rush`, `save-the-humans`, `plant-a-bomb`, `core-meltdown`, `make-your-mark`. A moment opens straight in
its room with no walk-on, banner or rule card; its first step only sets it up, so it waits still through the hub's
countdown. The player is a standard new contestant (3 HP, the blaster, unless the room hands out its own gun).

The simulation judges each moment at the end of every step and ends the run: cleared on its goal, failed when the
player is down or its own clock ends (cleared then only when the goal was to last). `app/links/moment-round.ts`
reports once, `result({won, time})`, and at the hub's time-up by the same rule, then holds still and reads no input.

Moments read a room's counters from its plain state by path (`stats.caches`, `rescued`…) and set rooms up with the
rooms' own test actions (`endArrivals`, `phase`), so no room's code changed and existing runs compute exactly as
before: no gameplay version bump; sessions saved before moments read as "no moment".

Tuned by scripted play (a scripted contestant clears each on seeds 1-3, an idle one fails it): Powder Keg plays with
its arrivals off (enemy bombs opened a magazine for an idle player), The House starts its last phase at 30% health
(at 10% it fell inside the player's starting protection), Robotron asks for four of five humans and fails at two lost.

**Why.** The plan's D1 (parallel, moments and shared-world co-op through the hub) and D4 (a standard new contestant) and 52in1's Moments rules
(session-protocol.md): moments that come from the game as it is, set up the same on every copy, never decided by luck.
`tools/hub-moments.test.ts` keeps the `hub:moment` tags equal to the table and the English goal lines.
