# Five experimental broadcasts

Open **Featured Theme Maps** on the title screen and choose a room's **Start practice** button. These solo tests do not save scores or career records. Themed rooms are excluded from the current nine-level circuit. Their co-op mechanics remain covered by isolated developer fixtures, with separate room-action cooldowns for each player.

Use the normal movement and shooting controls. **T**, **gamepad Y**, or the labelled room-action button performs the action below. All eight starting perks are disabled here, including passive weapon and gift modifiers. Earned sponsor stat upgrades stay active. The ordinary loadout is suspended until you return to an ordinary room; Paint the Town supplies its own ink weapons.

Each special room begins with three short instructions while combat, challenge clocks and cooldowns pause. Select **Let's go**, Enter or gamepad A to begin, or wait 4.5 seconds. A cleared return skips the card. Contextual prompts remind players when to tether a weak spirit, stay on a press, jump carriages, plant a bomb or brake. The host owns the pause in co-op; any living contestant can start the room.

| Room | Main objective | Room action | Finale |
| --- | --- | --- | --- |
| **Powder Keg** | Blast open three marked powder magazines in a destructible brick arena. | Place up to three bombs, each with a 2.2-second fuse. Shoot a fuse to trigger it early. Cross blasts travel five cells, stop at pillars, destroy the first brick, and chain through bombs and TNT barrels. Blasts can hurt the team. | The Foreman's armor heavily resists gunfire. Use bomb chains through all three phases; his bombs can join the chain. |
| **Haunted Hotel** | Capture nine spirits in the Aster Hotel's three floor traps. Guns weaken spirits; captures defeat them. | Tether a weak spirit within 200 units. Move and aim to swing it into enemies or hold it on a ready trap for half a second. Tap again to release. Traps recharge in 2.5 seconds. | Weaken the Night Porter through three phases, then tether and capture him. |
| **Paint the Town** | Paint beneath each of three presses and stand there for four seconds to claim it. Every ink weapon paints. | Squid Roll launches from teal ink toward your aim, painting an escape route; recharge in 3.5 seconds. Players move 35% faster on teal paint, and enemies gain the same benefit from pink paint. | Paint beneath the Colour Director to expose its armor through three phases. |
| **Star Drift** | Break drifting wreckage and deliver twelve salvage pieces to the central receiver, carrying at most three. The eight large wrecks split into smaller pieces and provide 24 salvage in total. | Brake to stop your momentum and pull salvage within 150 units toward you; recharge in 3.5 seconds. Movement adds thrust, and shots push you backward. Fast wreckage can defeat enemies. | Shoot the Collector's three orbiting shields and defeat its three core phases. The final phase pulls you inward. |
| **High Noon** | Recover three mail bags from moving blue train carriages. Six gold bonds reward further exploration. | Aim at another carriage and vault onto its roof. The landing follows the moving car; recharge in 1.1 seconds. Wooden bridges connect the main cars. Walking off a roof costs a hit. | Dodge the Golden Engine's volleys and fire into its open boiler through three phases. |

Each room awards one sponsor gift before opening its exits. A death or continue retains objective progress and boss phases; returning from a secret preserves the cleared room. Direct practice ends at its north exit.

## Paint the Town's ink weapons

The room uses smooth cel-shaded Canvas artwork: outlined contestants, organic connected ink pools, ink tanks, presses and ink attacks. The player and opposing team use ink weapons. Ordinary missile launchers, miniguns, flame attacks and standard bullets are replaced in this room.

| Ink weapon | Attack |
| --- | --- |
| Splattershot | Continuous ink droplets. |
| Splat Dualies | Paired ink shots. |
| Slosher | A fan of large ink globs. |
| Splat Charger | Hold fire to charge for 0.72 seconds, then release a piercing ink line. A partial charge has shorter range and less damage. |
| Splat Roller | A wide close-range ink flick; holding fire lays a lane in front while moving. |
| Inkbrush | Fast, short ink flicks. |
| Splat Brella | A spread of ink pellets and a brief canopy that blocks incoming shots from the front. |

