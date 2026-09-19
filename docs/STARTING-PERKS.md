# Starting perks

Choose A–H before a solo run or in the co-op lobby. The ten-second solo default remains A, Wipe Pocket. D–G are passive and need no Space action. Wipe pickups detonate immediately for B–H.

## Themed-room rule

All A–H starting perks are disabled in Wars of Geometry, Gauntlet, TILT, Robotron, Ringfall, Powder Keg, Haunted Hotel, Paint the Town, Star Drift, High Noon, and their linked secret rooms. This includes active actions, stored wipes, spare/linked weapons, Specialist levels, unlimited duration/ammunition and Double Deal reward multiplication. T / Y still uses the room's own action; Squid Roll, potions, grenades and other room mechanics are unchanged. Wipe pickups detonate normally instead of being stored.

Earned sponsor stat bonuses remain active through every room, death and continue. Double Deal records its extra bonus when a gift is collected in an ordinary room. That earned bonus stays active in themes; a theme gift gives its normal benefit and is never doubled retroactively after leaving.

The ordinary inventory and perk cooldowns are suspended across themed rooms and their secret wings. An active roll or Pull effect ends on entry. Returning to an ordinary room restores the saved loadout and re-enables the selected perk. Death discards saved weapons. Weapon Duration bonuses extend live and suspended weapons. Theme practice skips starting-perk selection; Gauntlet retains its class choice.

The descriptions below apply in ordinary rooms.

## D · Forever Armed

The equipped special has no time limit. A different pickup replaces it. Death removes it, and a continue grants the usual spread shot with no time limit.

## E · Triple Threat

Carry up to three **distinct** specials. All fire toward the same aim, each at its normal cadence. Each timer starts at half its usual duration: 3.5 seconds before sponsor bonuses. Timers stop during menus, safe room phases, vehicle use, and while the normal inventory is suspended in themed rooms.

A duplicate refreshes only its existing timer; it does not add a copy or change acquisition order. A fourth distinct gun replaces the oldest. Each expired gun drops out separately; the blaster returns when the last one expires. Vehicle guns retain their normal cadence.

## F · Specialist

The first pickup equips level 1. Another pickup of the currently equipped special advances to level 2, then level 3, and refreshes its full timer. Further duplicates refresh level 3. A different pickup starts at level 1. Expiration and death clear normal weapon upgrades; ordinary room travel preserves them.

| Standard special | Level 1 | Level 2 | Level 3 |
| --- | --- | --- | --- |
| Spread shot | 5 pellets | 7 pellets | 9 pellets |
| Rapid fire | 1 round | 2 parallel rounds | 3 parallel rounds |
| Laser | 1 piercing beam | 2 parallel beams | 3 parallel beams |
| Minigun | Hit 1 enemy | Pierce 2 enemies | Pierce 3 enemies |
| Rockets | Base blast and damage | 30% wider blast, 25% more damage | 60% wider blast, 50% more damage |
| Flame thrower | Base reach, cone and burn | 25% more reach and burn time, 15% wider cone | 50% more reach and burn time, 30% wider cone |

Minigun rays still stop at walls, snake tails, and other solid blockers. The percentages above modify base weapon values before sponsor boosts; developer tuning still applies.

## G · Double Deal

Every contestant receives three personal sponsor choices at the end of a combat room and collects one. Your choice affects only you; teammates choose separately. In ordinary rooms, Double Deal doubles the listed value of your selected gift, including duration seconds, specialization, prize value, pickup range and Luck. Luck still caps at 100. Themed-room gifts give their listed value, with no retroactive doubling when you leave.

| Example gift | Listed increase | Double Deal increase |
| --- | --- | --- |
| Tier 1 Damage | +10% | +20% |
| Tier 3 Fire Rate | +25% | +50% |
| Tier 2 Weapon Duration | +1.5 seconds | +3 seconds |
| Tier 5 Prizes | +120% | +240% |
| Tier 4 Luck | +25 | +50, up to 100 total |

Gift percentages accumulate additively, and Weapon Duration adds seconds to equipped, reserve, linked and suspended special timers. Double Deal changes the reward value at collection; it does not change the rolled tier or spend a teammate's choice. The first outstanding option is selected for each contestant after ten seconds. Expand **Bonuses** below your money and lives, or open the pause screen, to inspect your own totals. See [Sponsor bonuses](SPONSOR-BONUSES.md) for every tier, Luck probability and weapon effect.

## H · Tactical Roll

Press Space, left trigger, or the touch perk button to roll in the current movement direction. When stationary, the roll follows aim. The roll lasts 0.38 seconds and moves at 560 world units per second, subject to normal wall and scenery collisions. It prevents all player damage throughout the roll in ordinary rooms, including contact, projectiles and floor hazards.

The cooldown is exactly three seconds from activation and belongs to the individual contestant. Holding a controller trigger does not repeatedly activate it. Death ends the roll; pauses and instruction cards freeze the cooldown. Shooting and room actions are blocked during the roll. It cannot begin while driving or in a themed room. A failed or blocked activation does not spend the cooldown.

Paint the Town's **T / Y Squid Roll** is a separate room action: it requires teal ink and recharges in 3.5 seconds. Tactical Roll is disabled in that room.

## Verification and network compatibility

`tests/themed-perks.spec.mjs` checks all eight perks in all ten themes, secret boundaries, stat persistence, reward ownership, deaths and invalid snapshots. `tests/starting-perks.spec.mjs` covers selection, all weapon levels, timer and inventory boundaries, sponsor ownership, Ringfall ammunition, suspended loadouts, deaths and team continues, malformed inventories, and four native WebRTC seats with reconnection. `tests/arcade-evolution.spec.mjs` covers the roll's damage immunity, exact recharge, controller edge, scenery collision, paused time, per-player ownership, and native WebRTC action. `tests/menu-layout.spec.mjs` checks that the eighth card remains reachable on portrait and short landscape screens in Chromium, mobile Chromium and WebKit.

All players must refresh to the same network build. Snapshots carry each player's inventory, accumulated personal sponsor bonuses, owned gift choices, suspended theme loadout, upgrade levels and bounded roll timers, plus the shared entrance and room instructions. Unlimited duration uses a finite stored timer so JSON transport never converts infinity to null.

Run the focused checks with `npx playwright test tests/starting-perks.spec.mjs tests/menu-layout.spec.mjs`, or run `npm test` for the production build, database checks and full browser suite.

Local verification on September 12, 2026 passed all 161 browser tests and 7 database checks. After the final plasma-pistol cadence, inventory validation, and packet-size adjustments, the 38 focused perk, network audit, delivery, and shipped-page Chromium checks passed again. Portrait and short-landscape screenshots were also reviewed. Embedded announcer recordings retain their original checksums.

The existing five synthetic four-player stress snapshots measured 31,360–41,116 UTF-8 bytes, below the 65,000-byte transport limit. Ordinary shots omit unnecessary level metadata. These fixed codec workloads do not measure live frame rate or every possible endgame inventory.
