# Co-op movement

The host owns combat, damage, pickups, room transitions and movement validation. Guests never send positions or choose how much simulation time a movement command receives.

## Local movement and reconciliation

Guests sample world-space movement into fixed 1/60-second commands and predict them immediately with the same movement and collision code as the host. Every 50 ms, the guest resends its unacknowledged commands over the fast WebRTC data channel. Commands have sequence numbers and a movement generation; duplicate, malformed and old-generation commands cannot move the host player again.

The host processes commands in order and publishes the last processed sequence with the resulting player state. Guests restore that state and replay only the remaining commands. This replaces the previous correction toward an old position plus a capped latency estimate. Small remaining corrections are applied to presentation over time; the contestant and near camera share that presentation position. Fractional-step interpolation keeps that presentation even on 120/144 Hz displays. Drawing restores simulation coordinates immediately afterward.

History and host queues are bounded to 120 commands (two seconds). A guest at that limit stops predicting additional movement until acknowledgments free space. The host earns movement time from its own simulation, stores at most 100 ms of unused time, and can consume at most three commands per update when recovering a backlog. Missing commands are repaired by retransmission; the host does not invent input movement or fire while waiting. An already accepted Tactical Roll continues through packet gaps, and catch-up advances its movement timer per consumed step. This keeps recovery bounded without letting a client speed up by flooding commands.

Movement generations change across room transitions, pauses, hit-stop, entrance/instruction/class-choice gates, death/respawn, vehicle changes and reconnection. Old movement cannot replay into a new context; hit-stop cannot accumulate a permanent command backlog. An extra life alone does not reset movement. Guest menus send stationary commands while the host continues the game.

Replay moves only the contestant. It does not fire weapons, award distance records, apply damage, collect items, paint the floor, or push shared debris. Movement queries use authoritative enemy positions even when those enemies are drawn at an interpolated position.

## Remote movement

The snapshot's `sentAt` field timestamps the host's latest completed simulation step in monotonic real time. Snapshots sent between steps share that pose timestamp, so delayed send callbacks cannot compress movement into an artificially short interval. Before the first simulation step, snapshots use the current monotonic clock. Remote contestants, enemies, the boss and moving pickups render from a 100 ms position buffer. The presentation clock follows actual frame elapsed time, with bounded rate adjustment for arrival jitter. Local prediction and physics retain their 85 ms frame cap, so slow rendering does not make remote presentation gradually fall behind the host's clock. Presentation uses at most 250 ms of elapsed time per frame. Trimming a full buffer preserves both poses around the render cursor, so new arrivals cannot change the visible interpolation segment. Large host pose intervals and render backlog preserve that buffer while snapshots keep arriving. Teleports and lifecycle changes reset tracks. On a gap, the display stops at the latest known position rather than extrapolating indefinitely. Buffers are bounded and discarded when a snapshot arrives after more than 750 ms without an accepted motion snapshot.

The host remains authoritative, so network latency still affects when actions and hits are confirmed. Prediction cannot remove the physical transit time or restore a disconnected link. The online build identifier changes with this protocol; all contestants must refresh to the same version before joining.

## Verification

`tests/coop-latency.spec.mjs` runs real browser-to-browser WebRTC with local signaling, the production animation loop and keyboard input. It delays actual data-channel sends, applies varying delay, drops packets and deliberately delivers some out of order. Before movement starts, the fixture waits for the stationary scene and remote presentation buffer to synchronize through the normal animation loop. Snapshot-receipt corrections are recorded during that setup period too. Cases cover 0, 120 and 250 ms one-way delay, steady movement, immediate reversal, stopping, camera motion and final host convergence. Travel bounds use actual frame duration, and snapshot receipt must not jump either contestant's displayed position. Deterministic checks separately cover bounded command handling, remote interpolation and exact 30/60/120/144 Hz presentation. `tests/coop-buffer.spec.mjs` checks a full buffer containing a direction change while rendering is behind, continued arrivals across large pose intervals and render backlog, and freezing followed by recovery after actual arrival silence. It also drives the actual frame handler through repeated 150 ms frames, verifies completed-step timestamps despite compressed send intervals and duplicate snapshots, and checks monotonic timestamps across simulation-speed changes.

The old implementation produced backward movement and snapshot corrections under that test. With acknowledged replay, the tested steady-motion windows have no backward guest frames or position changes on snapshot receipt. These are controlled latency tests, not a guarantee for every internet connection.

Run the focused checks with:

```sh
npm run build
npx playwright test tests/coop-latency.spec.mjs tests/coop-buffer.spec.mjs tests/coop-movement.spec.mjs tests/coop-timing.spec.mjs tests/coop.spec.mjs --project=chromium
```

The full `npm test` suite also covers co-op perks, records, reconnects, themed rooms and browser UI behavior.
