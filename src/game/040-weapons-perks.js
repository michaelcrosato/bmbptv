const WEAPONS = {
  minigun: { name: 'MINIGUN', color: '#f5eca0', rate: 0.042, damage: 1.12 },
  flame: { name: 'FLAME THROWER', color: '#ff9956', rate: 0.075, damage: 0.62, bossDamage: 0.95, burnDamage: 2.4 },
  blaster: { name: 'BLASTER', color: C.cyan, rate: 0.105, damage: 1 },
  spread: { name: 'SPREAD SHOT', color: C.gold, rate: 0.18, damage: 1 },
  rocket: { name: 'ROCKETS', color: '#ff9d62', rate: 0.24, damage: 5.5 },
  laser: { name: 'LASER', color: '#90e7fa', rate: 0.073, damage: 1.6 },
  rapid: { name: 'RAPID FIRE', color: C.pink, rate: 0.052, damage: 1 },
};
// Combat balance, revision 2. Assets and vehicle rules are unchanged.
// Starting perk revision: one run perk changes wipe, weapon inventory, or item pull behavior.
const TACTICAL_ROLL_SECONDS = 0.38,
  TACTICAL_ROLL_COOLDOWN = 3,
  TACTICAL_ROLL_SPEED = 560;
const STARTING_PERKS = {
  A: { name: 'Wipe Pocket', hint: 'Start with a stored wipe. Space uses it.' },
  B: { name: 'Two-Gun Act', hint: 'Carry a spare weapon. Space throws and swaps.' },
  C: { name: 'Pull', hint: 'Space collects nearby items. Recharges in 10 seconds.' },
  D: { name: 'Forever Armed', hint: 'Special weapons never expire. Starting perks are disabled in themed rooms.' },
  E: {
    name: 'Triple Threat',
    hint: 'Fire up to three distinct specials together, each with half duration. Duplicates refresh; a fourth replaces the oldest. Starting perks are disabled in themed rooms.',
  },
  F: {
    name: 'Specialist',
    hint: 'Collect your equipped special again to upgrade and refresh it. Three levels per weapon. Changing weapons starts at level 1.',
  },
  G: { name: 'Double Deal', hint: 'Every sponsor gift you collect gives you twice its usual stat benefit.' },
  H: {
    name: 'Tactical Roll',
    hint: 'Space / left trigger rolls in your movement direction, or toward your aim. Invulnerable while rolling. Recharges in 3 seconds.',
  },
};
function cleanStartingPerk(value) {
  return typeof value === 'string' && Object.hasOwn(STARTING_PERKS, value) ? value : 'A';
}
const CLEAR_IDLE_SECONDS = 8,
  CLEAR_IDLE_REPEAT_SECONDS = 12;
const BASE_WEAPON_SECONDS = 7;
const WEAPON_TIME_BOOST = 0.125;
// Lower shot frequency by 25%. Movement and warning times use normal game time.
const ENEMY_FIRE_SCALE = 0.75;
// Phase boundaries use fractions, so only health scales with the team size.
const HOUSE_PHASES = Object.freeze([
  { name: 'ARMORED', title: 'HOUSE SECURITY', hint: 'DODGE THE TWIN CANNONS', color: '#f4cf61' },
  {
    name: 'BREACHED',
    title: 'ARMOR BREACH',
    hint: 'MOVE BETWEEN THE SPIRAL SHOTS / AVOID THE MARKS',
    color: '#f29c79',
  },
  { name: 'MELTDOWN', title: 'CORE MELTDOWN', hint: 'DODGE THE RAM / USE THE GAPS IN THE PULSE', color: '#ff7188' },
]);
// Later phases halve warning lengths and double projectile cadence each time.
function houseTempo(b = world.boss) {
  return 2 ** (Math.max(1, Math.min(3, b?.phase || 1)) - 1);
}
function houseTell(key, seconds, b = world.boss) {
  return dv(key, seconds) / houseTempo(b);
}

