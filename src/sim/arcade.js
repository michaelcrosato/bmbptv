import { clamp, dist } from '../core/math.js';
import { activeRoom } from '../rooms/registry.js';
import { dv } from '../game/415-dev-tools-b.js';
import { updateDev } from '../game/450-dev-wrap.js';
import { clearInputs } from '../input/keys.js';
import { leaveVehicle, placeAtEntry } from '../net/dispatch.js';
import { coop } from '../net/state.js';
import { decal, explode } from './effects.js';
import { startWave } from './enemies.js';
import { GIFT_CHOICE_SECONDS, chooseSponsorGift, personalGifts } from './gifts.js';
import { setPhase, world } from './state.js';
import { coopLiving } from './team.js';
import { screenReaderSay } from '../ui/overlays.js';
import { pres } from '../ui/state.js';
/** @type {{ card: HTMLDivElement | null, lastCard: string, prompt: HTMLDivElement | null, stage: HTMLCanvasElement | null }} */
export const arcadeLocal = { card: null, lastCard: '', prompt: null, stage: null };
export const CONTESTANT_STAGE = Object.freeze({
  booths: Object.freeze([156, 372, 588, 804]),
  spawnY: 256,
  aisleY: 410,
  exitX: 1016,
  hold: 0.9,
  speed: 300,
  stagger: 0.09,
  duration: 4.6,
});
export function arcadeInputBlocked() {
  return !!world.state.roomBriefing || world.state.entrance?.active === true || (world.state.arcadeInputLock || 0) > 0;
}
export function arcadeBeginEntrance() {
  world.state.entrance = { active: true, t: 0 };
  setPhase('intro');
  world.state.phaseT = 0;
  world.state.banner = null;
  world.state.caption = 'CONTESTANT STAGE / Four booths. Down the aisle, then through the right door to the Money Pit.';
  world.state.captionT = 8;
  screenReaderSay(
    'Contestant stage. Four numbered booths. The contestants will run down from their booths and through the door on the right to begin.',
  );
  clearInputs();
  arcadePositionContestants(0);
}
/** @param {Player} q */
export function arcadeStageSlot(q) {
  return Number.isInteger(q.pid) ? clamp(/** @type {number} */ (q.pid), 0, 3) : 0;
}
/** @param {number} t */
export function arcadePositionContestants(t) {
  const team = coop.running ? coop.players.filter((q) => q.connected) : [world.p];
  const s = CONTESTANT_STAGE,
    down = s.aisleY - s.spawnY;
  for (const q of team) {
    const slot = arcadeStageSlot(q),
      elapsed = Math.max(0, t - s.hold - slot * s.stagger),
      distance = elapsed * s.speed;
    q.x = Math.min(s.exitX, s.booths[slot] + Math.max(0, distance - down));
    q.y = s.spawnY + Math.min(down, distance);
    q.aim = distance < down ? Math.PI / 2 : 0;
    q.moving = distance > 0 && q.x < s.exitX;
    q.walk = elapsed * 13;
    q.rollT = 0;
  }
}
/** @param {number} dt */
export function arcadeEntranceStep(dt) {
  const a = world.state.entrance;
  a.t += dt;
  world.state.phaseT = a.t;
  arcadePositionContestants(a.t);
  if (a.t >= CONTESTANT_STAGE.duration) {
    a.active = false;
    clearInputs();
    placeAtEntry(3);
    world.state.banner = null;
    startWave(0);
    pres.touchHintUntil = pres.clock + 6;
    world.state.arcadeInputLock = 0.15;
  }
}
/** @param {number} dt */
export function updateExpansionLocal(dt) {
  world.state.quipT = Math.max(0, world.state.quipT - dt);
  for (const gift of world.sponsorGifts) {
    gift.lock = Math.max(0, gift.lock - dt);
    if (gift.lock <= 0) {
      const collector = coop.running
        ? coopLiving().find((q) => q.pid === gift.owner && dist(gift, q) < 25)
        : world.p.deadT <= 0 && dist(gift, world.p) < 25
          ? world.p
          : null;
      if (collector) {
        if (coop.running) chooseSponsorGift(gift, collector);
        else chooseSponsorGift(gift);
        break;
      }
    }
  }
  for (const q of world.flames) {
    q.t -= dt;
    const ox = q.x,
      oy = q.y;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    if (!(activeRoom()?.visible?.({ x: ox, y: oy }, q) ?? true)) q.t = 0;
    q.vx *= 0.99;
    q.vy *= 0.99;
  }
  world.flames = world.flames.filter((q) => q.t > 0 && q.x > 56 && q.x < 904 && q.y > 63 && q.y < 493);
  for (const q of world.shotLines) q.t -= dt;
  world.shotLines = world.shotLines.filter((q) => q.t > 0);
  if (world.p.vehicle) {
    world.p.vehicle.flash = Math.max(0, world.p.vehicle.flash - dt);
    world.p.vehicle.hit = Math.max(0, world.p.vehicle.hit - dt);
    if (!dv('vehicle.freezeTimer')) world.p.vehicle.ttl = Math.max(0, world.p.vehicle.ttl - dt);
    if (world.p.vehicle.ttl <= 0) leaveVehicle(true);
  }
  for (const ride of world.abandonedRides) {
    if (!dv('vehicle.freezeTimer')) ride.ttl -= dt;
    if (ride.ttl <= 0 && ride.room === world.circuit.current) {
      explode(ride.x, ride.y, 46);
      decal(ride.x, ride.y, 1);
    }
  }
  world.abandonedRides = world.abandonedRides.filter((v) => v.ttl > 0);
}
// SHARED ARCADE PRESENTATION / v11
// Simulation state belongs to the host. The camera and pointer gestures are local.

/** @param {number} dt */
export function updateArcade(dt) {
  const playing = world.state.mode === 'play',
    before = world.state.phase;
  updateDev(dt);
  if (!playing || world.state.mode !== 'play' || (coop.running && coop.role === 'client')) return;
  if (
    before === 'intermission' &&
    world.state.phase === 'intermission' &&
    !world.state.giftChosen &&
    world.sponsorGifts.length
  ) {
    world.state.giftChoiceLeft = Math.max(0, (world.state.giftChoiceLeft ?? GIFT_CHOICE_SECONDS) - dt);
    if (world.state.giftChoiceLeft <= 1e-7) {
      // Resolve each unclaimed seat, including dead or disconnected contestants.
      for (const collector of coop.running ? coop.players : [world.p]) {
        const gift = personalGifts(collector)[0];
        if (gift) {
          gift.lock = 0;
          if (coop.running) chooseSponsorGift(gift, collector);
          else chooseSponsorGift(gift);
        }
      }
    }
  }
  activeRoom()?.arcadeTick?.(dt);
}
