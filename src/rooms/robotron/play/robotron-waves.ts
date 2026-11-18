// The five waves: setting one up, the per-step room logic (humans, supplies, the wave clear and its safe rescue
// window), and finishing the room with its summary for records and the secret.
import {clamp, keepWhere, lineRef} from '../../../core/core-api.ts';
import {
  addScore, announce, clearWave, livingPlayers, rebuildGrid, roomRecord, say, setPhase, sound, spawnPickup, tune,
  type Player, type Sim,
} from '../../../sim/sim-api.ts';
import {robAddHuman, robNotice, robRing, robSpawn} from './robotron-arena.ts';
import {robStepHumans} from './robotron-humans.ts';
import {ROB_FX, ROB_WAVES} from '../robotron.data.ts';
import {ROB_LIMITS, type RobotronState} from './robotron-state.ts';
import {ROB_GUN_KEY, ROB_KEYS, ROB_SHARED} from '../robotron-tuning.ts';

export const ROB_WAVE_COUNT = ROB_WAVES.length;

// Humans a wave brings with the current tuning (the secret compares against the sum over all five).
export function robWaveHumans(s: Sim, n: number): number {
  const cfg = ROB_WAVES[n - 1];
  return cfg ? clamp(Math.round(cfg.humans * tune(s, ROB_KEYS.humans)), 0, ROB_LIMITS.waveHumans) : 0;
}

export function robStartWave(s: Sim, r: RobotronState, wave: number): void {
  const n = clamp(Math.floor(Number.isFinite(wave) ? wave : 1), 1, ROB_WAVE_COUNT);
  const cfg = ROB_WAVES[n - 1] ?? ROB_WAVES[0];
  Object.assign(r, {wave: n, stage: 'wave', ready: tune(s, ROB_KEYS.spawnWarning) + 0.35, chain: 0, waveSaved: 0,
    waveLost: 0, waveConverted: 0, waveTotal: 0, humans: [], supplyT: tune(s, ROB_KEYS.supplyGap), overdrive: 0,
    shells: []});
  setPhase(s, 'combat');
  const w = s.w, team = w.team;
  team.chain = 0; team.chainT = 0; team.mult = 1;
  w.enemies.length = 0; w.shots.length = 0; w.bullets.length = 0; w.hazards.length = 0; w.pickups.length = 0;
  for (const q of livingPlayers(s)) q.invuln = Math.max(q.invuln, r.ready + 0.6);
  // People first, then full robot formations around the living players.
  for (let i = 0, count = robWaveHumans(s, n); i < count; i++) robAddHuman(s, r, null);
  const size = tune(s, ROB_KEYS.waveSize), electrodes = tune(s, ROB_KEYS.electrodes);
  for (const [type, count] of cfg.types) {
    if (type === 'rElectrode' && !electrodes) continue;
    for (let i = 0, k = Math.round(count * size); i < k; i++) robSpawn(s, r, type, null, r.ready);
  }
  if (tune(s, ROB_SHARED.supplies)) waveSupply(s, n);
  rebuildGrid(s);
  if (!r.bannerDue) robWaveBanner(s, r); // the first wave's banner (and hint) waits for the rule card to close
}

// The wave's banner and the go tone (the first wave shows it once the rule card closes).
export function robWaveBanner(s: Sim, r: RobotronState): void {
  const wave = ROB_WAVES[r.wave - 1] ? r.wave : 1;
  r.bannerDue = false;
  // The hint goes to the notice line (6 s) rather than a caption, so it is on screen once.
  announce(s, lineRef('room.robotron.wave_title', {wave: r.wave, name: lineRef(`room.robotron.wave_${wave}.name`)}),
    null,
    r.wave === ROB_WAVE_COUNT ? 'luckNeed' : r.wave === 1 ? 'wave' : '', 1.9, lineRef('room.robotron.wave_sub'));
  robNotice(s, r, lineRef(`room.robotron.wave_${wave}.hint`), 6);
  sound(s, 'go');
}

function waveSupply(s: Sim, n: number): void {
  const q = livingPlayers(s)[0] ?? s.w.players[0];
  if (!q) return;
  if (n === 1) spawnPickup(s, 'invulnerability', clamp(q.x + 73, 140, 820), clamp(q.y + 42, 125, 430), 30);
  else spawnPickup(s, tune(s, ROB_GUN_KEY), 480, 350, 35);
}

// Robots that must fall for the wave to clear: all but Hulks and electrodes (warming-up ones count).
export function robActiveCount(s: Sim): number {
  let n = 0;
  for (const e of s.w.enemies) if (!e.dead && !e.claimable && e.type !== 'rHulk' && e.type !== 'rElectrode') n++;
  return n;
}

// The room's part of each step.
export function robStep(s: Sim, r: RobotronState): void {
  const dt = s.dt;
  copyLook(s, r);
  if (s.w.phase === 'transition') return;
  r.time += dt;
  r.noticeT = Math.max(0, r.noticeT - dt);
  r.empCD = Math.max(0, r.empCD - dt);
  r.overdrive = Math.max(0, r.overdrive - dt);
  if (r.bannerDue) robWaveBanner(s, r);
  // Once the gift is taken, the clear notice stops asking for it.
  if (r.stage === 'clear' && s.w.team.giftChosen && r.notice?.id === 'room.robotron.survived_gift') {
    r.notice = lineRef('room.robotron.survived_exit', r.notice.values);
  }
  if (s.w.phase !== 'combat' || r.stage === 'clear') return;
  r.ready = Math.max(0, r.ready - dt);
  const live = livingPlayers(s);
  robStepHumans(s, r, live);
  if (!live.length) return;              // the rescue window and supplies wait while everyone is down
  if (r.stage === 'rescue') { stepRescueWindow(s, r); return; }
  if (r.ready > 0) return;
  if (tune(s, ROB_SHARED.supplies)) stepSupplies(s, r, live[0] as Player);
  if (robActiveCount(s) === 0) openRescueWindow(s, r, live);
}

