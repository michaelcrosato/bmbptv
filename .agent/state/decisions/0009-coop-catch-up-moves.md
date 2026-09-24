# 0009 A co-op catch-up keeps every frame's movement (the moves command)

**Decision.** When a guest's frames reach the host late and together, the host still applies up to three in one step
(so the guest's input delay does not grow for good), but only the newest is the step's frame: the older ones travel
in a host-made `{c: 'moves', pid, frames}` command, applied at the step's start with `guestMove` (sim/team), the
same function the guest's prediction moves its own player with. Presses of all of them still merge into the step's
frame. Guests cannot send the command, and sessions record it, so replays match.

**Instead of** merging the frames into one (the stick of the newest), which moved the player one step for three
frames: after every network spike the guest's own player was pulled back by the lost steps (about 5 px per catch-up
step at walking speed, 10 to 20 px a spike).

**Check.** `net/coop-session.test.ts` ("after a network spike": no prediction jump), `net/host/host-inputs.test.ts`
(moves), `sim/team/team.test.ts` (the command moves as far as separate steps, not in the hit freeze).
