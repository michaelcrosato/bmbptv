import {describe, expect, it} from 'vitest';
import type {HubSettings, TriggerEffect} from '../../aihub/aihub-api.ts';
import {defaultSettings, type Settings} from '../../persistence/persistence-api.ts';
import {makeRoomRegistry, newRunWorld, routeConfig, runPlayer, SIM_TUNING, type Player, type SimEvent,
  type World} from '../../sim/sim-api.ts';
import {buildTuningTable} from '../../tuning/tuning-api.ts';
import type {GameApp} from '../game-app.ts';
import {GUN_TRIGGER, LIGHT, PULSES, VEHICLE_TRIGGER} from './pad-feel.data.ts';
import {blastPulse, fireTrigger, lightColor, PadLink} from './pad-link.ts';

const player = (o: Partial<Player> = {}): Player =>
  ({hp: 3, maxHp: 3, invulnerabilityT: 0, weapon: 'blaster', vehicle: null, x: 100, y: 100, ...o}) as Player;
const world = (boss = false): World => ({boss: boss ? {phase: 1, dead: false} : null}) as unknown as World;

describe('the light bar', () => {
  it('shows health from green to amber, red pulsing on the last HP, gold while protected, dark red when down', () => {
    expect(lightColor(world(), player(), 0)).toBe('#3ddc84');
    expect(lightColor(world(), player({hp: 2}), 0)).toBe('#9ec642');
    expect(lightColor(world(), player({hp: 1}), 0)).toBe(LIGHT.lastHp[0]);
    expect(lightColor(world(), player({hp: 1}), 0.3)).toBe(LIGHT.lastHp[1]);   // half a beat later: dim
    expect(lightColor(world(), player({invulnerabilityT: 4}), 0)).toBe(LIGHT.star);
    expect(lightColor(world(), player({hp: 0}), 0)).toBe(LIGHT.down);
  });

  it('turns into a siren in The House, unless the player is on the last HP', () => {
    expect(lightColor(world(true), player(), 0)).toBe(LIGHT.siren[0]);
    expect(lightColor(world(true), player(), 0.4)).toBe(LIGHT.siren[1]);
    expect(lightColor(world(true), player({hp: 1}), 0)).toBe(LIGHT.lastHp[0]);
  });
});

describe('the adaptive triggers and rumble', () => {
  it('R2 feels like the gun in hand, a pedal at the wheel, scaled by the player\'s strength', () => {
    expect(fireTrigger(player({weapon: 'shotgun'}), 1)).toEqual(GUN_TRIGGER.shotgun);
    expect(fireTrigger(player({weapon: 'minigun'}), 1).kind).toBe('vibrate');
    expect(fireTrigger(player({weapon: 'flame'}), 1).kind).toBe('resist');
    expect(fireTrigger(player({weapon: 'rocket'}), 0.5).strength).toBe(0.5);
    expect(fireTrigger(player({vehicle: {} as Player['vehicle']}), 1)).toEqual(VEHICLE_TRIGGER);
  });

  it('feels an explosion by its distance, and not at all far away', () => {
    expect(blastPulse(player(), 100, 100)).toEqual([...PULSES.blast]);
    const mid = blastPulse(player(), 290, 100);
    expect(mid?.[0]).toBeCloseTo(PULSES.blast[0] / 2);
    expect(blastPulse(player(), 600, 100)).toBeNull();
  });
});

// A DualSense held by 52in1: what the game asked of it.
function fakeHub(flags: {connected?: boolean} = {}) {
  const lights: (string | null)[] = [], triggers: [string, TriggerEffect | null][] = [];
  const dualsense = {connected: flags.connected ?? true, lightbar: true, triggers: true, motion: false, touchpad: true,
    speaker: false, aim: false, touches: [] as {id: number; x: number; y: number}[],
    light: (c: string | null) => { lights.push(c); },
    trigger: (which: string, e: TriggerEffect | null) => { triggers.push([which, e]); }};
  const hub = Object.assign(new EventTarget(), {music: 1, effects: 1, vibration: 1, dualsense});
  return {hub: hub as unknown as HubSettings, dualsense, lights, triggers};
}

