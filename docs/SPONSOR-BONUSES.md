# Sponsor bonuses

After a combat room, each contestant receives three personal sponsor choices and takes one. The host rolls each option's tier using its owner's current Luck. Collecting a gift removes only that contestant's other options and grants only that contestant its benefit. After ten seconds, each contestant with an outstanding choice automatically receives their first option. The room's exit phase begins after the choices finish.

Bonuses stay with the contestant through deaths, room travel, reconnection and continues within the same run. A new run resets every total. Expand **Bonuses** beneath your money and lives to see your accumulated values; the pause screen also shows them.

## Tiers

All five tiers can occur from the first room. Each option has a tier number and matching text color, so its rarity is identifiable without relying on color alone.

| Tier | Text color | Chance at Luck 0 |
| --- | --- | --- |
| 1 | White | 65% |
| 2 | Green | 20% |
| 3 | Blue | 10% |
| 4 | Orange | 4% |
| 5 | Red | 1% |

| Bonus | Tier 1 | Tier 2 | Tier 3 | Tier 4 | Tier 5 |
| --- | --- | --- | --- | --- | --- |
| Damage | +10% | +15% | +25% | +40% | +60% |
| Fire Rate | +10% | +15% | +25% | +40% | +60% |
| Weapon Duration | +1.0s | +1.5s | +2.5s | +4.0s | +6.0s |
| Movement Speed | +10% | +15% | +25% | +40% | +60% |
| Prizes | +20% | +30% | +50% | +80% | +120% |
| Weapon Specialization | +10% | +15% | +25% | +40% | +60% |
| Luck | +5 | +10 | +15 | +25 | +40 |
| Item Pull Range | +20% | +30% | +50% | +75% | +100% |

Percentages add to the contestant's total, rather than multiplying successive gifts. A +10% Damage gift followed by +25% produces +35% damage. Weapon Duration adds seconds: +1.0s followed by +2.5s produces +3.5 seconds. Luck adds points and caps at 100.

Fire Rate increases shots per second, so +100% halves the firing interval. Prizes increases the value of prizes collected by that contestant. Co-op keeps its shared team score; a contestant's Prize bonus does not change the value of a teammate's collections. Item Pull Range covers prizes, weapons and powerups: +100% doubles the base range, while +200% triples it.

## Weapon specialization

The sponsor bonus is separate from the **Specialist** starting perk's duplicate-weapon levels. Accumulated specialization applies to these special weapons:

| Weapon | Effect of +X% specialization |
| --- | --- |
| Gatling Gun / Minigun | +X% fire rate and duration |
| Flamethrower | +X% range |
| Spread | X% chance per shot to add two pellets; each full 100% guarantees another pair |
| Rocket Launcher | +X% blast area of effect |
| Laser | +X% beam width |

For Spread, +60% gives a 60% chance of two extra pellets on each shot. +160% guarantees two extra pellets and gives a 60% chance of another pair. +200% guarantees four extra pellets. The roll belongs to the contestant firing that shot.

Rocket specialization increases blast area, so its radius scales by the square root of the area multiplier. For example, +100% doubles the area and increases the radius by about 41%.

## Luck probabilities

Luck changes future tier rolls for its owner. It does not reroll options already offered, and one contestant's Luck never changes another's odds.

| Accumulated Luck | Tier 1 | Tier 2 | Tier 3 | Tier 4 | Tier 5 |
| --- | --- | --- | --- | --- | --- |
| 0 | 65% | 20% | 10% | 4% | 1% |
| 1–10 | 55% | 30% | 10% | 4% | 1% |
| 11–25 | 40% | 40% | 15% | 4% | 1% |
| 26–45 | 25% | 50% | 20% | 4% | 1% |
| 46–70 | 20% | 45% | 25% | 8% | 2% |
| 71–98 | 15% | 40% | 30% | 12% | 3% |
| 99–100 | 5% | 20% | 50% | 20% | 5% |

The supplied ranges overlap at 99. The top range takes precedence, so Luck 99 uses the 99–100 probabilities and the preceding range ends at 98.

## Starting perks and persistence

**Double Deal** doubles only its owner's selected gift in ordinary rooms. For example, Tier 5 Damage gives that contestant +120%, and Tier 2 Weapon Duration gives +3 seconds. The displayed tier remains the rolled tier. Double Deal is disabled with the other starting perks in themed rooms and their linked secrets; gifts collected there grant their listed values. Previously earned bonuses remain active, including extra value already earned from Double Deal.

Weapon Duration extends the remaining time and maximum duration of equipped, reserve, linked and suspended special weapons. Duration seconds are added before Triple Threat halves the duration and before Minigun specialization multiplies it. Forever Armed does not expire in ordinary rooms. Death discards weapons but preserves the accumulated bonus for future pickups.

Ringfall uses ammunition instead of timed weapons. There, the accumulated duration bonus scales magazine capacity by `1 + bonus seconds / 7`, rounded to a whole round; collecting a duration gift also adds the newly gained capacity as ammunition. This remains personal to the recipient.

Gift ownership and accumulated bonuses belong to contestant seats in the host's authoritative game state. Reconnecting restores that contestant's current choices and totals rather than rolling new options or granting another reward. No account, leaderboard or cloud-record permission is needed to earn a sponsor bonus.
