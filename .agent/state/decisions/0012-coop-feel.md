# 0012 How online co-op keeps its feel: drawing between steps, less delay, the guest's own gun predicted

Measured with `npm run net-lab` (tools/net-lab-kit.ts: the real session, snapshot, prediction and frame-loop code over
a simulated network with its own screens and clocks), at 30 ms ping, before and after:

| | before | after |
|---|---|---|
| Everyone else drawn behind the host, on the guest | 118 ms | 51 ms |
| Guest's own gun: sound / first bullet after the press | 183 / 259 ms | 0 / 0 ms (median) |
| Guest's own bullets beside its drawn gun, while strafing | 12 units | 0 |
| Frames that repeat the last picture on a 144 Hz screen (host and guest) | 58% | 0% |
| A guest's input delay on the host after page stalls (last 10 s) | 110 ms and growing | 96 ms |
| Data to each guest | 99 KB/s | 147 KB/s (99 with three guests) |

**Decisions.**
1. The frame loop steps until the game reaches the frame's moment and draws that moment between the last two steps
   (app/frame/step-blend.ts), instead of drawing the newest step: screens faster than 60 Hz showed each step 2 or 3
   frames unevenly. On 60 Hz screens a frame is snapped to exactly one step and the steps are kept a quarter step
   ahead of it, so timestamp wobble never runs 0 and 2 steps in turn (which also sent a guest's frames unevenly).
2. The host sends a snapshot right after every second step (every third with three guests, so its upload stays
   about what it was), not on a free 50 ms timer: fresher and evenly spaced. The timer sends only while the host
   takes no steps.
3. A guest's playback buffer is half the snapshot spacing, plus the spread of recent arrival times, plus one step,
   instead of a fixed 100 ms.
4. The host works off a guest's input frames that stayed spare for 4 s, keeping one, instead of keeping every frame
   a stall or a late message left behind for the rest of the show.
5. A guest predicts its own gun as it predicts its movement: `predictStep` (sim/step) runs its movement, its gun and
   the flight of player shots on the guest's own copy of the World. Its shots show and sound at once; each host shot
   takes over the drawn id of the predicted one it replaces; a shot is hidden once it meets an enemy as the guest
   draws it and stays hidden (the host decides hits; its sparks follow on the timeline). The host's gun sound and
   muzzle flash events for that guest (tagged `by`) are skipped on the guest.

**Instead of** predicting hits in the guest's copy (bullets vanished on enemies that had already moved on the host,
then came back: 40-60 blinks a minute), or drawing the guest's own shots from the timeline (a quarter second late,
beside the gun). Sending snapshots every step would cut the delay a little more for 2.5 times the data.

**Check.** `tools/net-feel.test.ts` (the lab's numbers), `app/frame/frame-loop.test.ts`, `app/frame/step-blend.test.ts`,
`net/guest/timeline.test.ts`, `net/guest/prediction.test.ts` (own gun, hand-over), `net/host/host-inputs.test.ts`
(working off spare frames), `net/coop-session.test.ts` (snapshot spacing, own shots heard once).
