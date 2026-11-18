// What the HUD shows for Ringfall (legacy 7176-7238): the objective, the grenade button, the boss bar and hint,
// off-screen markers, armour and gun fields, and a context prompt that follows the stage (legacy kept saying
// "capture the relays"). Also the secret challenge's Marine part.
import {lineRef, type LineRef} from '../../../core/core-api.ts';
import {tune, type Player, type RoomHud, type RoomMarker, type Sim} from '../../../sim/sim-api.ts';
import {RING_PAD} from '../ringfall.data.ts';
import {ringActiveGun, ringFoe, ringPlayerState, ringRoom, type RingPlayer, type RingRoom} from '../ringfall-state.ts';
import {RING_TUNE} from '../ringfall-tuning.ts';
import {ringCloaked} from '../field/ring-cloak.ts';
import {ringGunName} from '../field/ring-fx.ts';
import {ringNearestRack} from '../armory/ring-actions.ts';
import {ringGunStatus} from '../armory/ring-guns.ts';

// HUD reads never change the World: a player without a Ringfall part yet gets an empty HUD.
export function ringHud(s: Sim, p: Player): RoomHud {
  const r = ringRoom(s), rp = ringPlayerState(p), zealot = s.w.enemies.find(e => !e.dead && e.type === 'rfZealot');
  if (!rp) return {objective: null, action: null, bossHint: null, boss: null, markers: [], fields: [], prompt: null};
  const boss = zealot ? {name: lineRef('room.ringfall.boss_name'), hp: zealot.hp, max: zealot.maxHp,
    phase: ringFoe(zealot).phase, phases: 3, color: '#e7bc69'} : null;
  const [frag, plasma] = rp.grenades, field = (k: string) => lineRef(`room.ringfall.field.${k}`);
  return {
    objective: objective(s, r),
    action: rp.kind ? lineRef('room.ringfall.action.plasma', {n: plasma})
      : lineRef('room.ringfall.action.frag', {n: frag}),
    bossHint: bossHint(s, r), boss, markers: markers(s, r),
    fields: [[field('hp'), lineRef('rooms.hud.count', {n: Math.ceil(rp.hp)})],
      [field('shield'), lineRef('rooms.hud.count', {n: Math.ceil(rp.shield)})],
      [field('grenades'), lineRef('room.ringfall.grenades', {frag, plasma})],
      [field('marines'), lineRef('rooms.hud.of', {n: r.marines.filter(m => m.saved && !m.dead).length, max: 3})]],
    prompt: prompt(s, r, p, rp),
  };
}

// The weapon label: "MA5 / ASSAULT / 32", in the gun's colour on the HUD.
export function ringWeaponLabel(s: Sim, p: Player): LineRef | null {
  const rp = ringPlayerState(p);
  return rp ? gunLabel(s, rp) : null;
}
function gunLabel(s: Sim, rp: RingPlayer): LineRef {
  const gun = ringActiveGun(rp);
  return lineRef('room.ringfall.weapon_label', {gun: ringGunName(gun.id), status: ringGunStatus(s, gun)});
}

// The last push of a stage: every relay taken (or Silent Judgment down) but guards still stand between the team and
// the next stage. Legacy kept saying "capture the relays" here, with nothing left to capture.
function mopUp(r: RingRoom): boolean {
  return r.stage === 'relays' ? r.relays.every(x => x.captured) : r.stage === 'zealot' && r.bossDead;
}
function guardsLeft(s: Sim, r: RingRoom): LineRef | null {
  const n = s.w.enemies.filter(e => !e.dead).length;
  return n ? lineRef('room.ringfall.guards_left', {n}) : r.drops.length ? lineRef('room.ringfall.drop_inbound') : null;
}

