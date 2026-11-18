// The controller's feel (plan 5.4, 5.5). Rumble on any controller that rumbles: the local player's own hits, going
// down, a new gun, explosions close by, a Bingo, The House changing phase and a win; in same-screen co-op, each
// player's own controller feels their own. With a DualSense in 52in1
// (window.AIHubSettings.dualsense), each extra only while its flag and the player's setting allow it: the light bar
// shows health, protection and The House's siren; R2 pushes back like the gun in hand (a pedal at the wheel) and L2
// clicks while the perk is ready, both let go whenever play stops; a left or right swipe on the touchpad switches
// guns, as E or Circle does on foot.
import {hubSettings, type HubDualSense, type TriggerEffect} from '../../aihub/aihub-api.ts';
import type {Settings} from '../../persistence/persistence-api.ts';
import {makeSim, perkButton, type Player, type SimEvent, type World} from '../../sim/sim-api.ts';
import type {GameApp} from '../game-app.ts';
import {BLAST_REACH, GUN_TRIGGER, LIGHT, PERK_TRIGGER, PULSES, SWIPE, VEHICLE_TRIGGER,
  type Pulse} from './pad-feel.data.ts';

const hex = (rgb: readonly number[]) => '#' + rgb.map(c => Math.round(c).toString(16).padStart(2, '0')).join('');

// The light bar's colour for the local player now (`now` in seconds, for the pulse and the siren).
export function lightColor(w: World, me: Player, now: number): string {
  const blink = (hz: number) => Math.floor(now * hz * 2) % 2;
  if (me.hp <= 0) return LIGHT.down;
  if (me.invulnerabilityT > 0) return LIGHT.star;
  if (me.hp <= 1) return LIGHT.lastHp[blink(LIGHT.pulseHz)] as string;
  if (w.boss && !w.boss.dead) return LIGHT.siren[blink(LIGHT.sirenHz)] as string;
  const f = me.maxHp > 1 ? Math.max(0, Math.min(1, (me.hp - 1) / (me.maxHp - 1))) : 1;
  return hex(LIGHT.hurt.map((c, i) => c + ((LIGHT.healthy[i] as number) - c) * f));
}

// R2's feel: the gun in hand, or the throttle at the wheel; strength scaled by the player's setting.
export function fireTrigger(me: Player, strength: number): TriggerEffect {
  const base = me.vehicle ? VEHICLE_TRIGGER : GUN_TRIGGER[me.weapon];
  return {...base, strength: Math.round(base.strength * strength * 100) / 100};
}

// An explosion's pulse where the player stands: full beside it, nothing past BLAST_REACH.
export function blastPulse(me: Player, x: number, y: number): Pulse | null {
  const near = 1 - Math.hypot(x - me.x, y - me.y) / BLAST_REACH;
  if (near <= 0) return null;
  const [s, w, ms] = PULSES.blast;
  return [s * near, w * near, Math.round(ms * (0.5 + near / 2))];
}

interface Watched { hp: number; weapon: string; phase: number }

export class PadLink {
  private readonly app: GameApp;
  private readonly seen = new Map<number, Watched>(); // each local player last frame, while playing
  private readonly pulses = new Map<number, Pulse>(); // the strongest pulse for each since the last frame
  private lit: string | null = null;       // the colour last given to the light bar (null: the hub's)
  private sent: Record<'left' | 'right', string> = {left: 'null', right: 'null'};
  private touch: {id: number; x: number; used: boolean} | null = null;

  constructor(app: GameApp) { this.app = app; }

  private play(pid: number, p: Pulse | null): void {
    const was = this.pulses.get(pid);
    if (p && (!was || p[0] + p[1] > was[0] + was[1])) this.pulses.set(pid, p);
  }

  // The step's events: explosions near each local player, a Bingo, and a won show.
  onEvents(events: readonly SimEvent[]): void {
    for (const pid of this.app.together.localPids()) {
      const me = this.app.world?.players[pid];
      if (!me) continue;
      for (const e of events) {
        if (e.k === 'fx' && e.fx === 'explode') this.play(pid, blastPulse(me, e.x, e.y));
        else if (e.k === 'sound' && e.id === 'nuke') this.play(pid, PULSES.bingo);
        else if (e.k === 'run' && e.what === 'ended' && e.won) this.play(pid, PULSES.win);
      }
    }
  }