function copyLook(s: Sim, r: RobotronState): void {
  const k = ROB_KEYS;
  r.look.glow = tune(s, k.glow); r.look.particles = tune(s, k.particles); r.look.particleCap = tune(s, k.particleCap);
  r.look.factoryLimit = tune(s, k.factoryLimit);
  if (r.shells.length) keepWhere(r.shells, x => s.w.shots.some(shot => shot.id === x.id));
}

function stepSupplies(s: Sim, r: RobotronState, q: Player): void {
  r.supplyT -= s.dt;
  if (r.supplyT > 0) return;
  const type = r.wave % 2 ? 'shield' : tune(s, ROB_GUN_KEY);
  spawnPickup(s, type, clamp(q.x + 70, 130, 830), clamp(q.y + 45, 125, 440), 20);
  r.supplyT = tune(s, ROB_KEYS.supplyGap);
}

function openRescueWindow(s: Sim, r: RobotronState, live: readonly Player[]): void {
  r.stage = 'rescue';
  r.breakT = tune(s, ROB_KEYS.rescueWindow);
  const w = s.w;
  w.shots.length = 0; w.bullets.length = 0; w.hazards.length = 0; w.enemies.length = 0;
  for (const q of live) q.invuln = Math.max(q.invuln, 0.8);
  addScore(s, tune(s, ROB_KEYS.waveBonus) * r.wave, (live[0] as Player).pid);
  robNotice(s, r, lineRef('room.robotron.wave_clear'), r.breakT);
  robRing(s, 480, 280, ROB_FX.waveClear, 450, 0.65);
  sound(s, 'clear');
}

function stepRescueWindow(s: Sim, r: RobotronState): void {
  r.breakT = Math.max(0, r.breakT - s.dt);
  if (r.breakT > 0) return;
  if (r.waveTotal > 0 && r.waveSaved === r.waveTotal) say(s, 'reunion'); // every human of the wave made it
  robCloseWave(r);
  if (tune(s, ROB_KEYS.loopWave)) { r.clean = false; robStartWave(s, r, r.wave); }
  else if (r.wave >= ROB_WAVE_COUNT) robFinish(s, r);
  else robStartWave(s, r, r.wave + 1);
}

// End the wave's books: humans still wandering are missed; the wave joins the history.
export function robCloseWave(r: RobotronState): void {
  let missed = 0;
  for (const h of r.humans) if (h.status === 'alive') { h.status = 'missed'; missed++; }
  r.missed += missed;
  if (r.history.length < ROB_LIMITS.history) {
    r.history.push({wave: r.wave, saved: r.waveSaved, lost: r.waveLost, missed, converted: r.waveConverted,
      total: r.waveTotal});
  }
}

// Every wave is done: the room clears (gift, exits) with a summary for records and the secret.
export function robFinish(s: Sim, r: RobotronState): void {
  if (r.stage === 'clear') return;
  r.stage = 'clear';
  r.ready = 0;
  r.overdrive = 0;
  s.w.enemies.length = 0; s.w.shots.length = 0; s.w.hazards.length = 0;
  const x = roomRecord(s, 'robotron').extra;
  Object.assign(x, {rSaved: Math.max(x.rSaved ?? 0, r.rescued), rWave: r.wave, rRescued: r.rescued, rLost: r.lost,
    rMissed: r.missed, rTotal: r.total, rConverted: r.converted, rRecovered: r.recovered, rEmpUsed: r.empUsed,
    rBestChain: r.bestChain, rShotDown: r.shotDown, rWaves: r.history.length, rPerfect: robPerfect(s, r) ? 1 : 0});
  clearWave(s);
  robNotice(s, r, lineRef('room.robotron.survived_gift', {saved: r.rescued}), 15);
  robRing(s, 480, 280, ROB_FX.roomClear, 500, 1);
}

// The perfect rescue: all five waves in order, every human saved (none lost, missed or converted), no EMP used.
export function robPerfect(s: Sim, r: RobotronState): boolean {
  let expected = 0;
  for (let n = 1; n <= ROB_WAVE_COUNT; n++) expected += robWaveHumans(s, n);
  const inOrder = r.history.length === ROB_WAVE_COUNT && r.history.every((row, i) => row.wave === i + 1 &&
    row.saved === row.total && row.lost + row.missed + row.converted === 0);
  return r.clean && inOrder && expected > 0 && r.total === expected && r.rescued === expected && r.empUsed === 0;
}

// Coming back from the Sanctuary: the room stays cleared and remembers how the rescue went.
export function robReturnState(s: Sim, r: RobotronState): void {
  const x = roomRecord(s, 'robotron').extra;
  Object.assign(r, {stage: 'clear', wave: x.rWave ?? ROB_WAVE_COUNT, rescued: x.rRescued ?? x.rSaved ?? 0,
    lost: x.rLost ?? 0, missed: x.rMissed ?? 0, total: x.rTotal ?? 0, converted: x.rConverted ?? 0,
    recovered: x.rRecovered ?? 0, empUsed: x.rEmpUsed ?? 0, bestChain: x.rBestChain ?? 0, shotDown: x.rShotDown ?? 0});
  robNotice(s, r, lineRef('room.robotron.returned'), 12);
}
