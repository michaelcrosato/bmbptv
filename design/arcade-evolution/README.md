# Ink room, show entrance and arcade instructions

The implementation lives in `bmbptv.html`; this directory holds reproducible visual and offline checks. It builds on the selected **Host's Big Show** artwork in `../host-big-show`, which combines Showtime Jackpot's cobalt, hot pink and gold with Prize Riot's lettering and comic illustration.

The subsequent [themed-perk update](../../docs/STARTING-PERKS.md#themed-room-rule) disables all starting perks in themes and their secret wings. Earned sponsor stats stay active. The [pixel contestant stage](../contestant-stage/README.md) replaces the illustrated opening with four booths and ordinary player sprites running down and then out the right door. The screenshots and QA record below document the earlier arcade presentation; current behavior follows these updates.

## Delivered behavior

- **Paint the Town:** smooth outlined, cel-shaded contestants and scenery; curved ink coverage; seven distinct Splatoon ink weapons with their own attacks. No ordinary missiles, minigun beams or flames appear in this room. The room suspends the standard loadout and restores it on exit unless the contestant dies.
- **Opening show:** one to four contestants wait briefly on the host's set, then run through the right wing and off-screen before entering the Money Pit. The earlier 3.25-second illustrated entrance (since replaced by the 4.6-second pixel contestant stage) used the selected splash artwork, comic lettering and palette. Portrait has an upright composition independent of the arena camera.
- **Room instructions:** three numbered actions with an icon, a visible start button and a countdown. Combat, movement, challenge time and all cooldowns freeze for up to 4.5 seconds; Enter, gamepad A or Let's go starts sooner. Ongoing prompts explain the currently useful room action. Cleared return visits skip the card.
- **Tactical Roll:** choose H, then Space / left trigger / touch perk to roll. It lasts 0.38 seconds, grants full immunity while rolling and recharges in exactly three seconds. Each co-op contestant has a separate cooldown. Walls still stop movement; vehicles and an active train vault block activation.

The controls, effects and timings adapt the weapon families to this top-down arcade game. Nintendo's [Splatoon weapon types](https://splatoon.nintendo.com/ca/weapons/) and [weapon basics](https://splatoon.nintendo.com/en/news/beginner-basics-for-splatoon-3-choosing-the-right-weapons/) provided reference for the ink attack families. The room cards use a short action sequence suited to arcade play, with large controls and persistent reminders rather than a separate mandatory tutorial.

For the arcade presentation, Bubble Bobble's capture-and-burst loop suggested an equally short **shoot → tether → trap** reminder for Haunted Hotel. Nintendo describes the original loop in its [Bubble Bobble overview](https://www.nintendo.co.jp/ds/software/ab6j/index.html). The same action-first approach became each room's three numbered steps, followed by a prompt that changes with the current situation.

## Review artifacts

See [the completed verification record](qa.md) for requirement evidence, test outcomes and screenshots.

Run `node design/arcade-evolution/capture-review.mjs` while the test server is available on port 3108. It saves eighteen deterministic captures in `qa/`: solo and co-op staging behavior is tested separately; the review captures show four contestants at desktop, phone, small-phone and short-landscape sizes. Active ink combat, a Director phase and Tactical Roll have dedicated images. `qa/manifest.json` records viewport sizes, overflow checks and browser errors.

Run `node design/arcade-evolution/verify-offline.mjs` to open the real HTML with networking disabled and verify the splash, H selection, completed entrance, first-room roll, pause, Paint practice, instructions and ink combat. It uses the shipped UI without private test hooks and saves `qa/offline-check.json` plus screenshots.

The full repository check is `npm test`. Mechanical coverage includes native WebRTC entrance/card/roll synchronization; all seven ink attacks; charge and release; suspended inventory and gifts; room pause timing; every room health system; controller and touch actions; and all 37 rooms in the developer map tour. These checks verify behavior and rendering, not difficulty balance or physical-phone performance.
