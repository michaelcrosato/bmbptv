import { C, TAU } from '../core/constants.js';
import { clamp, dist, money, rnd } from '../core/math.js';
import { simRandom } from '../core/random.js';
import { gCollect } from '../rooms/gauntlet/player.js';
import { geoParticle } from '../rooms/geometry/render.js';
import { hCollect } from '../rooms/halo/player.js';
import { activeRoom } from '../rooms/registry.js';
import { WEAPONS } from '../content/weapons.js';
import { audio } from '../audio/audio.js';
import { recordBump } from '../game/280-records.js';
import { dv } from '../game/415-dev-tools-b.js';
import { addScore, useNuke } from '../net/dispatch.js';
import { coop } from '../net/state.js';
import { AX, AY } from './adaptive.js';
import { arcadeInputBlocked } from './arcade.js';
import { roomRecord } from './circuit.js';
import { floatText, spark } from './effects.js';
import { hostLine, pickHost } from './host.js';
import { bonusValue } from './perks.js';
import { grantInvulnerability } from './player.js';
import { PRIZE_PHASES, world } from './state.js';
import { pickupSpecialWeapon } from './weapons.js';
import { screenReaderSay } from '../ui/overlays.js';
/** @typedef {{ name: string, value: number, weight: number, rare?: boolean }} Prize Merchandise: display name, cash value, drop weight. */
/** @type {Record<string, Prize>} */
export const PRIZES = {
  toaster: { name: 'Toaster', value: 1000, weight: 22 },
  tv: { name: 'Color TV', value: 2500, weight: 12 },
  dvd: { name: 'DVD player', value: 1250, weight: 12 },
  phone: { name: 'Smart phone', value: 1800, weight: 8 },
  dishwasher: { name: 'Dishwasher', value: 2200, weight: 7 },
  fridge: { name: 'Fridge', value: 3000, weight: 6 },
  hotTub: { name: 'Hot tub', value: 7500, weight: 3 },
  mower: { name: 'Lawn mower', value: 2000, weight: 7 },
  couch: { name: 'Couch', value: 2800, weight: 9 },
  knives: { name: 'Steak knives', value: 750, weight: 13 },
  car: { name: 'Car', value: 20000, weight: 1, rare: true },
  gift: { name: 'Mystery prize', value: 5000, weight: 0 },
};
export function pickPrize(random = simRandom) {
  let roll = random() * 100;
  for (const [type, prize] of Object.entries(PRIZES)) {
    roll -= prize.weight;
    if (roll < 0) return type;
  }
  return 'toaster';
}
export function pickupRange(q = world.p) {
  return (
    (world.state.phase === 'jackpot' ? 210 : PRIZE_PHASES.includes(world.state.phase) ? 69 : 55) *
    (1 + bonusValue('magnet', q)) *
    dv('player.magnet')
  );
}
/** @param {number} value */
export function prizePayout(value, q = world.p) {
  return Math.round(value * (1 + bonusValue('prize', q)));
}
/**
 * @param {string} type
 * @param {number} x
 * @param {number} y
 * @returns {Thing}
 */
