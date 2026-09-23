import { BOUNDS } from '../../core/constants.js';
import { $ } from '../../core/dom.js';
import { rRescue, rWave } from './enemies.js';
import { rBurst, rLocal, rRing } from './render.js';
import { clamp, coop, dist, rnd } from '../../game/010-core.js';
import { setPhase, world } from '../../game/018-state.js';
import { audio } from '../../game/020-audio.js';
import { floatText } from '../../game/080-camera-combat-a.js';
import { clearWave } from '../../game/085-camera-combat-b.js';
import { damageEnemy, spawnPickup } from '../../game/090-pickups-damage.js';
import { arcadeInputBlocked } from '../../game/110-secrets-arcade-stage.js';
import { roomRecord } from '../../game/165-rooms-blueprints-b.js';
import { checkSecret } from '../../game/170-rooms-blueprints-2.js';
import { creditEnemy } from '../../game/190-combat-systems.js';
import { coopLiving } from '../../game/240-coop-base.js';
import { coopEvent } from '../../game/250-coop-net-1.js';
import { coopAction } from '../../game/265-coop-net-b.js';
import { addScore } from '../../game/290-coop-sim.js';
import { dv } from '../../game/415-dev-tools-b.js';
import { AX, AY } from '../../game/460-adaptive-geometry.js';
/**
 * @typedef {{ id: number, x: number, y: number, style: number, status: string, angle: number, turnT: number, captor: number,
 *   progress: number, walk: number, safeT: number }} RobotronHuman A person to rescue; status is alive, saved, converted, lost or missed.
 */
