// Dev Mode actions for Ringfall (legacy hDev, 6238-6247), run as recorded commands in a Dev Mode test. They act on
// every player, so they also work in co-op tests.
import {rebuildGrid, tune, type Player, type RoomDevAction, type Sim} from '../../../sim/sim-api.ts';
import {ringActiveGun, ringFoe, ringRoom, type RingStage} from '../ringfall-state.ts';
import {RING_TUNE} from '../ringfall-tuning.ts';
import {refillArmour, ringNewPlayer, ringPlayerOf} from '../armory/ring-armor.ts';
import {RING_GUN_IDS, ringIsGun, ringNewGun} from '../armory/ring-guns.ts';
import {ringZealotPhase} from '../squads/ring-damage.ts';
import {ringDrop} from '../squads/ring-spawn.ts';
import {ringExtract, ringFinish, ringHunters, ringBoss, ringNewRoom, ringStart} from './ring-mission.ts';

// Clear the field (no kill credit) before jumping to a stage.
function sweep(s: Sim): void {
  const r = ringRoom(s);
  for (const e of s.w.enemies) e.dead = true;
  r.drops.length = 0; r.grenades.length = 0; r.bolts.length = 0;
}

function jump(s: Sim, stage: RingStage): void {
  const r = ringRoom(s);
  sweep(s);
  for (const x of r.relays) { x.captured = true; x.progress = 1; }
  for (const k of r.racks) k.locked = false;
  if (stage === 'hunters') ringHunters(s); else if (stage === 'zealot') ringBoss(s); else ringExtract(s);
}

function restart(s: Sim): void {
  sweep(s);
  s.w.room = ringNewRoom(s, false);
  for (const p of s.w.players) if (p.connected) p.room = ringNewPlayer(s, p);
  ringStart(s, 'relays');
}

function bossPhase(s: Sim, phase: number): void {
  const e = s.w.enemies.find(q => !q.dead && q.type === 'rfZealot');
  if (!e) return;
  e.hp = e.maxHp * (4 - phase) / 3;
  ringZealotPhase(s, e, phase);
  const f = ringFoe(e);
  f.phaseT = 0; f.action = 'advance'; e.shootT = 1;
}

const each = (s: Sim, act: (s: Sim, p: Player) => void): void => {
  for (const p of s.w.players) if (p.connected && p.lives > 0) act(s, p);
};

// Ids equal to shared actions (equip, refill, phase, clearAttacks, endArrivals, finishRoom) replace them here; equip
// takes a gun id, phase 2 or 3.
export const RING_DEV: readonly RoomDevAction[] = [
  {id: 'ringfall.mission', label: 'FULL MISSION', run: restart},
  {id: 'ringfall.hunters', label: 'HUNTER PAIR', run: s => jump(s, 'hunters')},
  {id: 'ringfall.zealot', label: 'SILENT JUDGMENT', run: s => jump(s, 'zealot')},
  {id: 'ringfall.extract', label: 'EXTRACTION', run: s => jump(s, 'extract')},
  {id: 'equip', label: 'EQUIP ACTIVE SLOT', run: (s, arg = '') => each(s, (s, p) => {
    const rp = ringPlayerOf(s, p), now = RING_GUN_IDS.indexOf(ringActiveGun(rp).id);
    const next = ringIsGun(arg) ? arg : RING_GUN_IDS[(now + 1) % RING_GUN_IDS.length] ?? 'assault';
    rp.guns[rp.slot] = ringNewGun(s, p, next);
    p.fireT = 0;
  })},
  {id: 'refill', label: 'RESTORE + REFILL', run: s => each(s, (s, p) => {
    const rp = ringPlayerOf(s, p);
    refillArmour(s, p, rp);
    rp.grenades = [4, 4];
  })},
  {id: 'ringfall.armor', label: 'BREAK PLAYER SHIELD', run: s => each(s, (s, p) => {
    const rp = ringPlayerOf(s, p);
    rp.shield = 0; rp.hp = tune(s, RING_TUNE.health); rp.hitT = 4; p.invuln = 0;
  })},
  {id: 'ringfall.shields', label: 'STRIP ENEMY SHIELDS', run: s => {
    for (const e of s.w.enemies) if (e.room) { ringFoe(e).shield = 0; ringFoe(e).regenT = 4; }
  }},
  {id: 'ringfall.relays', label: 'CAPTURE ALL RELAYS', run: s => {
    const r = ringRoom(s);
    for (const x of r.relays) { x.captured = true; x.progress = 1; }
    for (const k of r.racks) k.locked = false;
  }},
  {id: 'ringfall.rally', label: 'RALLY ALL MARINES', run: s => {
    const r = ringRoom(s);
    for (const m of r.marines) if (!m.dead) m.saved = true;
    r.stats.marines = r.marines.filter(m => m.saved).length;
  }},
  {id: 'ringfall.squad', label: 'CALL A SQUAD', run: s => ringDrop(s, 480, 140, 'patrol')},
  // Enemy fire lives in Ringfall's own state, so the shared "clear attacks" and "end arrivals" act here.
  {id: 'clearAttacks', label: 'CLEAR ATTACKS', run: s => {
    const r = ringRoom(s);
    r.bolts.length = 0; r.grenades.length = 0;
    s.w.shots.length = 0; s.w.hazards.length = 0;
  }},
  {id: 'endArrivals', label: 'END ARRIVALS', run: s => {
    const r = ringRoom(s);
    r.spawnStopped = true; r.drops.length = 0;
  }},
  {id: 'phase', label: 'BOSS PHASE', run: (s, arg = '') => bossPhase(s, arg === '3' ? 3 : 2)},
  {id: 'finishRoom', label: 'COMPLETE MISSION', run: s => { ringFinish(s); rebuildGrid(s); }},
];
