# Five experimental broadcasts

Open **Featured Theme Maps** on the title screen and choose a room's **Start practice** button. These solo tests do not save scores or career records. The same five rooms are playable in campaign co-op, with separate room-action cooldowns for each player.

Use the normal movement and shooting controls. **T**, **gamepad Y**, or the labelled room-action button performs the action below. Space keeps your starting perk. All seven starting perks and all standard guns carry into these rooms.

| Room | Main objective | Room action | Finale |
| --- | --- | --- | --- |
| **Powder Keg** | Blast open three marked powder magazines in a destructible brick arena. | Place up to three bombs, each with a 2.2-second fuse. Shoot a fuse to trigger it early. Cross blasts travel five cells, stop at pillars, destroy the first brick, and chain through bombs and TNT barrels. Blasts can hurt the team. | The Foreman's armor heavily resists gunfire. Use bomb chains through all three phases; his bombs can join the chain. |
| **Haunted Hotel** | Capture nine spirits in the Aster Hotel's three floor traps. Guns weaken spirits; captures defeat them. | Tether a weak spirit within 200 units. Move and aim to swing it into enemies or hold it on a ready trap for half a second. Tap again to release. Traps recharge in 2.5 seconds. | Weaken the Night Porter through three phases, then tether and capture him. |
| **Paint the Town** | Paint beneath each of three presses and stand there for four seconds to claim it. Every gun paints. | Roll in the aim direction, painting an escape route; recharge in 3.5 seconds. Players move 35% faster on teal paint, and enemies gain the same benefit from pink paint. | Paint beneath the Colour Director to expose its armor through three phases. |
| **Star Drift** | Break drifting wreckage and deliver twelve salvage pieces to the central receiver, carrying at most three. The eight large wrecks split into smaller pieces and provide 24 salvage in total. | Brake to stop your momentum and pull salvage within 150 units toward you; recharge in 3.5 seconds. Movement adds thrust, and shots push you backward. Fast wreckage can defeat enemies. | Shoot the Collector's three orbiting shields and defeat its three core phases. The final phase pulls you inward. |
| **High Noon** | Recover three mail bags from moving blue train carriages. Six gold bonds reward further exploration. | Aim at another carriage and vault onto its roof. The landing follows the moving car; recharge in 1.1 seconds. Wooden bridges connect the main cars. Walking off a roof costs a hit. | Dodge the Golden Engine's volleys and fire into its open boiler through three phases. |

Each room awards one sponsor gift before opening its exits. A death or continue retains objective progress and boss phases; returning from a secret preserves the cleared room. Direct practice ends at its north exit.

## Campaign routes and discoveries

Pathing Mode adds an early south exit from the Money Pit into Powder Keg. Powder Keg branches toward Haunted Hotel or High Noon; Haunted Hotel leads toward Paint the Town, which can lead into Star Drift. Existing connections let the new routes rejoin the earlier circuit.

Linear Mode remains an all-room tour: **19 main rooms and 18 secrets, 37 rooms total**. It includes every secret automatically. Pathing Mode uses these additional rare challenges, judged once when the finale is complete:

| Secret | Additional requirements, with zero hits, lives lost, wipes or continues |
| --- | --- |
| **The Fuse Box** | Powder Keg within 180 seconds; all three magazines and eight bombs in one chain. |
| **Lost and Found** | Haunted Hotel within 210 seconds; at least ten captures including the Porter, use all three traps, and swing one tethered spirit through four distinct enemies. Releasing and re-tethering starts a new swing attempt. |
| **The Backlot** | Paint the Town within 180 seconds; at least 90% teal floor and all five star murals revealed **at completion**. Each mural needs its centre and four adjacent cells painted. Earlier coverage does not qualify. |
| **The Observatory** | Star Drift within 180 seconds; deliver at least twenty salvage, defeat four enemies with wreckage, and use the brake at most three times. |
| **The Private Mail Car** | High Noon within 150 seconds; all three bags, all six bonds, and six vault landings on moving mail cars. Returning to a main roof and vaulting back counts. |

The [complete secret guide](SECRET-ROOM-UNLOCKS.md) defines the shared timer and co-op rules. These thresholds are experimental; automated reachability and boundary checks do not establish a human success rate.

## Playtest notes

Try each mechanic with the blaster first, then compare Forever Armed, Triple Threat, and Specialist. In co-op, try having one player handle the objective while another creates an escape route or controls enemies. Watch whether a failed action is understandable from the arena and room-action label, whether the finale rewards the room's mechanic, and whether one perk makes the objective trivial.

Use F8 for lives, loadouts, damage, enemy health, fire rates, spawn controls and frame stepping. The room selector includes all five themes and the enemy controls include their fifteen new enemy types. These are first playable versions intended for iteration after hands-on playtesting.

## Implementation and verification

The standalone HTML contains the mechanics and procedural artwork; no additional runtime assets are required. Floor art and collision geometry are cached, and the paint layer redraws only changed tiles. The host owns objectives, captures, damage and rewards; client prediction handles movement. Snapshots include room state, tether ownership, cargo and moving-car jumps, with bounded validation and a bumped co-op build identifier.

`tests/theme-experiments.spec.mjs` covers mechanics, finales, pause/death/continue behavior, secret returns, practice isolation, controller/touch actions and snapshots. `tests/difficulty-feedback.spec.mjs` checks every secret boundary. Native WebRTC tests exercise guest actions in all five rooms, while shipped-page checks run their guides and practice entries in Chromium, mobile Chromium and WebKit. Linear tests traverse all 37 actual exits. The additive records migration accepts the ten new discovery IDs while preserving ownership and input checks.

The synthetic four-player benchmark in `scripts/benchmark-coop.mjs` includes all five themes. With 180 player shots, 180 hostile shots, and 200 pickups, their snapshots measured 26,614–29,433 UTF-8 bytes, below the 65,000-byte transport limit. These are fixed codec scenarios, not device frame-rate results. The five large embedded asset lines remain byte-identical to the previous revision.
