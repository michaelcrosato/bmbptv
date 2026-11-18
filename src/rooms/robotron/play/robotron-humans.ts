// The humans: wandering, Brain capture and conversion, rescue by touch (cash, the EMP charge and overdrive), and
// freeing a converted human when its Prog is destroyed.
import {clamp, cos, dist, lineRef, PI, sin} from '../../../core/core-api.ts';
import {
  addScore, floatText, isAlive, playerRoom, randRange, roomRecord, say, sound, tune, type Enemy, type Player, type Sim,
} from '../../../sim/sim-api.ts';
import {robBurst, robNotice, robRing, robSpawn} from './robotron-arena.ts';
import {ROB_FULL_BONUS, ROB_FX, ROB_HUMAN_BOX} from '../robotron.data.ts';
import {robEnemy, type RobHuman, type RobotronPlayer, type RobotronState} from './robotron-state.ts';
import {ROB_KEYS, ROB_SHARED} from '../robotron-tuning.ts';

// One step of every human: freeing orphaned conversions, capture decay, wandering and rescue by any living player.
export function robStepHumans(s: Sim, r: RobotronState, live: readonly Player[]): void {
  const dt = s.dt, range = tune(s, ROB_KEYS.captureRange), reach = tune(s, ROB_KEYS.rescueRadius);
  const walks = r.ready <= 0 && !tune(s, ROB_SHARED.freezeAI) && !tune(s, ROB_KEYS.freezeHumans);
  for (const h of r.humans) {
    if (h.status === 'converted' && !s.w.enemies.some(e => !e.dead && robEnemy(e).human === h.id)) {
      freeHuman(r, h, h.x, h.y);
    }
    if (h.status !== 'alive') continue;
    h.safeT = Math.max(0, h.safeT - dt);
    const brain = h.captor ? s.w.enemies.find(e => e.id === h.captor && !e.dead) : undefined;
    if (!brain || robEnemy(brain).stun > 0 || brain.spawn > 0 || dist(h, brain) > range + 5) {
      h.captor = 0;
      h.progress = Math.max(0, h.progress - dt * 2);
    }
    if (walks) wander(s, h, dt);
    for (const q of live) {
      if (dist(h, q) < reach + (q.vehicle ? 9 : 0)) { robRescue(s, r, h, q); break; }
    }
  }
}

function wander(s: Sim, h: RobHuman, dt: number): void {
  h.turnT -= dt;
  if (h.turnT <= 0) {
    h.turnT = randRange(s, 'robotron-humans', 0.6, 1.8);
    h.angle += randRange(s, 'robotron-humans', -1.7, 1.7);
  }
  const speed = tune(s, ROB_KEYS.humanSpeed) * (h.captor ? 0.32 : 1), b = ROB_HUMAN_BOX;
  h.x += cos(h.angle) * speed * dt;
  h.y += sin(h.angle) * speed * dt;
  h.walk += dt * 6;
  if (h.x < b.l || h.x > b.r) { h.angle = PI - h.angle; h.x = clamp(h.x, b.l, b.r); }
  if (h.y < b.t || h.y > b.b) { h.angle = -h.angle; h.y = clamp(h.y, b.t, b.b); }
}

function freeHuman(r: RobotronState, h: RobHuman, x: number, y: number): void {
  h.status = 'alive';
  h.x = clamp(x, ROB_HUMAN_BOX.l, ROB_HUMAN_BOX.r);
  h.y = clamp(y, ROB_HUMAN_BOX.t, ROB_HUMAN_BOX.b);
  h.safeT = 2.2;
  h.progress = 0;
  h.captor = 0;
  r.recovered++;
}

