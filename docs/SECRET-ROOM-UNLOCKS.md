# BMBPTV secret-room unlock conditions

Balance revision: September 13, 2026. These requirements replace the earlier, easy unlock counters.

## Where these conditions apply

The **playtest circuit** follows one path through Money Pit, Motor Pool, Dead Air, Rotor Dome, Crossfire, The Furnace, Last Stand, The Vault and The House. These nine levels each have an optional secret earned by the conditions below. No secrets open automatically. After a secret, return south to its cleared parent level, then take the north door to the next normal level or cash out after the House.

The other nine secrets belong to themed practice rooms, which are excluded from the circuit and map during this playtesting phase. Their conditions remain available in practice and developer tests. Wars of Geometry has no secret room. Multiple main branches are deferred until further tuning.

These are difficult, deterministic performance challenges. There is no random 1-in-100 roll and no measured claim that exactly 1% of attempts will qualify. The target is an exceptional run that rewards practiced play; the thresholds can be revised after playtesting.

## Rules shared by all challenges

- Finish the parent room. A secret is judged **once at completion**. Meeting a counter early does not unlock it; a later mistake can still fail the attempt. Picking up more prizes after clearing cannot repair a failed challenge.
- **No lives lost, no screen wipes detonated, and no continues in that room.** Merely carrying a stored wipe is allowed. A wipe that detonates automatically on pickup still fails the challenge.
- Counts and mistakes are shared across the co-op team. One teammate's death or wipe fails the team's attempt. Hit limits are team totals, not allowances for each player.
- A **hit** means an impact that gets through invulnerability, including one absorbed by a shield, Ringfall shield/vitality, Gauntlet vitality, or vehicle armor. Hits blocked by a gold star, entry protection, or hit grace do not count. Natural Gauntlet vitality drain is not a hit. Most rooms allow zero hits; TILT and Ringfall allow three.
- Room deadlines count active combat, including boss phase breaks and in-combat rescue windows. Intro screens, paused menus and Gauntlet class selection do not consume that clock. Stopping to finish off surviving enemies does count. The Vault uses its displayed prize timer instead.
- A kill chain requires the next credited kill within the normal **2.4-second** chain window. The requirement is the highest chain achieved in that room; it need not remain active after the final kill.
- Vehicle counts use the game's existing credit: destroying or boarding a vehicle counts once. An unclaimed boardable vehicle is credited when its 14-second claim timer expires. Reboarding the same vehicle cannot add another credit.
- After a successful combat challenge, choose the sponsor gift and take the **purple west door**. The Vault has no sponsor choice. Return from the secret through its marked door. A new run gives another attempt; continuing a failed room does not reset its mistakes.

## Every secret

All conditions in a row must be met, along with the shared rules above.

