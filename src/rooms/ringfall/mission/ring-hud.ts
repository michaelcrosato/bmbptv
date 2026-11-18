// What the HUD shows for Ringfall (legacy 7176-7238): the objective, the grenade button, the boss bar and hint,
// off-screen markers, armour and gun fields, and a context prompt that follows the stage (legacy kept saying
// "capture the relays"). Also the secret challenge's Marine part.
import {lineRef, type LineRef} from '../../../core/core-api.ts';
import {tune, type Player, type RoomHud, type RoomMarker, type Sim} from '../../../sim/sim-api.ts';
import {RING_GUNS, RING_PAD, RING_PROMPTS} from '../ringfall.data.ts';
import {ringActiveGun, ringFoe, ringPlayerState, ringRoom, type RingPlayer, type RingRoom} from '../ringfall-state.ts';
import {RING_TUNE} from '../ringfall-tuning.ts';
import {ringCloaked} from '../field/ring-cloak.ts';
import {ringFill, ringGunName} from '../field/ring-fx.ts';
import {ringNearestRack} from '../armory/ring-actions.ts';
import {ringGunStatus} from '../armory/ring-guns.ts';

// HUD reads never change the World: a player without a Ringfall part yet gets an empty HUD.
export function ringHud(s: Sim, p: Player): RoomHud {
  const r = ringRoom(s), rp = ringPlayerState(p), zealot = s.w.enemies.find(e => !e.dead && e.type === 'rfZealot');
  if (!rp) return {objective: '', action: '', bossHint: '', boss: null, markers: [], fields: [], prompt: ''};
  const boss = zealot ? {name: 'SILENT JUDGMENT', hp: zealot.hp, max: zealot.maxHp, phase: ringFoe(zealot).phase,
    phases: 3, color: '#e7bc69'} : null;
  return {
    objective: objective(s, r), action: rp.kind ? `PLASMA ${rp.grenades[1]}` : `FRAG ${rp.grenades[0]}`,
    bossHint: bossHint(s, r), boss, markers: markers(s, r),
    fields: [['HP', String(Math.ceil(rp.hp))], ['SHIELD', String(Math.ceil(rp.shield))],
      ['GRENADES', `FRAG ${rp.grenades[0]} · PLASMA ${rp.grenades[1]}`],
      ['MARINES', `${r.marines.filter(m => m.saved && !m.dead).length}/3`]],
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
function guardsLeft(s: Sim, r: RingRoom): string {
  const n = s.w.enemies.filter(e => !e.dead).length;
  return n ? ringFill(RING_PROMPTS.guardsLeft, {n}) : r.drops.length ? RING_PROMPTS.dropInbound : '';
}

function objective(s: Sim, r: RingRoom): string {
  const last = mopUp(r) ? guardsLeft(s, r) : '';
  switch (r.stage) {
    case 'relays': return `RELAYS ${r.relays.filter(x => x.captured).length}/3${last ? ` / ${last}` : ''}`;
    case 'hunters': return `HUNTERS ${s.w.enemies.filter(e => !e.dead && e.type === 'rfHunter').length}`;
    case 'zealot': return last || 'SILENT JUDGMENT';
    case 'extract': {
      const left = Math.ceil(Math.max(0, tune(s, RING_TUNE.evacSeconds) - r.extraction));
      return `HOLD / ${left}s${r.contested ? ' / CONTESTED' : ''}`;
    }
    default: return '';
  }
}

function bossHint(s: Sim, r: RingRoom): string {
  const zealot = s.w.enemies.find(e => !e.dead && e.type === 'rfZealot');
  if (!zealot) return r.stage === 'hunters' ? 'FLANK HUNTERS / SHOOT THEIR BACKS' : '';
  const f = ringFoe(zealot);
  if (zealot.spawn > 0 || f.phaseT > 0 || r.ready > 0) return 'PHASE CHANGE / WAIT TO ATTACK';
  return f.shield > 0 ? 'BREAK THE SHIELD WITH PLASMA' : 'SHIELD DOWN / FIRE NOW';
}

function markers(s: Sim, r: RingRoom): RoomMarker[] {
  const out: RoomMarker[] = [];
  if (r.stage === 'relays') {
    for (const x of r.relays) if (!x.captured) out.push({x: x.x, y: x.y, label: x.name, color: '#80d4ea'});
  }
  if (r.stage === 'extract') out.push({x: RING_PAD.x, y: RING_PAD.y, label: 'EVAC', color: '#6ef1d2'});
  // The big threats are always marked, except a cloaked Silent Judgment (legacy's marker gave its camouflage away).
  for (const e of s.w.enemies) {
    if (e.dead || (e.type !== 'rfZealot' && e.type !== 'rfHunter') || ringCloaked(s.w, e)) continue;
    out.push({x: e.x, y: e.y, label: '!', color: e.type === 'rfZealot' ? '#e7bc69' : '#ffb164'});
  }
  for (const m of r.marines) {
    if (!m.saved && !m.dead) out.push({x: m.x, y: m.y, label: `M${m.id + 1}`, color: '#dddea0'});
  }
  return out;
}

function prompt(s: Sim, r: RingRoom, p: Player, rp: RingPlayer): string {
  const rack = ringNearestRack(s, p, tune(s, RING_TUNE.pickupRange)), gun = ringActiveGun(rp);
  if (rack && rack.gun !== gun.id) return ringFill(RING_PROMPTS.take, {gun: RING_GUNS[rack.gun].short});
  return mopUp(r) ? RING_PROMPTS.guards : RING_PROMPTS[r.stage];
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