function fakeApp(hub: HubSettings, settings: Partial<Settings> = {}) {
  const w = newRunWorld(routeConfig([runPlayer('P1')]), 1), rumbles: number[][] = [];
  const app = {settings: {...defaultSettings(), ...settings}, world: w as World | null, localPid: 0, mode: 'play',
    session: {holds: () => false}, input: {rumble: (...a: number[]) => { rumbles.push(a); },
      padIsDualSense: (_pad: number) => false},
    deps: {win: {AIHubSettings: hub}}, ctx: {tuning: buildTuningTable(SIM_TUNING)}, rooms: makeRoomRegistry([]),
    uiPresses: {exit: 0},
    together: {localPids: () => [0], padOf: (_pid: number): number | 'keys' | undefined => undefined,
      swapGun: (_pid: number) => undefined}};
  return {app, w, me: w.players[0] as Player, rumbles, link: new PadLink(app as unknown as GameApp)};
}

describe('the pad link', () => {
  it('pulses for a hit, going down, a new gun, a Bingo, a won show and a near blast, scaled by Vibration strength',
    () => {
      const {link, me, rumbles} = fakeApp(fakeHub().hub, {vibrationStrength: 0.5});
      link.frame(0);
      me.hp = 2;
      link.frame(16);
      expect(rumbles.at(-1)).toEqual([PULSES.hit[0] / 2, PULSES.hit[1] / 2, PULSES.hit[2]]);
      me.hp = 0;
      link.frame(32);
      expect(rumbles.at(-1)?.[2]).toBe(PULSES.down[2]);
      me.weapon = 'rocket';
      link.frame(48);
      expect(rumbles.at(-1)?.[2]).toBe(PULSES.gun[2]);
      const events: SimEvent[] = [{k: 'sound', id: 'nuke'}, {k: 'fx', fx: 'explode', x: me.x, y: me.y, r: 40,
        color: '#fff'}];
      link.onEvents(events);
      link.frame(64);
      expect(rumbles.at(-1)?.[2]).toBe(PULSES.bingo[2]);       // the strongest of the frame, once
      link.onEvents([{k: 'run', what: 'ended', won: true}]);
      link.frame(80);
      expect(rumbles.at(-1)?.[2]).toBe(PULSES.win[2]);
      expect(rumbles).toHaveLength(5);
    });

  it('on a shared screen, each player\'s hit rumbles their own controller, and the keyboard player\'s none', () => {
    const {app, link, rumbles} = fakeApp(fakeHub().hub);
    app.world = newRunWorld(routeConfig([runPlayer('P1'), runPlayer('P2')]), 1);
    app.together = {localPids: () => [0, 1], padOf: (pid: number) => (pid === 0 ? 'keys' : 2),
      swapGun: () => undefined};
    const [keys, pad] = app.world.players as [Player, Player];
    link.frame(0);
    pad.hp = 1;
    keys.hp = 1;
    link.frame(16);
    expect(rumbles).toEqual([[...PULSES.hit.slice(0, 2), PULSES.hit[2], 2]]);
  });

  it('on a shared screen, the DualSense\'s light bar, R2 and swipes follow the player holding it', () => {
    const {hub, dualsense, lights, triggers} = fakeHub(), {app, link} = fakeApp(hub);
    app.world = newRunWorld(routeConfig([runPlayer('P1'), runPlayer('P2')]), 1);
    const swapped: number[] = [];
    app.together = {localPids: () => [0, 1], padOf: (pid: number) => (pid === 0 ? 'keys' : 3),
      swapGun: (pid: number) => { swapped.push(pid); }};
    app.input.padIsDualSense = (pad: number) => pad === 3;
    const [keys, holder] = app.world.players as [Player, Player];
    keys.hp = 1;                                         // the keyboard player's last HP is not the DualSense's
    holder.weapon = 'shotgun';
    link.frame(0);
    expect(lights).toEqual(['#3ddc84']);                 // P2's full health
    expect(triggers).toContainEqual(['right', GUN_TRIGGER.shotgun]);
    dualsense.touches = [{id: 1, x: 0.2, y: 0.5}];
    link.frame(16);
    dualsense.touches = [{id: 1, x: 0.8, y: 0.5}];
    link.frame(32);
    expect(swapped).toEqual([1]);                        // P2's gun, not the keyboard player's
    expect(app.uiPresses.exit).toBe(0);
  });

  it('with no DualSense in a seat, the extras follow the local player', () => {
    const {hub, lights} = fakeHub(), {app, link} = fakeApp(hub);
    app.world = newRunWorld(routeConfig([runPlayer('P1'), runPlayer('P2')]), 1);
    app.together = {localPids: () => [0, 1], padOf: (pid: number) => (pid === 0 ? 'keys' : 3),
      swapGun: () => undefined};
    (app.world.players[1] as Player).hp = 1;
    link.frame(0);
    expect(lights).toEqual(['#3ddc84']);                 // P1's (the local player's) full health
  });

  it('never rumbles with Vibration off', () => {
    const {link, me, rumbles} = fakeApp(fakeHub().hub, {vibration: false});
    link.frame(0);
    me.hp = 1;
    link.frame(16);
    expect(rumbles).toEqual([]);
  });

  it('lights the bar and sets R2 while playing, and gives both back when play stops', () => {
    const {hub, lights, triggers} = fakeHub(), {app, link} = fakeApp(hub);
    link.frame(0);
    expect(lights).toEqual(['#3ddc84']);
    expect(triggers).toContainEqual(['right', GUN_TRIGGER.blaster]);
    link.frame(16);
    expect(lights).toHaveLength(1);                         // only changes are sent
    app.mode = 'paused';
    link.frame(32);
    expect(lights.at(-1)).toBeNull();
    expect(triggers.at(-1)).toEqual(['right', null]);
  });

  it('L2 clicks while the perk is ready, and lets go while it recharges', () => {
    const {hub, triggers} = fakeHub(), {link, me, w} = fakeApp(hub);
    me.perks = ['samus'];
    w.phase = 'combat';
    w.broadcast.entrance = null;                              // past the walk-on
    w.broadcast.briefing = null;
    w.broadcast.lock = 0;
    link.frame(0);
    expect(triggers.find(([which]) => which === 'left')?.[1]?.kind).toBe('weapon');
    me.rollCD = 2;
    link.frame(16);
    expect(triggers.at(-1)).toEqual(['left', null]);
  });

  it('follows the player\'s switches: no light bar or trigger effects when they are off', () => {
    const {hub, lights, triggers} = fakeHub(), {link} = fakeApp(hub, {lightBar: false, triggerEffects: false});
    link.frame(0);
    expect(lights).toEqual([]);
    expect(triggers).toEqual([]);
  });

  it('does nothing with the DualSense\'s extras while none is connected', () => {
    const {hub, lights, triggers} = fakeHub({connected: false}), {link} = fakeApp(hub);
    link.frame(0);
    expect([...lights, ...triggers]).toEqual([]);
  });

  it('a left or right swipe on the touchpad switches guns once per touch', () => {
    const {hub, dualsense} = fakeHub(), {app, link} = fakeApp(hub);
    dualsense.touches = [{id: 1, x: 0.2, y: 0.5}];
    link.frame(0);
    dualsense.touches = [{id: 1, x: 0.7, y: 0.5}];
    link.frame(16);
    dualsense.touches = [{id: 1, x: 0.95, y: 0.5}];
    link.frame(32);
    expect(app.uiPresses.exit).toBe(1);
    dualsense.touches = [];
    link.frame(48);
    dualsense.touches = [{id: 2, x: 0.8, y: 0.5}];
    link.frame(64);
    dualsense.touches = [{id: 2, x: 0.75, y: 0.5}];        // a tap, not a swipe
    link.frame(80);
    expect(app.uiPresses.exit).toBe(1);
  });
});
