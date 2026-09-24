# 0007 Room keys travel as bits in the input frame

**Decision.** Rooms that need more buttons than Space (action), E (leave vehicle) and T (room action) declare
`RoomKey` entries (a key code, a bit and a label). Presses reach the simulation as bits in `InputFrame.extra`, so
co-op hosts and replays see exactly the same presses.

**Check.** `core/input-frame.ts` schema (`extra` 0..255); `sim/rooms/room-contract.ts` (`keys`).
