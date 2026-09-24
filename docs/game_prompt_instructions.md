# Game Design Prompt Instructions

## 1. Core Gameplay Changes

### Health and Damage

- Replace the current **lives** system with **Health Points (HP)**.
- A normal hit removes **1 HP**.
- After a player is hit, that player gets **3 seconds of invincibility**.
- A player dies when their HP reaches **0**.

### Death and Reviving

- When a player dies, their body stays on the ground.
- Another contestant can revive the dead contestant by standing on the body for **5 seconds**.
- After a successful revive:
  - The revived contestant gets **3 seconds of invincibility**.
  - The contestant who performed the revive also gets **3 seconds of invincibility**.

### Vehicles

- The default vehicle riding duration must be much shorter.
- Default vehicle duration: **20 seconds**.

### Negative Pull Range

- Negative Pull Range must not pull an item toward the player.
- Instead, it must push the item away very slowly while the player runs toward it.

---

## 2. Contestant Selection

- Allow the player to select an existing contestant or create a new contestant.
- Support up to **3 contestant slots**.

---

## 3. Starting Contestant

All upgrades can be purchased with **Prize Money** earned from previous playthroughs.

### Initial Rules

- All sliders between paired stats are **greyed out and disabled** at first.
- Spawn weapon: **Handgun**

### Starting Stats

| Left Stat | Starting Value | Slider | Right Stat | Starting Value |
|---|---:|:---:|---|---:|
| Health | 3 HP | Disabled | Prize Bonus | 0% |
| Damage Bonus | 0% | Disabled | Fire Rate Bonus | 0% |
| Weapon Duration | 0 | Disabled | Weapon Specialization Bonus | 0% |
| Movement Speed Bonus | 0% | Disabled | Pull Range Bonus | 0% |
| RRRR (Room Reward Re-Roll) | 0 | Disabled | Luck | 0 |

### Other Starting Upgrades

| Upgrade | Starting Value |
|---|---:|
| Perk Slots | 0 |
| Perk Points | 0 |
| Challenge Card Slots | 0 |
| Discount | 0% |

---

## 4. Room Reward Re-Roll (RRRR)

**RRRR** means **Room Reward Re-Roll**.

- Add the RRRR option near the **bottom-right of the room**.
- The contestant can walk onto this option to re-roll the room rewards.
- The available number of re-rolls is controlled by the contestant's RRRR stat.

---

## 5. Veteran Contestant

The Veteran Contestant is for testing.

### Veteran Rules

- All upgrades are unlocked.
- Spawn weapons:
  - Handgun
  - Shotgun
  - SMG
  - Rifle

---

# 6. Paired Stat Upgrade System

For each paired stat:

1. The left and right stats can each reach **Level 3** independently.
2. When **both stats reach Level 3**, the slider between them becomes available.
3. Additional upgrades improve both sides and increase the slider range.
4. Moving the slider toward one stat increases that stat but reduces the opposing stat.

---

## 6.1 Health vs. Prize Bonus

### Base Through Level 3

| Upgrade State | Health | Prize Bonus |
|---|---:|---:|
| Base | 3 HP | 0% |
| Upgrade 1 | 4 HP | +25% |
| Upgrade 2 | 5 HP | +50% |
| Upgrade 3 | 6 HP | +75% |

After both stats reach Level 3, unlock the slider.

### 4th Upgrade

Available values:

- **Health:** 3 HP, 4 HP, 5 HP, 6 HP, 7 HP
- **Prize Bonus:** 0%, +25%, +50%, +75%, +125%

Slider extremes:

- At **7 HP**, Prize Bonus becomes **+25%**.
- At **+125% Prize Bonus**, Health becomes **4 HP**.

### 5th Upgrade

Available values:

- **Health:** 2 HP, 3 HP, 4 HP, 5 HP, 6 HP, 7 HP, 8 HP
- **Prize Bonus:** -33%, 0%, +25%, +50%, +75%, +125%, +175%

Slider extremes:

- At **8 HP**, Prize Bonus becomes **-33%**.
- At **+175% Prize Bonus**, Health becomes **2 HP**.

### 6th Upgrade

Available values:

- **Health:** 1 HP, 2 HP, 3 HP, 4 HP, 5 HP, 6 HP, 7 HP, 8 HP, 10 HP
- **Prize Bonus:** -66%, -33%, 0%, +25%, +50%, +75%, +125%, +175%, +250%

Slider extremes:

- At **10 HP**, Prize Bonus becomes **-66%**.
- At **+250% Prize Bonus**, Health becomes **1 HP**.

---

## 6.2 Damage Bonus vs. Fire Rate Bonus

### Base Through Level 3

| Upgrade State | Damage Bonus | Fire Rate Bonus |
|---|---:|---:|
| Base | 0% | 0% |
| Upgrade 1 | +10% | +10% |
| Upgrade 2 | +20% | +20% |
| Upgrade 3 | +30% | +30% |

After both stats reach Level 3, unlock the slider.

### 4th Upgrade

Available values:

- **Damage Bonus:** 0%, +10%, +20%, +30%, +40%
- **Fire Rate Bonus:** 0%, +10%, +20%, +30%, +40%

Slider extremes:

- At **+40% Damage Bonus**, Fire Rate Bonus becomes **+10%**.
- At **+40% Fire Rate Bonus**, Damage Bonus becomes **+10%**.

### 5th Upgrade

Available values:

- **Damage Bonus:** -20%, 0%, +10%, +20%, +30%, +40%, +55%
- **Fire Rate Bonus:** -15%, 0%, +10%, +20%, +30%, +40%, +55%

Slider behavior from the source text:

- At **+55% Damage Bonus**, Fire Rate Bonus becomes **-20%**.
- At **+55% Fire Rate Bonus**, Damage Bonus becomes **-20%**.

> **Value check needed:** The available Fire Rate values list starts at **-15%**, but the slider rule uses **-20%**. (use -20%)

### 6th Upgrade

Available values:

- **Damage Bonus:** -40%, -20%, 0%, +10%, +20%, +30%, +40%, +55%, +75%
- **Fire Rate Bonus:** -45%, -20%, 0%, +10%, +20%, +30%, +40%, +55%, +75%

Slider behavior from the source text:

- At **+75% Damage Bonus**, Fire Rate Bonus becomes **-40%**.
- At **+75% Fire Rate Bonus**, Damage Bonus becomes **-40%**.

> **Value check needed:** The Fire Rate list contains **-45%** and **-20%**, but not **-40%**.

---

## 6.3 Weapon Duration vs. Weapon Specialization Bonus

### Base Through Level 3

| Upgrade State | Weapon Duration | Weapon Specialization Bonus |
|---|---:|---:|
| Base | +0 s | 0% |
| Upgrade 1 | +1 s | +15% |
| Upgrade 2 | +2 s | +30% |
| Upgrade 3 | +3 s | +45% |

After both stats reach Level 3, unlock the slider.

### 4th Upgrade

Available values:

- **Weapon Duration:** +0 s, +1 s, +2 s, +3 s, +4 s
- **Weapon Specialization Bonus:** 0%, +15%, +30%, +45%, +60%

Slider extremes:

- At **+4 s Weapon Duration**, Weapon Specialization Bonus becomes **+15%**.
- At **+60% Weapon Specialization Bonus**, Weapon Duration becomes **+1 s**.

### 5th Upgrade

Available values:

- **Weapon Duration:** -1 s, +0 s, +1 s, +2 s, +3 s, +4 s, +5 s
- **Weapon Specialization Bonus:** -20%, 0%, +15%, +30%, +45%, +60%, +80%

Slider extremes:

- At **+5 s Weapon Duration**, Weapon Specialization Bonus becomes **-20%**.
- At **+80% Weapon Specialization Bonus**, Weapon Duration becomes **-1 s**.

### 6th Upgrade

Available values:

- **Weapon Duration:** -3 s, -1 s, +0 s, +1 s, +2 s, +3 s, +4 s, +5 s, +6 s
- **Weapon Specialization Bonus:** -45%, -20%, 0%, +15%, +30%, +45%, +60%, +80%, +110%

Slider extremes:

