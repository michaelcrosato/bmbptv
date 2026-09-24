// The damage model (legacy hDamage, 5854): shields soak and break (plasma strips them, bullets barely scratch), a
// Jackal's shield covers only its front, Hunters are armoured except the back, precision rounds double on bare
// heads, melee triples from behind, needles build to a supercombine, and Silent Judgment changes phase at 2/3 and
// 1/3 health (no single hit skips a phase). The worked-out damage goes to the shared game as RING_RAW.
import {announce, damageEnemy, emit, floatText, sound, tune, type Enemy, type Sim, type Vec} from
  '../../../sim/sim-api.ts';
import {cos, norm, sin} from '../../../core/core-api.ts';
import {RING_FLOATS, RING_TEXT} from '../ringfall.data.ts';
import {RING_RAW, isRingFoe, ringFoe, ringRoom, type RingFoe} from '../ringfall-state.ts';
import {RING_TUNE} from '../ringfall-tuning.ts';
import {ringBurst, ringPulse} from '../field/ring-fx.ts';
import {ringBlast} from '../armory/ring-blast.ts';
import {ringDrop} from './ring-spawn.ts';

const BLASTS = ['blast', 'rocket', 'frag', 'sticky', 'supercombine', 'wipe', 'nuke', 'fuel'];
const PRECISE = ['rfElite', 'rfGrunt', 'rfStalker', 'rfSniper'];

// Hit enemy e for `dmg` of `kind` from `source` (a point; else the owning player).
export function ringDamage(s: Sim, e: Enemy, dmg: number, kind: string, owner: number, source: Vec | null = null,
  noDrop = false): void {
  if (!isRingFoe(e)) return;
  const r = ringRoom(s), f = ringFoe(e);
  if (e.dead || e.spawn > 0 || r.ready > 0 || f.phaseT > 0 || !Number.isFinite(dmg) || dmg <= 0) return;
  const src = source ?? s.w.players[owner] ?? e, n = norm(src.x - e.x, src.y - e.y);
  const front = n.x * cos(e.aim) + n.y * sin(e.aim), blast = BLASTS.includes(kind) || noDrop;
  f.reveal = 2.2;
  f.regenT = tune(s, RING_TUNE.enemyRegenDelay);
  if (kind === 'overcharge' && f.shield > 0) { overcharge(s, e, f); return; }
  if (f.shield > 0 && !blast && (e.type !== 'rfJackal' || (front > 0.15 && f.stun <= 0))) {
    shieldHit(s, e, f, dmg, kind, src);
    return;
  }
  let d = dmg * weakness(s, e, f, kind, front, blast);
  if (blast && f.shield > 0) d = blastThroughShield(s, e, f, d);
  if (kind === 'needle' && needled(s, e, f, owner)) return;
  if (e.type === 'rfZealot') {
    const hold = tune(s, RING_TUNE.holdBoss) && f.phase === 3 ? 0.01 : 0;
    d = Math.min(d, Math.max(0, e.hp - edge(e, f) - hold));
  }
  damageEnemy(s, e, d, {kind: RING_RAW, owner, noDrop});
  if (!e.dead) zealotPhase(s, e, f);
}

function overcharge(s: Sim, e: Enemy, f: RingFoe): void {
  emit(s, {k: 'fx', fx: 'damage', x: e.x, y: e.y, r: e.r, amount: f.shield, shield: true});
  f.shield = 0; f.stun = 0.8;
  ringRoom(s).stats.shieldBreaks++;
  ringBurst(s, e.x, e.y, '#99fa78', 1.5); ringPulse(s, e.x, e.y, '#b6f6ff', 42, 0.4);
  floatText(s, RING_FLOATS.shieldDown[0], e.x, e.y - 25, RING_FLOATS.shieldDown[1], 1);
  sound(s, 'shield');
}

function shieldHit(s: Sim, e: Enemy, f: RingFoe, dmg: number, kind: string, src: Vec): void {
  const before = f.shield;
  f.shield = Math.max(0, f.shield - dmg * (kind === 'plasma' ? tune(s, RING_TUNE.plasmaShield) :
    tune(s, RING_TUNE.kineticShield)));
  emit(s, {k: 'fx', fx: 'damage', x: e.x, y: e.y, r: e.r, amount: before - f.shield, shield: true});
  e.hit = 0.12;
  ringBurst(s, src.x + (e.x - src.x) * 0.93, src.y + (e.y - src.y) * 0.93, e.type === 'rfJackal' ? '#78e9ff' :
    '#a2bbff', 0.24);
  if (f.shield > 0) { sound(s, 'hit'); return; }
  f.stun = 0.55;
  ringRoom(s).stats.shieldBreaks++;
  ringBurst(s, e.x, e.y, '#b1e4ff', 1.3); ringPulse(s, e.x, e.y, '#a3ebff', 40, 0.45);
  floatText(s, RING_FLOATS.shieldBreak[0], e.x, e.y - 25, RING_FLOATS.shieldBreak[1], 1);
  sound(s, 'shield');
}