// Player q touches human h: escalating cash (x1..x5 in a chain), an EMP charge every few rescues, and overdrive.
export function robRescue(s: Sim, r: RobotronState, h: RobHuman, q: Player): boolean {
  if (h.status !== 'alive' || !isAlive(q)) return false;
  h.status = 'saved';
  h.captor = 0;
  h.progress = 0;
  r.rescued++;
  r.waveSaved++;
  r.chain++;
  r.bestChain = Math.max(r.bestChain, r.chain);
  const base = tune(s, ROB_KEYS.rescueValue), value = base * Math.min(r.chain, 5);
  addScore(s, value, q.pid);
  const own = playerRoom<RobotronPlayer | null>(q), rec = roomRecord(s, 'robotron');
  if (own) own.rescues++;
  rec.extra.rSaved = (rec.extra.rSaved ?? 0) + 1;
  r.charge++;
  if (r.charge >= tune(s, ROB_KEYS.rescuesPerEMP)) chargeEMP(s, r, q);
  else {
    const next = Math.floor(base * Math.min(r.chain + 1, 5));
    robNotice(s, r, lineRef('room.robotron.saved_notice', {value: Math.floor(value), next}), 2.1);
  }
  robBurst(s, r, h.x, h.y, ROB_FX.rescue, 1.2);
  robRing(s, h.x, h.y, ROB_FX.rescue, 75, 0.5);
  floatText(s, lineRef('room.robotron.saved_float', {value: Math.floor(value)}), h.x, h.y - 23, ROB_FX.savedText, 1.1);
  sound(s, 'cash');
  if (r.chain === 5) say(s, 'loveIt');
  return true;
}

// A full charge: one more EMP (or cash when the stock is already full) and a short overdrive for every gun.
function chargeEMP(s: Sim, r: RobotronState, q: Player): void {
  r.charge = 0;
  const cap = tune(s, ROB_KEYS.empCap), full = r.emp >= cap;
  if (full) addScore(s, ROB_FULL_BONUS, q.pid);
  r.emp = Math.min(cap, r.emp + 1);
  r.overdrive = tune(s, ROB_KEYS.overdriveSeconds);
  robNotice(s, r, full ? lineRef('room.robotron.full', {bonus: ROB_FULL_BONUS}) : lineRef('room.robotron.charged'), 3);
  sound(s, 'power');
  say(s, 'powerup');
}

// A Brain finishes converting h: the human becomes a Prog (kill it to free them). A full arena retries shortly.
export function robConvert(s: Sim, r: RobotronState, h: RobHuman, brain: Enemy): boolean {
  if (h.status !== 'alive') return false;
  const prog = robSpawn(s, r, 'rProg', {x: h.x, y: h.y}, 0.7);
  if (!prog) { h.progress = 0.95; return false; }
  robEnemy(prog).human = h.id;
  h.status = 'converted';
  h.captor = 0;
  h.progress = 0;
  r.converted++;
  r.waveConverted++;
  robEnemy(brain).target = 0;
  robBurst(s, r, h.x, h.y, ROB_FX.convert, 1.3);
  robRing(s, h.x, h.y, ROB_FX.convert, 55, 0.4);
  robNotice(s, r, lineRef('room.robotron.converted'), 3);
  sound(s, 'warning');
  return true;
}

// A Prog is destroyed: its human walks free where it fell.
export function robRestore(s: Sim, r: RobotronState, prog: Enemy): void {
  const m = robEnemy(prog), h = r.humans.find(x => x.id === m.human && x.status === 'converted');
  m.human = 0;
  if (!h) return;
  freeHuman(r, h, prog.x, prog.y);
  robBurst(s, r, h.x, h.y, ROB_FX.restore, 0.7);
  floatText(s, lineRef('room.robotron.human_free'), h.x, h.y - 23, ROB_FX.freeText, 1);
}

// A Brain is destroyed or stunned away: its captives are let go.
export function robRelease(r: RobotronState, brain: Enemy): void {
  for (const h of r.humans) if (h.captor === brain.id) { h.captor = 0; h.progress = 0; }
}

// A Hulk reaches its human.
export function robCrush(s: Sim, r: RobotronState, h: RobHuman): void {
  h.status = 'lost';
  h.captor = 0;
  h.progress = 0;
  r.lost++;
  r.waveLost++;
  r.chain = 0;
  robBurst(s, r, h.x, h.y, ROB_FX.lost, 0.7);
  robNotice(s, r, lineRef('room.robotron.lost'), 2);
  floatText(s, lineRef('room.robotron.lost_float'), h.x, h.y - 20, ROB_FX.lostText, 1);
}