- At **+6 s Weapon Duration**, Weapon Specialization Bonus becomes **-45%**.
- At **+110% Weapon Specialization Bonus**, Weapon Duration becomes **-3 s**.

---

## 6.4 Movement Speed Bonus vs. Pull Range Bonus

### Base Through Level 3

| Upgrade State | Movement Speed Bonus | Pull Range Bonus |
|---|---:|---:|
| Base | 0% | 0% |
| Upgrade 1 | +10% | +33% |
| Upgrade 2 | +20% | +66% |
| Upgrade 3 | +30% | +100% |

After both stats reach Level 3, unlock the slider.

### 4th Upgrade

Available values:

- **Movement Speed Bonus:** 0%, +10%, +20%, +30%, +40%
- **Pull Range Bonus:** 0%, +33%, +66%, +100%, +133%

Slider extremes:

- At **+40% Movement Speed**, Pull Range Bonus becomes **+33%**.
- At **+133% Pull Range Bonus**, Movement Speed Bonus becomes **+10%**.

### 5th Upgrade

Available values:

- **Movement Speed Bonus:** -15%, 0%, +10%, +20%, +30%, +40%, +55%
- **Pull Range Bonus:** -10%, 0%, +33%, +66%, +100%, +133%, +175%

Slider extremes:

- At **+55% Movement Speed**, Pull Range Bonus becomes **-10%**.
- At **+175% Pull Range Bonus**, Movement Speed Bonus becomes **-15%**.

### 6th Upgrade

Available values:

- **Movement Speed Bonus:** -35%, -15%, 0%, +10%, +20%, +30%, +40%, +55%, +75%
- **Pull Range Bonus:** -25%, -10%, 0%, +33%, +66%, +100%, +133%, +175%, +250%

Slider extremes:

- At **+75% Movement Speed**, Pull Range Bonus becomes **-25%**.
- At **+250% Pull Range Bonus**, Movement Speed Bonus becomes **-35%**.

---

## 6.5 RRRR vs. Luck

### Base Through Level 3

| Upgrade State | RRRR | Luck |
|---|---:|---:|
| Base | 0 | 0 |
| Upgrade 1 | 1 | 5 |
| Upgrade 2 | 2 | 10 |
| Upgrade 3 | 3 | 15 |

After both stats reach Level 3, unlock the slider.

### 4th Upgrade

Available values:

- **RRRR:** 0, 1, 2, 3, 4
- **Luck:** 0, 5, 10, 15, 20

Slider extremes:

- At **RRRR 4**, Luck becomes **10**.
- At **Luck 20**, RRRR becomes **2**.

### 5th Upgrade

Available values:

- **RRRR:** 0, 1, 2, 3, 4, 5
- **Luck:** 0, 5, 10, 15, 20, 25

Slider extremes:

- At **RRRR 5**, Luck becomes **5**.
- At **Luck 25**, RRRR becomes **1**.

### 6th Upgrade

> The source text labels this as another **5th Upgrade**. It is formatted here as the likely 6th Upgrade. (correct)

Available values:

- **RRRR:** 0, 1, 2, 3, 4, 5, 6
- **Luck:** 0, 5, 10, 15, 20, 25, 30

Slider extremes:

- At **RRRR 6**, Luck becomes **0**.
- At **Luck 30**, RRRR becomes **0**.

---

# 7. Independent Contestant Upgrades

These upgrades are not shown as paired slider stats.

| Upgrade | Available Values |
|---|---|
| Perk Slots | 0, 1, 2, 3, 4, 5 |
| Perk Points | 0, 25, 50, 100, 125, 150, 175 |
| Challenge Card Slots | 0, 1 |
| Discount | 0%, +5%, +10%, +15%, +20%, +30%, +40%, +50% |

---

# 8. Challenge Cards

## General Rules

- Challenge Card awards, stat bonuses, and penalties affect **all players in Co-op**.
- Only **one copy of each Challenge Card** can be selected.
- All Challenge Cards can be purchased with Prize Money earned from previous playthroughs.
- For testing, all Challenge Cards are unlocked for the Veteran Contestant.

## Prize Box

Award one random unlock after either of these conditions:

- Completely finish a game.
- Complete an **S-Rank run**.