The Director changes from Slosher to Roller to Brella across its three phases. Paint under it before attacking. The ordinary inventory, reserve, linked weapons and remaining durations return in the next ordinary room unless the contestant dies. Long Show extends live and saved weapons. **H · Tactical Roll** is disabled here; **T / Y Squid Roll** remains the room action.

## Practice secrets and discoveries

The playtest circuit has one path through all nine normal levels. These experimental rooms are available through Featured Maps practice and developer tests. They have no connections into the circuit; their north exit ends the room test. Multiple main branches are deferred until further tuning.

Practice can open an optional west secret door when its rare challenge is met, judged once at completion. A secret returns south to the cleared practice room. These secrets are excluded from the circuit map and are never automatic:

| Secret | Additional requirements, with zero hits, lives lost, wipes or continues |
| --- | --- |
| **The Fuse Box** | Powder Keg within 180 seconds; all three magazines and eight bombs in one chain. |
| **Lost and Found** | Haunted Hotel within 210 seconds; at least ten captures including the Porter, use all three traps, and swing one tethered spirit through four distinct enemies. Releasing and re-tethering starts a new swing attempt. |
| **The Backlot** | Paint the Town within 180 seconds; at least 90% teal floor and all five star murals revealed **at completion**. Each mural needs its centre and four adjacent cells painted. Earlier coverage does not qualify. |
| **The Observatory** | Star Drift within 180 seconds; deliver at least twenty salvage, defeat four enemies with wreckage, and use the brake at most three times. |
| **The Private Mail Car** | High Noon within 150 seconds; all three bags, all six bonds, and six vault landings on moving mail cars. Returning to a main roof and vaulting back counts. |

The [complete secret guide](SECRET-ROOM-UNLOCKS.md) defines the shared timer and co-op rules. These thresholds are experimental; automated reachability and boundary checks do not establish a human success rate.

## Playtest notes

Try each mechanic with its starting weapon, then use the weapons supplied by the room. Co-op developer fixtures can test one player handling the objective while another creates an escape route or controls enemies. Watch whether a failed action is understandable from the arena and room-action label, whether the finale rewards the room's mechanic, and whether the available weapons make the objective clear.

Use F8 for lives, loadouts, damage, enemy health, fire rates, spawn controls and frame stepping. The room selector includes all five themes and the enemy controls include their fifteen new enemy types. These are first playable versions intended for iteration after hands-on playtesting.

## Implementation and verification

The standalone HTML contains the mechanics and procedural artwork; no additional runtime assets are required. Floor art and collision geometry are cached. Paint coverage retains a shared 28-by-15 logical grid; a separate high-resolution layer traces smooth contours and redraws only when coverage changes. The host owns objectives, captures, damage and rewards; client prediction handles movement. Snapshots include room state, tether ownership, cargo, moving-car jumps, ink attack types, instructions and roll timers, with bounded validation and a bumped co-op build identifier.

`tests/theme-experiments.spec.mjs` covers mechanics, finales, pause/death/continue behavior, secret returns, practice isolation, controller/touch actions and snapshots. `tests/difficulty-feedback.spec.mjs` checks every secret boundary. Native WebRTC tests exercise guest actions in all five rooms, while shipped-page checks run their guides and practice entries in Chromium, mobile Chromium and WebKit. Circuit tests traverse all nine normal levels, earn or skip their secrets, and verify every return through actual doors in solo and co-op, including native WebRTC. The additive records migration accepts the ten new discovery IDs while preserving ownership and input checks.

The synthetic four-player benchmark in `scripts/benchmark-coop.mjs` includes all five themes. With 180 player shots, 180 hostile shots, and 200 pickups, their snapshots measured 26,614–29,433 UTF-8 bytes, below the 65,000-byte transport limit. These are fixed codec scenarios, not device frame-rate results. The five large embedded asset lines remain byte-identical to the previous revision.