export function isRobotron() {
  return world.room === 'robotron';
}
export function rState() {
  return isRobotron() ? world.state.robotron : null;
}
export function rLiving(pl = world.p) {
  return coop.running ? coopLiving(pl) : pl.deadT <= 0 && pl.lives > 0 ? [pl] : [];
}
export function rActiveCount() {
  let n = 0;
  for (const e of world.enemies) if (!e.dead && !e.claimable && e.type !== 'rHulk' && e.type !== 'rElectrode') n++;
  return n;
}
/** @param {string} text */
export function rNotice(text, seconds = 3, pl = world.p) {
  const r = rState();
  if (!r) return;
  r.notice = text;
  r.noticeT = seconds;
  if (!coop.running || pl.pid === coop.myId) $('a11yStatus').textContent = text;
}
export function rInit(returning = false) {
  world.state.robotron = {
    stage: returning ? 'clear' : 'wave',
    wave: 1,
    time: 0,
    ready: 0,
    breakT: 0,
    humans: [],
    serial: 0,
    rescued: 0,
    lost: 0,
    missed: 0,
    converted: 0,
    recovered: 0,
    total: 0,
    chain: 0,
    bestChain: 0,
    waveSaved: 0,
    waveLost: 0,
    waveTotal: 0,
    history: [],
    emp: Math.min(dv('rob.empCap'), dv('rob.startEMP')),
    charge: 0,
    empCD: 0,
    empUsed: 0,
    overdrive: 0,
    supplyT: 12,
    notice: 'SAVE THE HUMANS / SURVIVE THE MACHINES',
    noticeT: 5,
    shotDown: 0,
  };
  rLocal.bits = [];
  rLocal.rings = [];
  if (returning) {
    const saved = roomRecord().rSummary;
    if (saved)
      Object.assign(world.state.robotron, JSON.parse(JSON.stringify(saved)), {
        stage: 'clear',
        humans: [],
        ready: 0,
        overdrive: 0,
      });
    else world.state.robotron.rescued = roomRecord().rSaved || 0;
    world.state.robotron.notice = 'HUMANITY SURVIVES / USE AN OPEN EXIT';
    world.state.robotron.noticeT = 12;
  }
}
export function rStart() {
  rInit();
  setPhase('combat');
  world.state.phaseT = 0;
  world.state.encounter = null;
  world.state.giftChosen = false;
  (coop.running ? coop.players : [world.p]).forEach((q, i) => {
    q.x = AX(480) + (i - 1.5) * 27;
    q.y = AY(290);
  });
  rWave(Number(dv('rob.startWave')));
}
export function rSafeSpot(radius = 12, avoidHumans = true, pl = world.p) {
  const players = rLiving(pl);
  let best = { x: AX(130), y: AY(120) },
    rating = -Infinity;
  for (let i = 0; i < 100; i++) {
    const v = {
      x: rnd(BOUNDS.l + radius + 8, BOUNDS.r - radius - 8),
      y: rnd(BOUNDS.t + radius + 8, BOUNDS.b - radius - 8),
    };
    let score = 500;
    for (const q of players) score = Math.min(score, dist(v, q) - dv('rob.safeRadius') - radius);
    for (const e of world.enemies) if (!e.dead) score = Math.min(score, dist(v, e) - e.r - radius - 8);
    if (avoidHumans)
      for (const h of rState()?.humans || [])
        if (h.status === 'alive') score = Math.min(score, dist(v, h) - radius - 28);
    if (score > rating) {
      rating = score;
      best = v;
    }
    if (score >= 0) return v;
  }
  return best;
}
/** @param {Enemy} e */
export function rRestore(e) {
  const r = rState(),
    h = r?.humans.find((/** @type {RobotronHuman} */ h) => h.id === e.rHuman && h.status === 'converted');
  if (!h) return;
  h.status = 'alive';
  h.x = e.x;
  h.y = e.y;
  h.safeT = 2.2;
  h.progress = 0;
  h.captor = 0;
  r.recovered++;
  e.rHuman = null;
  rBurst(h.x, h.y, '#afffdb', 0.7);
  floatText('HUMAN FREE', h.x, h.y - 23, '#aaffde', 1);
}
export function rEMP() {
  if (arcadeInputBlocked() || world.p.rollT > 0) return false;
  const r = rState();
  if (
    !r ||
    world.state.mode !== 'play' ||
    world.state.phase !== 'combat' ||
    r.stage !== 'wave' ||
    world.p.deadT > 0 ||
    world.p.lives <= 0 ||
    r.ready > 0
  )
    return false;
  if (coop.running && coop.role === 'client') {
    coopAction('robotronEMP');
    return true;
  }
  if (r.empCD > 0) return false;
  if (r.emp <= 0 && !dv('player.infiniteAbility')) {
    rNotice('SAVE ' + (dv('rob.rescuesPerEMP') - r.charge) + ' HUMANS TO CHARGE AN EMP', 2);
    return false;
  }
  if (!dv('player.infiniteAbility')) r.emp--;
  r.empCD = 0.6;
  r.empUsed++;
  world.enemyBullets = [];
  world.hazards = [];
  rRing(world.p.x, world.p.y, '#9efffb', 1000, 0.75, false);
  coopEvent('rEMP', { x: world.p.x, y: world.p.y });
  for (const e of [...world.enemies])
    if (!e.dead) {
      e.rStun = dv('rob.empStun');
      e.burnT = 0;
      if (e.type === 'rProg' && e.rHuman) {
        e.dead = true;
        creditEnemy(e);
        rRestore(e);
      } else if (e.type !== 'rHulk') damageEnemy(e, dv('rob.empDamage'), true, 'robotEMP');
    }
  for (const h of r.humans) {
    h.progress = 0;
    h.captor = 0;
  }
  rNotice('EMP / SHOTS CLEARED / MACHINES STOPPED', 2);
  world.state.shake = Math.max(world.state.shake, 3);
  audio.play('shield');
  return true;
}
export function rFinish() {
  const r = rState();
  if (!r || r.stage === 'clear') return;
  r.stage = 'clear';
  r.ready = 0;
  r.overdrive = 0;
  world.enemies = [];
  world.enemyBullets = [];
  world.hazards = [];
  roomRecord().rSaved = Math.max(roomRecord().rSaved || 0, r.rescued);
  roomRecord().rSummary = {
    wave: r.wave,
    rescued: r.rescued,
    lost: r.lost,
    missed: r.missed,
    total: r.total,
    converted: r.converted,
    recovered: r.recovered,
    empUsed: r.empUsed,
    history: r.history.slice(),
    bestChain: r.bestChain,
    shotDown: r.shotDown,
  };
  checkSecret();
  clearWave();
  rNotice('HUMANITY SURVIVES / ' + r.rescued + ' SAVED / TAKE ONE GIFT', 15);
  rRing(AX(480), AY(280), '#acfff3', 500, 1);
  audio.play('clear');
}
/** @param {number} dt */
export function rStep(dt) {
  const r = rState();
  if (!r || world.state.phase === 'transition') return;
  r.time += dt;
  r.noticeT = Math.max(0, r.noticeT - dt);
  r.empCD = Math.max(0, r.empCD - dt);
  r.overdrive = Math.max(0, r.overdrive - dt);
  if (world.state.phase !== 'combat' || r.stage === 'clear') return;
  r.ready = Math.max(0, r.ready - dt);
  // Rescue runs on the host once, outside the per-player movement loop.
  const live = rLiving();
  for (const h of r.humans) {
    if (h.status === 'converted' && !world.enemies.some((e) => !e.dead && e.rHuman === h.id)) {
      h.status = 'alive';
      h.safeT = 2.2;
      h.progress = 0;
      h.captor = 0;
      r.recovered++;
    }
    if (h.status !== 'alive') continue;
    h.safeT = Math.max(0, h.safeT - dt);
    const brain = h.captor
      ? world.enemies.find((e) => e.id === h.captor && !e.dead && e.rStun <= 0 && e.spawn <= 0)
      : null;
    if (!brain || dist(h, brain) > dv('rob.captureRange') + 5) {
      h.captor = 0;
      h.progress = Math.max(0, h.progress - dt * 2);
    }
    if (r.ready <= 0 && !dv('sim.freezeAI') && !dv('rob.freezeHumans')) {
      h.turnT -= dt;
      if (h.turnT <= 0) {
        h.turnT = rnd(0.6, 1.8);
        h.angle += rnd(-1.7, 1.7);
      }
      const speed = dv('rob.humanSpeed') * (h.captor ? 0.32 : 1);
      h.x += Math.cos(h.angle) * speed * dt;
      h.y += Math.sin(h.angle) * speed * dt;
      h.walk += dt * 6;
      if (h.x < AX(94) || h.x > AX(866)) {
        h.angle = Math.PI - h.angle;
        h.x = clamp(h.x, AX(94), AX(866));
      }
      if (h.y < AY(105) || h.y > AY(458)) {
        h.angle = -h.angle;
        h.y = clamp(h.y, AY(105), AY(458));
      }
    }
    for (const q of live)
      if (dist(h, q) < dv('rob.rescueRadius') + (q.vehicle ? 9 : 0)) {
        rRescue(h, q);
        break;
      }
  }
  if (!live.length) return;
  if (r.stage === 'rescue') {
    r.breakT = Math.max(0, r.breakT - dt);
    if (r.breakT <= 0) {
      for (const h of r.humans)
        if (h.status === 'alive') {
          h.status = 'missed';
          r.missed++;
        }
      r.history.push({ wave: r.wave, saved: r.waveSaved, lost: r.waveLost, total: r.waveTotal });
      if (dv('rob.loopWave')) rWave(r.wave);
      else if (r.wave >= 5) rFinish();
      else rWave(r.wave + 1);
    }
    return;
  }
  if (r.ready > 0) return;
  if (dv('spawn.supplies')) {
    r.supplyT -= dt;
    if (r.supplyT <= 0) {
      const q = live[0];
      spawnPickup(
        r.wave % 2 ? 'shield' : dv('room.robotron.gun'),
        clamp(q.x + 70, AX(130), AX(830)),
        clamp(q.y + 45, AY(125), AY(440)),
        20,
      );
      r.supplyT = dv('rob.supplyGap');
    }
  }
  if (rActiveCount() === 0) {
    r.stage = 'rescue';
    r.breakT = dv('rob.rescueWindow');
    world.enemyBullets = [];
    world.bullets = [];
    world.hazards = [];
    world.enemies = [];
    for (const q of live) q.invuln = Math.max(q.invuln, 0.8);
    addScore(dv('rob.waveBonus') * r.wave);
    rNotice('WAVE CLEAR / RESCUE THE REMAINING HUMANS', r.breakT);
    rRing(AX(480), AY(280), '#9fffda', 450, 0.65);
    audio.play('clear');
  }
}
// The room uses small, solid pixels, not the Geometry room's vector renderer.
/** @type {Record<string, string[]>} */
export const R_ART = {
  rGrunt: [
    '....yyyy....',
    '...yyyyyy...',
    '...ykkyky...',
    '....yyyy....',
    '.rrrrrrrrrr.',
    'rrrRRRRRRrrr',
    'yy.RRyyRR.yy',
    'yy.RRRRRR.yy',
    '...rrrrrr...',
    '...rr..rr...',
    '...rr..rr...',
    '..rr....rr..',
    '..rr....rr..',
    '..ww....ww..',
  ],
  rHulk: [
    '.....ffff.....',
    '....ffffff....',
    '....fkkfkf....',
    '.....ffff.....',
    '..gggggggggg..',
    '.ggGGGGGGGGgg.',
    'gggGGGggGGGggg',
    'gg.GGGggGGG.gg',
    'gg.GGGGGGGG.gg',
    'ff.gggggggg.ff',
    '...gggggggg...',
    '...ggg..ggg...',
    '...ggg..ggg...',
    '...ggg..ggg...',
    '..GGGG..GGGG..',
    '..kkkk..kkkk..',
  ],
  rBrain: [
    '....pppppp....',
    '..pPPpPPpPPp..',
    '.pPPppPPppPPp.',
    'pPPpPPppPPpPPp',
    'pPpPpPPpPpPPpp',
    'pPPpPPpPPppPPp',
    '.pPwwPPwwPPp..',
    '...ppPPPPpp...',
    '.....gggg.....',
    '...gGggggGg...',
    '...gGgkkgGg...',
    '....gggggg....',
    '....gg..gg....',
    '...gg....gg...',
    '...ww....ww...',
  ],
  rEnforcer: [
    '......y......',
    '.....yyy.....',
    '.....yyy.....',
    '....ywywy....',
    '....yykyy....',
    '...yyyyyyy...',
    '..yyyyyyyyy..',
    '.yyyyyyyyyyy.',
    '..kkkwwwkkk..',
    '....rrrrr....',
    '.....rrr.....',
    '......r......',
  ],
  rProg: [
    '....rrrr....',
    '...rffffr...',
    '...frkkff...',
    '....ffff....',
    '..rrrrrrrr..',
    '.rrrwwwwrrr.',
    'ff.rrkkrr.ff',
    'ff.rrrrrr.ff',
    '...rrrrrr...',
    '...yy..yy...',
    '...yy..yy...',
    '..yy....yy..',
    '..kk....kk..',
  ],
  rTank: [
    '..bbbbbbbb..',
    '.bBBBBBBBBb.',
    'bbBBwwwwBBbb',
    'bbBBkkkkBBbb',
    'bbBBwwwwBBbb',
    'bbBBBBBBBBbb',
    'bbBBBBBBBBbb',
    'kkbbbbbbbbkk',
    'kkkkkkkkkkkk',
    'kk..kkkk..kk',
  ],
};