  frame(nowMs: number): void {
    const app = this.app, s = app.settings, w = app.world, me = w?.players[app.localPid] ?? null;
    const playing = app.mode === 'play' && !!w && !!me && w.config.kind !== 'demo' && !app.session.holds();
    const pids = playing && w ? app.together.localPids() : [];
    for (const pid of [...this.seen.keys()]) if (!pids.includes(pid)) this.seen.delete(pid);
    for (const pid of pids) {
      const p = w?.players[pid];
      if (w && p) this.watch(pid, w, p);
    }
    const strength = s.vibration ? s.vibrationStrength : 0;
    if (strength > 0) for (const [pid, p] of this.pulses) this.rumble(pid, p, strength);
    this.pulses.clear();
    const ds = hubSettings(app.deps.win)?.dualsense;
    if (!ds) return;
    const holder = this.holder(pids), it = w?.players[holder] ?? null;
    this.light(ds, s, playing && w && it ? lightColor(w, it, nowMs / 1000) : null);
    this.triggers(ds, s, playing && w && it ? {w, me: it} : null);
    this.swipes(ds, s, playing && !!it && !it.vehicle && it.hp > 0, holder);
  }

  // Whose the DualSense's extras are: on a shared screen, the player whose seat's controller is the DualSense (52in1
  // holds one); otherwise, and when no seat has one, the local player.
  holder(pids: readonly number[]): number {
    const app = this.app;
    for (const pid of pids) {
      const pad = app.together.padOf(pid);
      if (typeof pad === 'number' && app.input.padIsDualSense(pad)) return pid;
    }
    return app.localPid;
  }

  // Pulses from a local player's own state: a hit, going down, a new gun, The House's next phase.
  private watch(pid: number, w: World, me: Player): void {
    const now: Watched = {hp: me.hp, weapon: me.weapon, phase: w.boss?.phase ?? 0}, was = this.seen.get(pid);
    this.seen.set(pid, now);
    if (!was) return;
    if (now.hp <= 0 && was.hp > 0) this.play(pid, PULSES.down);
    else if (now.hp < was.hp) this.play(pid, PULSES.hit);
    if (now.weapon !== was.weapon) this.play(pid, PULSES.gun);
    if (now.phase > was.phase && was.phase > 0) this.play(pid, PULSES.phase);
  }

  // On the player's own controller: the pad in use for one player, a seat's own pad on a shared screen (the keyboard
  // player has none).
  private rumble(pid: number, p: Pulse, strength: number): void {
    const pad = this.app.together.padOf(pid), [strong, weak, ms] = [p[0] * strength, p[1] * strength, p[2]];
    if (pad === undefined) this.app.input.rumble(strong, weak, ms);
    else if (pad !== 'keys') this.app.input.rumble(strong, weak, ms, pad);
  }

  private light(ds: HubDualSense, s: Settings, color: string | null): void {
    const want = ds.connected && ds.lightbar && s.lightBar ? color : null;
    if (want === this.lit) return;
    this.lit = want;
    ds.light(want);
  }

  private triggers(ds: HubDualSense, s: Settings, at: {w: World; me: Player} | null): void {
    const on = ds.connected && ds.triggers && s.triggerEffects && s.triggerStrength > 0 && at && at.me.hp > 0;
    let right: TriggerEffect | null = null, left: TriggerEffect | null = null;
    if (on && at) {
      right = fireTrigger(at.me, s.triggerStrength);
      const app = this.app, ready = perkButton(makeSim(at.w, app.ctx.tuning, app.rooms), at.me)?.enabled ?? false;
      if (ready) left = {...PERK_TRIGGER, strength: Math.round(PERK_TRIGGER.strength * s.triggerStrength * 100) / 100};
    }
    for (const [which, effect] of [['right', right], ['left', left]] as const) {
      const key = JSON.stringify(effect);
      if (key === this.sent[which]) continue;
      this.sent[which] = key;
      ds.trigger(which, effect);
    }
  }

  // A finger moving far enough left or right in one touch switches guns once (the touchpad's press opens the map).
  private swipes(ds: HubDualSense, s: Settings, onFoot: boolean, pid: number): void {
    const finger = ds.connected && ds.touchpad && s.touchpadGestures ? ds.touches?.[0] : undefined;
    if (!finger) { this.touch = null; return; }
    if (!this.touch || this.touch.id !== finger.id) { this.touch = {id: finger.id, x: finger.x, used: false}; return; }
    if (this.touch.used || Math.abs(finger.x - this.touch.x) < SWIPE.distance) return;
    this.touch.used = true;
    if (!onFoot) return;
    if (typeof this.app.together.padOf(pid) === 'number') this.app.together.swapGun(pid);
    else this.app.uiPresses.exit++;
  }
}