export function spawnPickup(type, x, y, ttl = 14) {
  const own = activeRoom()?.spawnPickup?.(type, x, y, ttl);
  if (own) return own;
  /** @type {Thing} */
  const item = {
    id: ++world.uid,
    type,
    x: clamp(x, AX(100), AX(861)),
    y: clamp(y, AY(103), AY(454)),
    t: ttl,
    max: ttl,
    bob: rnd(0, TAU),
    collected: false,
  };
  world.pickups.push(item);
  return item;
}
/** @param {string} type */
export function supply(type) {
  const a = rnd(0, TAU),
    d = rnd(75, 140);
  spawnPickup(
    type,
    clamp(world.p.x + Math.cos(a) * d, AX(150), AX(815)),
    clamp(world.p.y + Math.sin(a) * d, AY(135), AY(421)),
    17,
  );
}
/** @param {Thing} item A pickup. */
export function collect(item, pl = world.p) {
  if (arcadeInputBlocked()) return;
  if (gCollect(item, pl)) return;
  if (item.collected) return;
  // Do not consume an item during a pause, transition, or death animation.
  if (
    world.state.mode !== 'title' &&
    (world.state.mode !== 'play' || pl.deadT > 0 || pl.lives <= 0 || world.state.phase === 'transition')
  )
    return;
  if (hCollect(item, pl)) return;
  item.collected = true;
  const type = item.type;
  let value = 0,
    label = '',
    col = C.gold,
    powerup = false;
  recordBump('pickups', undefined, pl);
  if (world.state.mode === 'play' && pl.record && PRIZES[type]) {
    pl.record.prizes[type] = (pl.record.prizes[type] || 0) + 1;
    recordBump('prizeValue', prizePayout(PRIZES[type].value, pl), pl);
  }
  world.state.prizes++;
  if (world.circuit && world.state.mode === 'play') roomRecord().prizes++;
  if (WEAPONS[type]) {
    label = pickupSpecialWeapon(type, pl);
    col = WEAPONS[type].color;
    powerup = true;
    audio.play('power');
    world.state.captionT = 4;
  } else if (PRIZES[type]) {
    const prize = PRIZES[type];
    value = prizePayout(prize.value, pl);
    label = prize.name.toUpperCase() + '  ' + money(value);
    if (prize.rare) {
      col = C.pink;
      hostLine('bigPrizes', true);
    } else if (!hostLine(pickHost('prizes'))) audio.say('prize');
  } else
    switch (type) {
      case 'invulnerability': {
        const seconds = grantInvulnerability(pl);
        label = seconds > 0 ? 'INVULNERABLE / ' + seconds.toFixed(1) + 's' : 'INVULNERABILITY OFF';
        col = C.gold;
        powerup = true;
        audio.play('power');
        world.state.caption =
          seconds > 0
            ? 'Invulnerable for ' + seconds.toFixed(1) + ' seconds. Keep moving.'
            : 'Invulnerability duration is zero in Dev Mode.';
        world.state.captionT = 3;
        if (!coop.running || pl.pid === coop.myId) screenReaderSay(world.state.caption);
        break;
      }
      case 'shield':
        {
          const shieldSeconds = dv('player.shieldSeconds');
          pl.shield = Math.min(Math.max(20, shieldSeconds), Math.max(pl.shield, shieldSeconds));
        }
        label = 'SHIELD UP';
        col = C.cyan;
        powerup = true;
        audio.play('power');
        break;
      case 'nuke':
        useNuke(true, pl);
        label = 'BINGO!';
        col = C.cyan;
        break;
      case 'heart':
        pl.lives++;
        label = 'EXTRA LIFE';
        col = C.pink;
        powerup = true;
        audio.play('power');
        break;
      case 'geom':
        value = prizePayout(65, pl);
        col = '#a5ff75';
        break;
      case 'cash':
        value = prizePayout(500, pl);
        break;
      case 'gold':
        value = prizePayout(1500, pl);
        break;
    }
  if (powerup) audio.say('powerup', true);
  if (value) {
    addScore(value, pl);
    if (world.state.phase === 'bonus' || world.state.phase === 'secretBonus') world.state.bonusValue += value;
    audio.play('cash');
  }
  if (type !== 'geom') floatText(label || money(value), item.x, item.y - 14, col, label ? 1 : 2);
  if (type === 'geom') {
    for (let i = 0; i < 3; i++) geoParticle(item.x, item.y, rnd(-30, 30), rnd(-30, 30), col, 0.2, 0.8);
  } else spark(item.x, item.y, col, 8, 90);
  if (world.state.mode === 'title') world.state.prizes = 0;
}
export const GAUNTLET_PICKUPS = new Set(['gKey', 'gFood', 'gPotion', 'gChest']),
  G_RANGED = new Set(['gDemon', 'gSorcerer', 'gLobber']);
/** @param {number} dt */
export function updateItemsLocal(dt) {
  for (const item of world.pickups) {
    item.t -= dt;
    if (item.t <= 0) {
      item.collected = true;
      continue;
    }
    const d = dist(item, world.p),
      normalMagnet = pickupRange();
    if (d < normalMagnet && world.p.deadT <= 0 && (activeRoom()?.visible?.(item, world.p) ?? true)) {
      const speed = world.state.phase === 'jackpot' ? 420 : 285;
      const step = Math.min(d, speed * dt);
      item.x += ((world.p.x - item.x) / (d || 1)) * step;
      item.y += ((world.p.y - item.y) / (d || 1)) * step;
    }
    if (
      dist(item, world.p) < (world.p.vehicle ? 28 : 22) &&
      world.p.deadT <= 0 &&
      (activeRoom()?.visible?.(item, world.p) ?? true)
    )
      collect(item);
  }
  world.pickups = world.pickups.filter((i) => !i.collected);
}