// Weak points and armour. A flank is counted once per hit (legacy counted melee back strikes on Hunters twice).
function weakness(s: Sim, e: Enemy, f: RingFoe, kind: string, front: number, blast: boolean): number {
  let m = 1, flank = false;
  if (e.type === 'rfHunter') {
    if (front < -0.2 || f.recover > 0) {
      m *= tune(s, RING_TUNE.hunterWeakness); flank = true;
      ringBurst(s, e.x - cos(e.aim) * 12, e.y - sin(e.aim) * 12, '#ffbd61', 0.4);
    } else m *= blast ? 0.6 : tune(s, RING_TUNE.hunterArmor);
  } else if (e.type === 'rfJackal' && front <= 0.15) { m *= 1.7; flank = true; }
  if (kind === 'precision' && f.shield <= 0 && PRECISE.includes(e.type)) m *= tune(s, RING_TUNE.precisionBonus);
  if (kind === 'melee' && front < -0.25) {
    m *= 3; flank = true;
    floatText(s, RING_FLOATS.back[0], e.x, e.y - 25, RING_FLOATS.back[1], 1);
  }
  if (flank) ringRoom(s).stats.flanks++;
  return m;
}

// Blasts press through shields: the shield eats up to 1.4 per point, and at least 30% always gets through.
function blastThroughShield(s: Sim, e: Enemy, f: RingFoe, d: number): number {
  const eaten = Math.min(f.shield, d * 1.4);
  f.shield -= eaten;
  if (f.shield <= 0) { ringRoom(s).stats.shieldBreaks++; ringPulse(s, e.x, e.y, '#9ddfff', 48, 0.4); }
  return Math.max(d * 0.3, d - eaten / 1.4);
}

// Needles stick; enough of them within the window detonate as a supercombine (the last needle's own damage is
// replaced by the blast).
function needled(s: Sim, e: Enemy, f: RingFoe, owner: number): boolean {
  f.nailT = tune(s, RING_TUNE.needleWindow);
  f.nails++;
  if (f.nails < tune(s, RING_TUNE.needleCount)) return false;
  f.nails = 0; f.nailT = 0;
  ringRoom(s).stats.supercombines++;
  floatText(s, RING_FLOATS.combine[0], e.x, e.y - 30, RING_FLOATS.combine[1], 1);
  ringBlast(s, e.x, e.y, 72, tune(s, RING_TUNE.needleBlast), 'supercombine', owner, false, false);
  return true;
}

// Silent Judgment's next phase threshold (0 in the last phase).
const edge = (e: Enemy, f: RingFoe): number => e.type === 'rfZealot' && f.phase < 3 ? e.maxHp * (3 - f.phase) / 3 : 0;

// Crossing a threshold: 1.7 s untouchable, a full shield, enemy fire cleared, and reinforcements.
function zealotPhase(s: Sim, e: Enemy, f: RingFoe): void {
  if (e.type !== 'rfZealot' || f.phase >= 3 || e.hp > edge(e, f) + 0.0001) return;
  ringZealotPhase(s, e, f.phase + 1);
  if (!ringRoom(s).spawnStopped) ringDrop(s, f.phase === 2 ? 170 : 790, 130, f.phase === 2 ? 'sniper' : 'sword');
}

export function ringZealotPhase(s: Sim, e: Enemy, phase: number): void {
  const r = ringRoom(s), f = ringFoe(e), text = phase === 2 ? RING_TEXT.phase2 : RING_TEXT.phase3;
  f.phase = phase; f.phaseT = 1.7; f.action = 'phase'; f.timer = 0; f.burst = 0; f.recover = 0;
  f.shield = f.shieldMax; f.reveal = 2.5; e.shootT = 1.8;
  for (const b of r.bolts) b.dead = true;
  for (const g of r.grenades) if (g.hostile) g.dead = true;
  r.bossPhase = phase;
  ringBurst(s, e.x, e.y, '#e6d68a', 2);
  announce(s, text[0], text[1], '', 2.2, text[2]);
  if (phase === 2) sound(s, 'shield');
}
