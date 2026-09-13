# Starting perks

Choose A–G before a solo run or in the co-op lobby. The ten-second solo default remains A, Wipe Pocket. The four added perks are passive and need no Space action. Wipe pickups detonate immediately for D–G, as they do for B and C.

## D · Forever Armed

The equipped special has no time limit. A different pickup replaces it. Death removes it, and a continue grants the usual spread shot with no time limit. Ringfall guns consume no bullets, battery charge, or sword energy. Energy weapons can still overheat; their heat and swap cooldowns remain.

## E · Triple Threat

Carry up to three **distinct** specials. All fire toward the same aim, each at its normal cadence. Each timer starts at half its usual duration: 3.5 seconds before Long Show gifts. Timers stop during menus, safe room phases, vehicle use, and while the normal inventory is suspended in Ringfall.

A duplicate refreshes only its existing timer; it does not add a copy or change acquisition order. A fourth distinct gun replaces the oldest. Each expired gun drops out separately; the blaster returns when the last one expires. Vehicle guns retain their normal cadence.

In Ringfall, the two starting guns fire together. Collect a third to add it; a fourth replaces the oldest. All magazines have half capacity, rounded to the nearest whole round after sponsor bonuses, with a minimum of one. Each gun handles its own burst, charge, heat and automatic reload. R reloads every gun that needs it; X or tapping the weapon label cycles the selected gun. Duplicate refills and pickups that fill an empty third slot consume their field rack. Replacing a gun leaves the discarded gun on the rack.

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

Ringfall tracks upgrades on each carried gun. A duplicate of the **selected** gun upgrades and refills it, consuming that rack once. Swapping retains each gun's level; replacing a gun starts its replacement at level 1. Death resets all Ringfall gun levels to 1 and refills their magazines.

| Ringfall gun | Level 2 improvement | Level 3 improvement |
| --- | --- | --- |
| Assault rifle | 15% faster cadence, spread divided by 1.5 | 30% faster cadence, spread divided by 2 |
| Battle rifle | 4-round burst | 5-round burst |
| Magnum | 25% more damage | 50% more damage |
| Plasma pistol | Charge time divided by 1.25, 25% more overcharge damage | Charge time divided by 1.5, 50% more overcharge damage |
| Plasma rifle | Heat per shot divided by 1.5 | Heat per shot divided by 2 |
| Needler | 2 needles per shot | 3 needles per shot |
| Shotgun | 10 pellets | 12 pellets |
| Sniper | Pierce 4 targets, 25% more damage | Pierce 5 targets, 50% more damage |
| Rockets | 30% wider blast, 25% more damage | 60% wider blast, 50% more damage |
| Sword | 20% more reach, 25% more damage | 40% more reach, 50% more damage |

## G · Double Deal

The team still chooses and records **one gift per room**. Each Double Deal contestant receives twice the normal benefit from that shared gift, whichever teammate collects it. Other contestants receive the normal benefit. Multiple gifts add their bonuses as usual.

| Gift | Normal increase | Double Deal increase |
| --- | --- | --- |
| Power | 20% weapon damage | 40% weapon damage |
| Overdrive | 6% fire rate | 12% fire rate |
| Hot Feet | 5% movement speed | 10% movement speed |
| Long Show | 12.5% special duration / Ringfall magazine capacity | 25% special duration / Ringfall magazine capacity |
| Cash Pull | 17.5 world units of pickup range | 35 world units of pickup range |

Long Show also extends time left on equipped, reserve, linked, and temporarily suspended normal specials. In Ringfall it grants the added magazine capacity as ammunition. The pause screen shows the local contestant's effective bonuses; run records retain the actual number of gifts collected.

## Verification and network compatibility

`tests/starting-perks.spec.mjs` covers selection, all weapon levels, timer and inventory boundaries, sponsor ownership, Ringfall ammunition, suspended loadouts, deaths and team continues, malformed inventories, and four native WebRTC seats with reconnection. `tests/menu-layout.spec.mjs` checks that the seventh card remains reachable on portrait and short landscape screens in Chromium, mobile Chromium and WebKit.

The network build is `bmbp-online-16-seven-perks-1`. All players must refresh to the same build. Snapshots carry each player's bounded inventory and upgrade levels; unlimited duration uses a finite stored timer so JSON transport never converts infinity to null.

Run the focused checks with `npx playwright test tests/starting-perks.spec.mjs tests/menu-layout.spec.mjs`, or run `npm test` for the production build, database checks and full browser suite.

Local verification on September 12, 2026 passed all 161 browser tests and 7 database checks. After the final plasma-pistol cadence, inventory validation, and packet-size adjustments, the 38 focused perk, network audit, delivery, and shipped-page Chromium checks passed again. Portrait and short-landscape screenshots were also reviewed. Embedded announcer recordings retain their original checksums.

The existing five synthetic four-player stress snapshots measured 31,360–41,116 UTF-8 bytes, below the 65,000-byte transport limit. Ordinary shots omit unnecessary level metadata. These fixed codec workloads do not measure live frame rate or every possible endgame inventory.