The random unlock can be one of these:

- Perk
- Character upgrade
- Challenge Card

---

## Challenge Card List

### Bingo Was His Name-O

- Double the Bingo spawn rate.
- Increase Bingo radius by **25%**.
- Prize Bonus: **-50%**

### I'm Too Young for Bingo

- No Bingos spawn.
- Prize Bonus: **+75%**

### I'm Invincible!

- Double the Invincible power-up spawn rate.
- Increase Invincible power-up duration by **25%**.
- Prize Bonus: **-50%**

### I Am NOT Invincible!

- No Invincibility power-ups spawn.
- Prize Bonus: **+75%**

### Let's Get Ready to Rumble!

- Health: **+3 HP**

### Tough Crowd

- Require **2x the normal Score** to earn extra HP.
- Damage Bonus: **+25%**
- Fire Rate Bonus: **+25%**

### Stick in the Mud

- Movement Speed: **-33%**
- Prize Bonus: **+100%**

### Volatile Environment

- Double all damage dealt by everything.
- This also doubles damage dealt to contestants.
- Normal incoming damage becomes **2 HP per hit**.
- Prize Bonus: **+100%**

### What Are We Supposed to Use, Harsh Language?

- No weapon power-ups spawn.
- Damage Bonus: **+50%**
- Fire Rate Bonus: **+50%**
- Prize Bonus: **+200%**

### Shady Vendors

- Weapon pickup duration: **-3 seconds**
- Prize Bonus: **+75%**

### Locked and Loaded

- Weapon pickup duration: **+5 seconds**
- Prize Bonus: **-50%**

### Healing Factor

- Gain **+1 HP** after each room is completed.
- Prize Bonus: **-25%**

### Coherency

When contestants are close to each other, within approximately **1/4 of the screen range**:

- Fire Rate Bonus: **+25%**
- Damage Bonus: **+25%**
- Weapon Duration: **+2.5 seconds**
- Apply these bonuses for each other contestant that is close enough.

Add a visual cue or glow to show which contestants are receiving the Coherency bonus.

When a contestant is out of Coherency range:

- Fire Rate: **-25%**
- Damage: **-25%**
- Weapon Duration: **-2.5 seconds**

Prize Bonus: **+50%**

### You Dropped Something

- Enemies give a small cash reward for each hit.
- Damage: **-60%**

### Contestants! Roll Out!

- At the start of each new room, provide **one vehicle per contestant**.
- Prize Bonus: **-50%**

### Roided-Up Baddies

- Enemy Health: **+100%**
- Prize Bonus: **+100%**

### Faster Enemies

- Enemy Movement Speed: **+33%**
- Prize Bonus: **+100**

> **Value check needed:** The source text says `+100 Prize Bonus` without a percent sign.

### Down but Not Out

- Reviving a contestant takes **2.5 seconds** instead of 5 seconds.

### We Pissed Them Off

- Double the enemy count in each room.
- Prize Bonus: **+100%**

### Garage Sale Weapons

- Weapons and special weapon power-ups have a **1% jam chance per shot**.
- When a weapon jams, the player must press **any button 3 times** before the weapon can fire again.
- Prize Bonus: **+100%**

### Toys R Us

- Double the weapon pickup spawn rate.
- Prize Bonus: **-50%**

---

# 9. Values That Need Confirmation

The original Discord text contains a few value conflicts. These were not silently changed.

1. **Damage / Fire Rate, 5th Upgrade**
   - Fire Rate values include **-15%**.
   - The slider rule says Fire Rate becomes **-20%** at the Damage extreme. (this is the correct one)

2. **Damage / Fire Rate, 6th Upgrade**
   - Fire Rate values include **-45%** and **-20%**.
   - The slider rule says Fire Rate becomes **-40%** at the Damage extreme. (correct)

3. **RRRR / Luck**
   - The source labels both of the final two tiers as **5th Upgrade**.
   - The final tier is formatted as **6th Upgrade** in this document. (correct)

4. **Faster Enemies Challenge Card**
   - The source says **+100 Prize Bonus**.
   - Confirm whether this means **+100% Prize Bonus**. (this)
