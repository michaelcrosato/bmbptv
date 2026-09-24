# 0006 Every simulation function takes the step context

**Decision.** Simulation functions take `s: Sim` (the World, the tuning table, the room registry, the active room,
the step's events and a per-step cache) plus the player or enemy they act on. There is no current player and no
module state. Randomness comes from named streams in the World (`rand(s, 'name')`).

**Check.** Lint forbids `Math.random`, inexact `Math` functions, `**`, clocks and page globals in simulation folders;
`sim/step/step.test.ts` proves same seed and inputs give the same World, also after a JSON round trip.