| Parent room | Secret room | Required performance |
| --- | --- | --- |
| The Money Pit | The Fan Club | Clear in **60 seconds or less**, credit **160 kills**, reach an **80-kill chain**, and take **zero hits**. Enemy arrivals last 45 seconds. |
| Motor Pool | Spare Parts | Clear in **75 seconds or less**, destroy or board **16 vehicles**, reach an **80-kill chain**, and take **zero hits**. Enemy arrivals last 60 seconds. |
| Dead Air | Cold Storage | Clear in **75 seconds or less**, kill **200 zombies with fire**, reach a **120-kill chain**, and take **zero hits**. All zombie types count; fire must deliver the killing damage. Enemy arrivals last 60 seconds. |
| Rotor Dome | Hangar Nine | Clear in **90 seconds or less**, destroy or board **18 helicopters**, reach a **100-kill chain**, and take **zero hits**. Enemy arrivals last 75 seconds. |
| Crossfire | Off Camera | Clear in **90 seconds or less**, credit **240 kills**, reach a **120-kill chain**, and take **zero hits**. Enemy arrivals last 75 seconds. |
| The Furnace | Cold Feed | Clear in **95 seconds or less**, kill **220 zombies with fire**, reach a **120-kill chain**, and take **zero hits**. Enemy arrivals last 80 seconds. |
| The Gauntlet | The Relic Vault | Defeat the Hollow King in **150 seconds or less**, collect **all four chests before his defeat**, take **zero hits**, use **zero magic potions**, and destroy **no food**. The normal generator/key/gate progression still applies. Eating food is allowed. |
| Robotron / Last Human | The Human Sanctuary | Finish all **five waves**, rescue **all 37 humans** (5 + 6 + 10 + 6 + 10), lose or miss **none**, allow **no conversions even if later reversed**, take **zero hits**, and use **zero EMPs**. There is no additional speed deadline. |
| TILT | The Coin Return | Finish the target banks, all assaults, and the Tilt Engine. Complete **three full bumper circuits with the same steel ball**: each circuit must touch all three bumpers again. Drain **zero balls**, overheat the magnet **zero times**, and take **at most three hits**. No extra speed deadline. Circuits on different balls cannot be combined. |
| Halo / Ringfall | The Reclaimer Cache | Finish extraction in **180 seconds or less**, with **all three Marines rallied, alive, and each at least 80/100 health**, and take **at most three player hits**. Capturing relays, defeating the Hunters and Zealot, and holding extraction remain mandatory. Defeating the Zealot alone does not unlock the secret. |
| Powder Keg | The Fuse Box | Defeat the Foreman in **180 seconds or less**, open **all three powder magazines**, detonate **eight bombs in a single chain**, and take **zero hits**. TNT barrels count toward the chain. |
| Haunted Hotel | Lost and Found | Capture the Night Porter in **210 seconds or less**, capture **at least ten spirits including him**, use **all three floor traps**, swing **one tethered spirit through four distinct enemies**, and take **zero hits**. Releasing and re-tethering starts a fresh swing attempt. |
| Paint the Town | The Backlot | Defeat the Colour Director in **180 seconds or less**, with **at least 90% of the floor teal and all five star murals revealed at that instant**, and take **zero hits**. Each mural needs its centre and four adjacent cells painted. Earlier paint coverage does not count. |
| Star Drift | The Observatory | Defeat the Collector in **180 seconds or less**, deliver **at least twenty salvage**, defeat **four enemies with moving wreckage**, use the brake **at most three times**, and take **zero hits**. The room provides 24 salvage; carried but undelivered pieces do not qualify. |
| High Noon | The Private Mail Car | Defeat the Golden Engine in **150 seconds or less**, collect **all three mail bags and all six gold bonds**, land **six vaults on moving mail cars**, and take **zero hits**. Vaulting back from a main roof counts; jumping within the same roof does not. |
| Last Stand | Sponsor Suite | Clear in **105 seconds or less**, earn **$150,000 in that room**, destroy or board **24 vehicles**, reach a **120-kill chain**, and take **zero hits**. Room earnings include the clear bonus, but not loot collected after clearing. Enemy arrivals last 90 seconds. |
| The Vault | The Gold Room | Collect **all 230 prizes**, including all five mystery gifts, with **at least three seconds left** on the 18-second prize timer. 229 prizes or 2.99 seconds remaining fails. |
| The House | Winner's Lounge | Defeat **all three phases in 90 seconds or less**, take **zero hits**, and have **at least three lives per connected player at the instant of defeat**, before the $50,000 jackpot can award an extra life. |

## Related gameplay changes

The House's projectile interval scale is **1× / 0.5× / 0.25×** across phases 1–3; telegraph durations use the same scale. At default settings, phase 2's mortar warning is **0.75 seconds**. Phase 3's pulse warning is **0.2625 seconds** and its ram warning is **0.2875 seconds**. Projectile speed, reinforcement timing, phase transitions and recovery windows retain their existing settings.

Each Ringfall Marine starts at **100 health**, loses **one health per projectile impact or explosion**, and dies on the hundredth hit. Player shots and hostile shots stop on living Marines; Marine-fired bullets do not hurt squadmates. Sniper rounds stop on them too. Cover still blocks shots and blasts. Dead Marines cannot be rallied, move, or fire, and remain dead when returning to the cleared room. The health number above each Marine shows the remaining hits. Players still cannot shoot each other.

Out-of-lives co-op players see the next-room and next-$250,000 revival conditions. After **30 seconds of active play**, Space, the perk trigger, or the on-screen **Claim a spare life** button can transfer one life from the connected, living teammate with the most lives; ties choose the lowest player number. A donor always keeps at least one life. Pausing the host pauses the countdown. Claims and automatic extra-life revivals use the normal short respawn animation, followed by six seconds of protection.

## Review notes

The timed combat thresholds are below what their real, unmodified spawn schedules can produce. Automated checks verify those schedules, every unlock boundary, completion-only checks, hits and fail conditions, the three-circuit ball rule, and actual Vault collection. They establish that the conditions are internally reachable; human playtesting is still needed to judge how frequently skilled players earn them, especially in four-player co-op.