const THEMED_ROOMS = new Set([
  'geometry',
  'gauntlet',
  'tilt',
  'robotron',
  'halo',
  'powder',
  'haunted',
  'paint',
  'drift',
  'train',
]);
function startingPerksEnabled(id = world.circuit?.current) {
  return !THEMED_ROOMS.has(id) && !THEMED_ROOMS.has(SECRETS[id]?.parent);
}
function selectedPerk(q = world.p) {
  return q === world.p ? world.state.perk : q?.perk;
}
function currentPerk(q = world.p) {
  return startingPerksEnabled() ? selectedPerk(q) : null;
}
// Gifts record the benefit at collection time. A disabled Double Deal cannot
// double a theme reward later, and bonuses already earned never disappear.
function boostStacks(id, q = world.p) {
  return (world.state.boosts[id] || 0) + (q.giftBonus?.[id] || 0);
}
function bonusValue(id, q = world.p) {
  const personal = Math.max(0, Number(q?.bonuses?.[id]) || 0);
  // Legacy stacks are only a developer tuning input. Collected gifts live on q.
  const legacy =
    { damage: 0.2, rate: 0.06, speed: 0.05, ammo: BASE_WEAPON_SECONDS * WEAPON_TIME_BOOST, magnet: 17.5 / 55 }[id] ??
    BOOSTS[id]?.tiers[0] ??
    0;
  const value = personal + legacy * ((world.state.boosts?.[id] || 0) + (q?.giftBonus?.[id] || 0));
  return id === 'luck' ? Math.min(100, value) : value;
}
function specializationScale(type, q = world.p) {
  return type === 'minigun' ? 1 + bonusValue('specialization', q) : 1;
}
function extraSpreadPellets(q = world.p) {
  const value = bonusValue('specialization', q),
    whole = Math.floor(value);
  return 2 * (whole + (simRandom() < value - whole ? 1 : 0));
}
function pickupRange(q = world.p) {
  return (
    (world.state.phase === 'jackpot' ? 210 : PRIZE_PHASES.includes(world.state.phase) ? 69 : 55) *
    (1 + bonusValue('magnet', q)) *
    dv('player.magnet')
  );
}
function prizePayout(value, q = world.p) {
  return Math.round(value * (1 + bonusValue('prize', q)));
}
function weaponDurationValue(
  type,
  q = world.p,
  linked = currentPerk(q) === 'E',
  ammo = bonusValue('ammo', q),
  specialization = bonusValue('specialization', q),
) {
  return (
    (dv('weapon.' + type + '.seconds', BASE_WEAPON_SECONDS) * dv('weapon.durationScale') + ammo) *
    (linked ? 0.5 : 1) *
    (type === 'minigun' ? 1 + specialization : 1)
  );
}
function grantGiftStat(id, tier = 1, q = world.p) {
  const amount = BOOSTS[id].tiers[tier - 1] * (currentPerk(q) === 'G' ? 2 : 1);
  q.bonuses ||= {};
  const before = q.bonuses[id] || 0;
  q.bonuses[id] = id === 'luck' ? Math.min(100, before + amount) : Math.round((before + amount) * 10000) / 10000;
  q.bonusCount = (q.bonusCount || 0) + 1;
  return q.bonuses[id] - before;
}
function themePerkTransition(from, id) {
  const enabled = startingPerksEnabled(id),
    wasEnabled = startingPerksEnabled(from);
  for (const q of coop.running ? coop.players : [world.p]) {
    if (!enabled) {
      if (wasEnabled && !q.themeOriginal)
        q.themeOriginal = Object.fromEntries(
          INK_INVENTORY_FIELDS.map((k) => [k, k === 'weaponSlots' ? (q[k] || []).map((slot) => ({ ...slot })) : q[k]]),
        );
      resetWeaponInventory('blaster', q);
      q.rollT = 0;
      q.pullT = 0;
      q.pullReadyT = 0;
      if (q === world.p) {
        world.state.pullT = 0;
        world.state.pullReadyT = 0;
      }
    } else if (!wasEnabled) {
      if (q.themeOriginal) Object.assign(q, q.themeOriginal);
      else resetWeaponInventory('blaster', q);
      q.themeOriginal = null;
    }
  }
}
function weaponTime(type = world.p?.weapon, q = world.p) {
  return devWeaponTime(type, q);
}
function specialistLevel(q = world.p, type = q.weapon) {
  return currentPerk(q) === 'F' && !q.vehicle && type !== 'blaster' ? clamp(q.weaponLevel || 1, 1, 3) : 1;
}
function syncTripleLoadout(q = world.p) {
  const slots = q.weaponSlots || [],
    first = slots[0];
  q.weapon = first?.type || 'blaster';
  q.weaponT = first?.t || 0;
  q.weaponMax = first?.max || BASE_WEAPON_SECONDS;
  if (slots.length && !q.vehicle) q.fireT = Math.min(...slots.map((slot) => slot.fireT));
}
function resetWeaponInventory(type = 'blaster', q = world.p) {
  q.weapon = type;
  q.weaponLevel = 1;
  q.weaponMax = weaponTime(type, q);
  q.weaponT = type === 'blaster' ? 0 : q.weaponMax;
  q.fireT = 0;
  q.storedWeapon = null;
  q.storedWeaponT = 0;
  q.storedWeaponMax = 0;
  q.weaponSlots = [];
  q.hOriginal = null;
  if (currentPerk(q) === 'E' && type !== 'blaster')
    q.weaponSlots.push({ type, t: q.weaponT, max: q.weaponMax, fireT: 0 });
}
function pickupSpecialWeapon(type) {
  const max = weaponTime(type),
    name = isPaint() ? inkWeaponName(type) : WEAPONS[type].name;
  if (currentPerk() === 'E') {
    const slots = world.p.weaponSlots || (world.p.weaponSlots = []);
    let slot = slots.find((q) => q.type === type);
    if (slot) {
      slot.t = slot.max = max;
    } else {
      if (slots.length === 3) slots.shift();
      slots.push({ type, t: max, max, fireT: 0 });
    }
    syncTripleLoadout();
    world.state.caption = name + ' / ' + slots.length + ' of 3 specials. Each lasts ' + max.toFixed(1) + ' seconds.';
    return name + (slot ? ' REFRESHED' : ' ADDED');
  }
  if (currentPerk() === 'B' && world.p.weapon !== 'blaster' && !world.p.storedWeapon) {
    world.p.storedWeapon = type;
    world.p.storedWeaponMax = max;
    world.p.storedWeaponT = max;
    world.state.caption = name + ' stored. Press Space to throw your equipped special and swap.';
    return name + ' STORED';
  }
  const level =
    currentPerk() === 'F' && world.p.weapon === type && world.p.weaponT > 0
      ? Math.min(3, (world.p.weaponLevel || 1) + 1)
      : 1;
  world.p.weapon = type;
  world.p.weaponLevel = level;
  world.p.weaponMax = max;
  world.p.weaponT = type === 'blaster' ? 0 : max;
  world.p.fireT = 0;
  const label = name + (currentPerk() === 'F' ? ' / LV ' + level : '');
  world.state.caption =
    currentPerk() === 'D'
      ? label + ' / No time limit.'
      : currentPerk() === 'F'
        ? label +
          ' / ' +
          max.toFixed(1) +
          ' seconds. ' +
          (level === 3 ? 'Maximum upgrade.' : 'Collect it again to upgrade.')
        : label + ' / ' + max.toFixed(1) + ' seconds.';
  return label;
}
function tickSpecialWeapons(dt) {
  const active = !world.p.vehicle && ['combat', 'boss', 'demo'].includes(world.state.phase),
    infinite = currentPerk() === 'D' || dv('player.infiniteWeapon');
  if (currentPerk() === 'E') {
    const before = world.p.weaponSlots?.length || 0;
    for (const slot of world.p.weaponSlots || []) {
      slot.fireT = Math.max(0, slot.fireT - dt);
      if (active && !infinite) slot.t = Math.max(0, slot.t - dt);
    }
    world.p.weaponSlots = (world.p.weaponSlots || []).filter((slot) => slot.t > 0);
    syncTripleLoadout();
    if (before && !world.p.weaponSlots.length) {
      world.p.fireT = 0;
      floatText(isPaint() ? 'SPLATTERSHOT' : 'BLASTER', world.p.x, world.p.y - 30, C.cyan, 1);
    }
    return;
  }
  if (world.p.weaponT <= 0 || !active || infinite) return;
  world.p.weaponT = Math.max(0, world.p.weaponT - dt);
  if (world.p.weaponT > 0) return;
  if (currentPerk() === 'B' && world.p.storedWeapon) {
    const next = world.p.storedWeapon,
      nextT = world.p.storedWeaponT,
      nextMax = world.p.storedWeaponMax || weaponTime(next);
    resetWeaponInventory(next);
    world.p.weaponT = nextT;
    world.p.weaponMax = nextMax;
    floatText(
      isPaint() ? inkWeaponName(next) : WEAPONS[next].name,
      world.p.x,
      world.p.y - 30,
      WEAPONS[next].color,
      1.2,
    );
    world.state.caption = (isPaint() ? inkWeaponName(next) : WEAPONS[next].name) + ' moved from inventory.';
    world.state.captionT = 2.5;
    updateHUD(true);
  } else {
    resetWeaponInventory();
    floatText(
      isPaint() ? 'SPLATTERSHOT' : isGauntlet() ? gHero().weapon : 'BLASTER',
      world.p.x,
      world.p.y - 30,
      isGauntlet() ? gHero().color : C.cyan,
      1,
    );
  }
}
function extendWeaponGift(q = world.p, inventory = q, suspended = false, delta = 1, bonus = 'ammo') {
  if (inventory === q)
    for (const key of ['themeOriginal', 'inkOriginal', 'hOriginal'])
      if (q[key]) extendWeaponGift(q, q[key], true, delta, bonus);
  const linked = (suspended ? selectedPerk(q) : currentPerk(q)) === 'E',
    ammo = bonusValue('ammo', q),
    specialization = bonusValue('specialization', q);
  const max = (type) => weaponDurationValue(type, q, linked, ammo, specialization);
  const extra = (type) =>
    max(type) -
    weaponDurationValue(
      type,
      q,
      linked,
      Math.max(0, ammo - (bonus === 'ammo' ? delta : 0)),
      Math.max(0, specialization - (bonus === 'specialization' ? delta : 0)),
    );
  if (linked && inventory.weaponSlots?.length) {
    for (const slot of inventory.weaponSlots) {
      slot.t += extra(slot.type);
      slot.max = max(slot.type);
    }
    const first = inventory.weaponSlots[0];
    inventory.weaponT = first.t;
    inventory.weaponMax = first.max;
  } else if (inventory.weaponT > 0) {
    inventory.weaponT += extra(inventory.weapon);
    inventory.weaponMax = max(inventory.weapon);
  }
  if (inventory.storedWeapon) {
    inventory.storedWeaponT += extra(inventory.storedWeapon);
    inventory.storedWeaponMax = max(inventory.storedWeapon);
  }
  if (inventory === q && q.hGuns && bonus === 'ammo')
    for (const gun of q.hGuns) {
      const capacity = hMagazine(gun, q),
        previous = hMagazine(gun, q, Math.max(0, ammo - delta));
      gun.ammo = Math.min(capacity, gun.ammo + capacity - previous);
    }
}
function bonusText(type, value) {
  return (
    '+' + (type === 'ammo' ? value.toFixed(1) + 's' : type === 'luck' ? value : Math.round(value * 10000) / 100 + '%')
  );
}
function giftDetail(type, q = world.p, tier = 1) {
  return bonusText(type, BOOSTS[type].tiers[tier - 1] * (currentPerk(q) === 'G' ? 2 : 1)) + ' ' + BOOSTS[type].name;
}
function specialWeaponLabel() {
  if (isPaint()) {
    if (currentPerk() === 'E' && world.p.weaponSlots?.length)
      return world.p.weaponSlots.map((slot) => inkWeaponName(slot.type) + ' ' + Math.ceil(slot.t) + 's').join(' + ');
    return (
      inkWeaponName(world.p.weapon) +
      (currentPerk() === 'F' ? ' LV ' + specialistLevel() : '') +
      (currentPerk() === 'D' ? ' ∞' : world.p.weapon === 'blaster' ? '' : ' ' + Math.ceil(world.p.weaponT) + 's') +
      (currentPerk() === 'B' && world.p.storedWeapon ? ' / ' + inkWeaponName(world.p.storedWeapon) + ' STORED' : '')
    );
  }
  if (currentPerk() === 'E' && world.p.weaponSlots?.length)
    return world.p.weaponSlots
      .map(
        (slot) =>
          ({ minigun: 'MINIGUN', flame: 'FLAME', spread: 'SPREAD', rocket: 'ROCKETS', laser: 'LASER', rapid: 'RAPID' })[
            slot.type
          ] +
          ' ' +
          Math.ceil(slot.t) +
          's',
      )
      .join(' + ');
  return world.p.weapon === 'blaster'
    ? isGauntlet()
      ? gHero().weapon
      : isRobotron()
        ? 'PULSE RIFLE'
        : 'BLASTER'
    : WEAPONS[world.p.weapon].name +
        (currentPerk() === 'F' ? ' LV ' + specialistLevel() : '') +
        (currentPerk() === 'D' ? ' ∞' : world.p.weaponT > 0 ? ' ' + Math.ceil(world.p.weaponT) + 's' : '');
}
function playerMuzzle() {
  return { x: world.p.x, y: world.p.y };
}
function aimFromPlayer(x, y) {
  const o = playerMuzzle();
  return Math.atan2(y - o.y, x - o.x);
}