function objective(s: Sim, r: RingRoom): LineRef | null {
  const last = mopUp(r) ? guardsLeft(s, r) : null, O = (k: string, values?: LineRef['values']) =>
    lineRef(`room.ringfall.objective.${k}`, values);
  switch (r.stage) {
    case 'relays': {
      const n = r.relays.filter(x => x.captured).length;
      return last ? O('relays_last', {n, last}) : O('relays', {n});
    }
    case 'hunters': return O('hunters', {n: s.w.enemies.filter(e => !e.dead && e.type === 'rfHunter').length});
    case 'zealot': return last ?? lineRef('room.ringfall.boss_name');
    case 'extract': {
      const seconds = Math.ceil(Math.max(0, tune(s, RING_TUNE.evacSeconds) - r.extraction));
      return O(r.contested ? 'hold_contested' : 'hold', {seconds});
    }
    default: return null;
  }
}

function bossHint(s: Sim, r: RingRoom): LineRef | null {
  const zealot = s.w.enemies.find(e => !e.dead && e.type === 'rfZealot'), H = (k: string) =>
    lineRef(`room.ringfall.hint.${k}`);
  if (!zealot) return r.stage === 'hunters' ? H('hunters') : null;
  const f = ringFoe(zealot);
  if (zealot.spawn > 0 || f.phaseT > 0 || r.ready > 0) return H('break');
  return f.shield > 0 ? H('shield') : H('open');
}

function markers(s: Sim, r: RingRoom): RoomMarker[] {
  const out: RoomMarker[] = [];
  if (r.stage === 'relays') {
    for (const x of r.relays) {
      if (!x.captured) out.push({x: x.x, y: x.y, label: lineRef(`room.ringfall.relay.${x.id}`), color: '#80d4ea'});
    }
  }
  if (r.stage === 'extract') {
    out.push({x: RING_PAD.x, y: RING_PAD.y, label: lineRef('room.ringfall.marker.evac'), color: '#6ef1d2'});
  }
  // The big threats are always marked, except a cloaked Silent Judgment (legacy's marker gave its camouflage away).
  for (const e of s.w.enemies) {
    if (e.dead || (e.type !== 'rfZealot' && e.type !== 'rfHunter') || ringCloaked(s.w, e)) continue;
    out.push({x: e.x, y: e.y, label: lineRef('rooms.hud.symbols', {symbols: '!'}),
      color: e.type === 'rfZealot' ? '#e7bc69' : '#ffb164'});
  }
  for (const m of r.marines) {
    if (!m.saved && !m.dead) {
      out.push({x: m.x, y: m.y, label: lineRef('room.ringfall.marker.marine', {n: m.id + 1}), color: '#dddea0'});
    }
  }
  return out;
}

function prompt(s: Sim, r: RingRoom, p: Player, rp: RingPlayer): LineRef | null {
  const rack = ringNearestRack(s, p, tune(s, RING_TUNE.pickupRange)), gun = ringActiveGun(rp);
  if (rack && rack.gun !== gun.id) {
    return lineRef('room.ringfall.prompt.take', {gun: lineRef(`room.ringfall.gun_short.${rack.gun.toLowerCase()}`)});
  }
  if (mopUp(r)) return lineRef('room.ringfall.prompt.guards');
  return r.stage === 'clear' ? null : lineRef(`room.ringfall.prompt.${r.stage}`);
}

// The secret's own part (the shared rule adds at most 3 hits, no HP lost, wipes or continues, and 180 s): Silent
// Judgment beaten and all three Marines rallied, alive and at 80+ HP when the room clears.
export function ringSecretMet(s: Sim): boolean {
  const r = ringRoom(s);
  return r.stage === 'clear' && r.bossDead && r.marines.every(m => m.saved && !m.dead && m.hp >= 80);
}

export function ringSecretProgress(s: Sim): LineRef {
  const r = ringRoom(s);
  if (r.marines.some(m => m.dead || m.hp < 80)) return lineRef('room.ringfall.secret_fell');
  return lineRef('room.ringfall.secret_progress', {n: r.marines.filter(m => m.saved).length});
}
