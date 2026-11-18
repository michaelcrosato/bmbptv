// The mission (legacy hInit, hStart, hStep, hHunters, hBoss, hExtract, hFinish): relays, then the bonded Hunters,
// then Silent Judgment, then hold the landing pad for the Pelican. Clearing it pays the room bonus and gifts.
import {lineRef} from '../../../core/core-api.ts';
import {caption, clearWave, livingPlayers, nextId, roomRecord, setPhase, sound, tune, type Side,
  type Sim} from '../../../sim/sim-api.ts';
import {RING_MARINES, RING_RACKS, RING_RELAYS, RING_START_SQUADS} from '../ringfall.data.ts';
import {ringRoom, type RingRoom, type RingStage} from '../ringfall-state.ts';
import {RING_TUNE} from '../ringfall-tuning.ts';
import {ringBurst, ringSay, ringBanner} from '../field/ring-fx.ts';
import {ringSafe} from '../field/ring-geometry.ts';
import {ringPlayerOf} from '../armory/ring-armor.ts';
import {ringStepGrenades} from '../armory/ring-blast.ts';
import {ringStepBolts, ringStepShots} from '../armory/ring-shots.ts';
import {ringDrop, ringHunterPair, ringSpawn, ringSquad, ringStepDrops} from '../squads/ring-spawn.ts';
import {RING_MARINE_HP, ringStepMarines} from './ring-marines.ts';
import {ringStepHealing, ringStepPad, ringStepRelays} from './ring-relays.ts';
import {ringCollectMeds, ringStepSupplies, ringStepTimers} from './ring-supply.ts';

const STAGES: readonly RingStage[] = ['relays', 'hunters', 'zealot', 'extract'];

// The initRoom hook. A return to a cleared Ringfall finds the Marines where and as they were at extraction.
export function ringNewRoom(s: Sim, returning: boolean): RingRoom {
  const extra = roomRecord(s, 'ringfall').extra;
  return {stage: returning ? 'clear' : 'relays', time: 0, ready: 0, extraction: 0, contested: false, supplyT: 14,
    bossDead: returning, bossPhase: 0, spawnStopped: false, announced: returning, radar: true, bars: false,
    padRadius: 85, padSeconds: 12, hpMax: 100, shieldMax: 75,
    relays: RING_RELAYS.map(x => ({id: x.id, name: x.name, x: x.x, y: x.y, progress: returning ? 1 : 0,
      captured: returning, contested: false})),
    marines: RING_MARINES.map((m, id) => {
      const hp = returning ? extra[`ringMarine${id}`] ?? RING_MARINE_HP : RING_MARINE_HP;
      const x = returning ? extra[`ringMarine${id}x`] ?? m.x : m.x;
      const y = returning ? extra[`ringMarine${id}y`] ?? m.y : m.y;
      return {id, x, y, r: 9, saved: returning, dead: hp <= 0, hp: Math.max(0, hp), hitT: 0, fireT: m.fireT,
        aim: -1, walk: 0};
    }),
    racks: RING_RACKS.map(k => ({id: nextId(s), x: k.x, y: k.y, gun: k.gun, ammo: -1, t: 0, cool: 0,
      locked: k.locked && !returning, dropped: false})),
    grenades: [], drops: [], corpses: [], meds: [], shots: [], bolts: [], paths: [],
    stats: {kills: 0, shieldBreaks: 0, flanks: 0, supercombines: 0, marines: 0, grenades: 0, relays: 0,
      marineDeaths: 0}};
}

// The enter hook: players step out of cover, then the mission starts (or waits at the doors when cleared).
export function ringEnter(s: Sim, _entry: Side, returning: boolean): void {
  for (const p of s.w.players) {
    const at = ringSafe(p.x, p.y, p.r);
    p.x = at.x; p.y = at.y;
  }
  if (returning) { setPhase(s, 'exit'); ringSay(s, lineRef('room.ringfall.complete')); return; }
  const stage = tune(s, RING_TUNE.startStage) as RingStage;
  ringStart(s, STAGES.includes(stage) ? stage : 'relays');
}

// Begin the mission at a stage; later stages count the relays as captured. The stage's banner waits for the first
// fighting step, so the rule card (shown after this) does not wipe it.
export function ringStart(s: Sim, stage: RingStage): void {
  const r = ringRoom(s);
  setPhase(s, 'combat');
  sound(s, 'power');
  r.announced = false;
  if (stage === 'relays') {
    for (const q of RING_START_SQUADS) ringSquad(s, q.x, q.y, q.kind);
    return;
  }
  for (const x of r.relays) { x.captured = true; x.progress = 1; }
  for (const k of r.racks) k.locked = false;
  if (stage === 'hunters') ringHunters(s); else if (stage === 'zealot') ringBoss(s); else ringExtract(s);
}

const BANNERS = {relays: 'start', hunters: 'hunters', zealot: 'zealot', extract: 'extract'} as const;

// A stage's banner: now, or at the first fighting step when the mission has only just started.
function stageBanner(s: Sim, stage: RingStage): void {
  if (!ringRoom(s).announced || stage === 'clear') return;
  ringBanner(s, BANNERS[stage]);
}

function calm(r: RingRoom): void {
  r.drops.length = 0;
  for (const b of r.bolts) b.dead = true;
}

export function ringHunters(s: Sim): void {
  const r = ringRoom(s);
  r.stage = 'hunters'; r.ready = 2;
  calm(r);
  ringHunterPair(s);
  stageBanner(s, 'hunters');
}

export function ringBoss(s: Sim): void {
  const r = ringRoom(s);
  r.stage = 'zealot'; r.ready = 2; r.bossPhase = 1;
  calm(r);
  ringSpawn(s, 'rfZealot', 480, 126, 2);
  stageBanner(s, 'zealot');
  sound(s, 'warning');
}

export function ringExtract(s: Sim): void {
  const r = ringRoom(s);
  r.stage = 'extract'; r.ready = 1.4; r.extraction = 0; r.bossDead = true;
  calm(r);
  ringDrop(s, 170, 140, 'sword');
  ringDrop(s, 790, 140, 'sniper');
  stageBanner(s, 'extract');
  for (const q of livingPlayers(s)) ringPlayerOf(s, q).shield = tune(s, RING_TUNE.shield);
}

// Extraction complete: remaining enemies leave (no credit), the Marines' state is saved, and the room clears.
export function ringFinish(s: Sim): void {
  const r = ringRoom(s);
  if (r.stage === 'clear') return;
  r.stage = 'clear'; r.ready = 0; r.bossDead = true;
  r.drops.length = 0; r.grenades.length = 0; r.shots.length = 0; r.bolts.length = 0;
  for (const e of s.w.enemies) e.dead = true;
  const rec = roomRecord(s);
  rec.extra.ringMarines = r.marines.filter(m => m.saved).length;
  rec.extra.ringBoss = 1;
  for (const m of r.marines) {
    rec.extra[`ringMarine${m.id}`] = m.dead ? 0 : m.hp;
    rec.extra[`ringMarine${m.id}x`] = m.x; rec.extra[`ringMarine${m.id}y`] = m.y;
  }
  clearWave(s);
  ringSay(s, lineRef('room.ringfall.extracted'));
  caption(s, lineRef('room.ringfall.tape', {a: r.stats.shieldBreaks, b: r.stats.flanks, c: r.stats.supercombines,
    d: r.marines.filter(m => m.saved && !m.dead).length}), 6);
  ringBurst(s, 480, 280, '#b1ebaa', 3);
}

// The step hook: timers always; the fight only in combat, and nothing new while a stage pause runs.
export function ringStep(s: Sim): void {
  const r = ringRoom(s);
  if (!r || s.w.phase === 'transition') return;
  r.radar = tune(s, RING_TUNE.radar); r.bars = tune(s, RING_TUNE.enemyBars);
  r.padRadius = tune(s, RING_TUNE.evacRadius); r.padSeconds = tune(s, RING_TUNE.evacSeconds);
  r.hpMax = tune(s, RING_TUNE.health); r.shieldMax = tune(s, RING_TUNE.shield);
  ringStepTimers(s);
  if (s.w.phase !== 'combat') return;
  if (!r.announced) {
    r.announced = true;
    stageBanner(s, r.stage);
    if (r.stage === 'relays') ringSay(s, lineRef('room.ringfall.intro'));
  }
  r.time += s.dt;
  r.ready = Math.max(0, r.ready - s.dt);
  ringStepShots(s); ringStepBolts(s); ringStepGrenades(s); ringCollectMeds(s);
  if (!livingPlayers(s).length || r.ready > 0 || r.stage === 'clear') return;
  ringStepDrops(s); ringStepMarines(s);
  if (r.stage === 'relays') ringStepRelays(s);
  ringStepHealing(s);
  stageChecks(s, r);
  ringStepSupplies(s);
}

function stageChecks(s: Sim, r: RingRoom): void {
  const quiet = s.w.enemies.every(e => e.dead) && r.drops.length === 0;
  if (r.stage === 'relays' && quiet && r.relays.every(x => x.captured)) ringHunters(s);
  else if (r.stage === 'hunters' && quiet) ringBoss(s);
  else if (r.stage === 'zealot' && quiet && r.bossDead) ringExtract(s);
  else if (r.stage === 'extract') {
    const was = r.contested, done = ringStepPad(s);
    if (r.contested && !was) ringSay(s, lineRef('room.ringfall.contested'));
    if (done) ringFinish(s);
  }
}
