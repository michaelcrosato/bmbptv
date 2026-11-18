// Drives the whole renderer against a recording canvas in Node: every layer, every entity look, room view hooks,
// the turned camera, co-op, pause and the effects setting. It checks what is drawn, not how it looks.
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {newRunWorld, routeConfig, runPlayer, type Bullet, type Enemy, type FxEvent, type Player, type Ride,
  type World} from '../../sim/sim-api.ts';
import {doorLight} from '../arena/door-art.ts';
import {makeRoomViewRegistry, THEMED_RAILS, type RenderOptions, type RoomView} from '../render-api.ts';
import {paintShowArt} from '../show-art/show-art.ts';
import {RoomLookup} from '../arena/room-looks.ts';
import {Camera} from '../camera/camera.ts';
import {FxLayer} from '../effects/fx-layer.ts';
import {GunArt} from '../entities/gun-art.ts';
import {drawStudioContestant} from '../entities/player-art.ts';
import {SpriteCache} from '../sprites/sprite-cache.ts';
import type {TextCache} from '../sprites/text-cache.ts';
import {ActorPass, contestantVisible} from './actor-pass.ts';
import {Scene} from './scene.ts';
import {StudioRenderer} from './studio-renderer.ts';

type Call = [string, ...unknown[]];
const calls: Call[] = [];
function fakeContext(): CanvasRenderingContext2D {
  const state: Record<string, unknown> = {globalAlpha: 1};
  return new Proxy(state, {
    get(target, key: string) {
      if (key in target) return target[key];
      if (key === 'createPattern') return () => ({});
      if (key === 'measureText') return () => ({width: 10});
      return (...args: unknown[]) => { calls.push([key, ...args]); };
    },
    set(target, key: string, value) {
      target[key] = value;
      if (key === 'fillStyle') calls.push(['fillStyle', value]);
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}
function fakeCanvas(): HTMLCanvasElement {
  const ctx = fakeContext();
  return {width: 1, height: 1, getContext: () => ctx} as unknown as HTMLCanvasElement;
}

const saved = (globalThis as {document?: unknown}).document;
beforeAll(() => { (globalThis as {document?: unknown}).document = {createElement: () => fakeCanvas()}; });
afterAll(() => { (globalThis as {document?: unknown}).document = saved; });

const touchSticks = {move: {x: 60, y: 300, dx: 0.5, dy: 0}, aim: null, radius: 44};
const opts = (patch: Partial<RenderOptions> = {}): RenderOptions =>
  ({effects: true, glow: true, damageNumbers: true, touchSticks, pointer: {x: 300, y: 200}, arenaHud: true, ...patch});
const enemy = (id: number, type: string, x: number, y: number, extra: Partial<Enemy> = {}) => ({id, type, x, y,
  r: 11, hp: 1, maxHp: 3, walk: 1.3, hit: 0, spawn: 0, seed: 1, heading: 0.3, aim: 1, shootT: 0.05, tell: 0.5,
  mineT: -1, burnT: 1, claimable: false, claimT: 9, dead: false, ...extra}) as unknown as Enemy;
const seats = (n: number) => Array.from({length: n}, (_, i) => runPlayer(`P${i + 1}`, ['dualWield' as const]));
const ITEMS = ['minigun', 'flame', 'rocket', 'laser', 'spread', 'rapid', 'blaster', 'shield', 'nuke',
  'invulnerability', 'cash', 'gold', 'heart', 'car', 'tv', 'mystery'];

function busyWorld(players = 2): World {
  const w = newRunWorld(routeConfig(seats(players)), 5);
  w.phase = 'exit';
  const types = ['grunt', 'runner', 'gunner', 'zombie', 'zrunner', 'zbrute', 'mine', 'jeep', 'tank', 'tHopper'];
  types.forEach((type, i) => w.enemies.push(enemy(i + 1, type, 150 + i * 60, 200 + (i % 3) * 50)));
  w.enemies.push(enemy(20, 'mine', 400, 300, {mineT: 0.5}), enemy(21, 'helicopter', 600, 200, {claimable: true}),
    enemy(22, 'grunt', 150, 150, {spawn: 0.5, hit: 0.05}));
  ITEMS.forEach((type, i) => w.pickups.push({id: 100 + i, type, x: 120 + i * 40, y: 420, t: i % 2 ? 2 : 9, max: 14,
    bob: i, collected: false, owner: -1}));
  w.team.gifts.push({id: 1, owner: 0, boost: 'ammo', tier: 3, x: 329, y: 280, sponsor: 'TITAN MOTORS', taken: false});
  w.team.giftT = 6;
  w.hazards.push({id: 1, type: 'mark', x: 480, y: 280, r: 36, t: 0.5, max: 1.5, warn: 1.5, damage: 1, hit: false,
    source: 'air'});
  const weapons: Record<string, string> = {normal: 'rapid', laser: 'laser', rocket: 'rocket', rifle: 'rifle'};
  Object.entries(weapons).forEach(([type, weapon], i) => w.bullets.push({id: 200 + i, owner: 0, x: 300, y: 100 + i * 20,
    px: 290, py: 100, vx: 600, vy: 0, angle: 0, type, weapon, t: 1, r: 3, dead: false} as unknown as Bullet));
  w.shots.push({id: 300, x: 500, y: 500, vx: 0, vy: 100, t: 1, r: 4, type: 'core', source: 'house', dead: false});
  w.rides.push({id: 400, room: w.circuit.current, type: 'tank', hp: 1, maxHp: 1, ttl: 12.2, x: 800, y: 420,
    heading: 0} as Ride);
  w.circuit.portals = [{side: 0, to: 'motor', label: {id: 'door.next', values: {room: {id: 'room.motor.short'}}},
    kind: 'route'}, {side: 3, to: 'fanclub', label: {id: 'room.fanclub.short'}, kind: 'secret'}];
  const [a, b] = w.players as [Player, Player];
  Object.assign(a, {shield: 5, invulnerabilityT: 3, adrenaline: 20, weapon: 'minigun', fireT: 0.04});
  if (b) Object.assign(b, {rollT: 0.2, rollAim: 1, x: 600, y: 400});
  return w;
}

const fxEvents: FxEvent[] = [
  {k: 'fx', fx: 'spark', x: 1, y: 1, color: '#fff', count: 4, speed: 90},
  {k: 'fx', fx: 'smoke', x: 1, y: 1, color: '#839082', size: 5, life: 0.6, rise: 25},
  {k: 'fx', fx: 'explode', x: 9, y: 9, r: 40, color: '#f00'}, {k: 'fx', fx: 'decal', x: 5, y: 5, kind: 1},
  {k: 'fx', fx: 'float', x: 5, y: 5, text: {id: 'pickup.shield_up'}, color: '#fff', size: 1},
  {k: 'fx', fx: 'damage', x: 5, y: 5, r: 11, amount: 2, shield: false}, {k: 'fx', fx: 'shake', amount: 8},
  {k: 'fx', fx: 'flash', amount: 0.2}, {k: 'fx', fx: 'wipe', x: 480, y: 280, color: '#6ef1d2'},
  {k: 'fx', fx: 'tracer', x: 1, y: 1, ex: 90, ey: 9, color: '#f6e3a0'},
  {k: 'fx', fx: 'bolt', x: 100, y: 100, ex: 300, ey: 180, color: '#9fd8ff'},
  {k: 'fx', fx: 'flame', x: 400, y: 280, angle: 0, spread: 0.34, reach: 172},
  {k: 'fx', fx: 'muzzle', x: 5, y: 5, angle: 0, color: '#fff', count: 2},
  {k: 'fx', fx: 'room', name: 'burst', x: 5, y: 5, seed: 3, a: 0, b: 0, color: '#fff'},
];

function renderer(views: RoomView[] = []): StudioRenderer {
  const r = new StudioRenderer(fakeCanvas(), makeRoomViewRegistry(views), null);
  r.resize(1280, 720, 2, {t: 0, r: 0, b: 0, l: 0});
  return r;
}

describe('renderer', () => {
  it('draws a busy co-op room in landscape and in the turned portrait view', () => {
    const r = renderer(), w = busyWorld(4);
    r.onEvents(fxEvents, w);
    calls.length = 0;
    expect(() => r.draw(w, 0, 1 / 60, 0, opts())).not.toThrow();
    expect(calls.filter(c => c[0] === 'drawImage').length).toBeGreaterThan(40);
    r.resize(390, 844, 3, {t: 40, r: 0, b: 20, l: 0});
    r.camera.choice.portrait = 'all';
    w.tick++;
    expect(() => r.draw(w, 1, 1 / 60, 16, opts({effects: false}))).not.toThrow();
    expect(r.camera.view.rotation).toBeCloseTo(Math.PI / 2);
  });

  it('draws the title demo and the transition card without errors', () => {
    const r = renderer(), demo = busyWorld(1);
    demo.config.kind = 'demo';
    expect(() => r.draw(demo, 0, 1 / 60, 0, opts())).not.toThrow();
    const w = busyWorld(1);
    w.phase = 'transition';
    w.circuit.travel = {to: 'finish', entry: 2};
    calls.length = 0;
    r.draw(w, 0, 1 / 60, 0, opts());
    expect(calls.some(c => c[0] === 'fillStyle' && c[1] === '#07101bed')).toBe(true);
  });

  it('notes a practice run is not saved, on a plate that keeps it readable; a real show has no note', () => {
    const r = renderer(), plate = () => calls.some(c => c[0] === 'fillStyle' && c[1] === '#07121dd9');
    const w = busyWorld(1);
    calls.length = 0;
    r.draw(w, 0, 1 / 60, 0, opts());
    expect(plate()).toBe(false);
    w.config.records = false;
    w.tick++;
    calls.length = 0;
    r.draw(w, 0, 1 / 60, 16, opts());
    expect(plate()).toBe(true);
    // Where the plate lands: the bottom centre, except on a short touch screen, where the touch buttons stand there
    // (from 64 px left of centre): then it ends 72 px left of centre. [x, y, width] of the plate.
    const plateAt = (touch: boolean) => {
      w.tick++;
      calls.length = 0;
      r.draw(w, 0, 1 / 60, 32, opts({touch}));
      const at = calls.findIndex(c => c[0] === 'fillStyle' && c[1] === '#07121dd9');
      return calls.slice(at).find(c => c[0] === 'fillRect')?.slice(1, 4);
    };
    expect(plateAt(true)).toEqual([Math.round(640 - 88.5), 720 - 14 - 3, 177]);
    r.resize(844, 390, 2, {t: 0, r: 0, b: 0, l: 0});
    expect(plateAt(false)).toEqual([Math.round(422 - 88.5), 390 - 14 - 3, 177]);
    expect(plateAt(true)).toEqual([422 - 72 - 177, 390 - 14 - 3, 177]);
  });

  it('holds still while the World is paused: no shake, no flash, effects frozen', () => {
    const r = renderer(), w = busyWorld(1);
    r.draw(w, 0, 1 / 60, 0, opts());
    r.onEvents([{k: 'fx', fx: 'shake', amount: 8}, {k: 'fx', fx: 'flash', amount: 0.2}], w);
    for (let i = 0; i < 12; i++) r.draw(w, 0, 1 / 60, i * 16, opts());
    calls.length = 0;
    r.draw(w, 0, 1 / 60, 300, opts());
    expect(calls.some(c => c[0] === 'fillStyle' && c[1] === '#dfffe6')).toBe(false);
    w.tick++;
    calls.length = 0;
    r.draw(w, 0, 1 / 60, 316, opts());
    expect(calls.some(c => c[0] === 'fillStyle' && c[1] === '#dfffe6')).toBe(true);
    w.tick++;
    calls.length = 0;
    r.draw(w, 0, 1 / 60, 332, opts({effects: false}));
    expect(calls.some(c => c[0] === 'fillStyle' && c[1] === '#dfffe6')).toBe(false);
  });

  it('calls every room view hook in layer order and hands it the shared kit', () => {
    const order: string[] = [], w = busyWorld(2);
    const view: RoomView = {
      id: w.circuit.current, rail: null,
      surround: () => { order.push('surround'); return true; },
      floor: () => { order.push('floor'); return true; },
      doors: () => { order.push('doors'); return true; },
      below: (g, world, d) => { order.push('below'); d.kit.gift(g, world.team.gifts[0] as never, world); },
      pickup: () => { order.push('pickup'); return false; },
      enemy: (g, e, world, d) => { order.push('enemy'); d.kit.enemy(g, e, world); return true; },
      player: () => { order.push('player'); return false; },
      shots: (g, world, d) => { order.push('shots'); d.kit.shots(g, world); return true; },
      above: (g, world, d) => {
        order.push('above');
        d.kit.effects(g, world);
        d.kit.rail(g, {fill: '#000', line: '#fff', gridAlpha: 0.2, cell: 40});
      },
      markers: () => [{x: -500, y: 280, label: {id: 'room.tilt.marker.ball'}, color: '#fff'}],
      overlay: () => { order.push('overlay'); },
      fx: () => { order.push('fx'); },
    };
    const r = renderer([view]);
    r.onEvents(fxEvents, w);
    r.draw(w, 0, 1 / 60, 0, opts());
    const firsts = [...new Set(order)];
    expect(firsts).toEqual(['fx', 'surround', 'floor', 'doors', 'below', 'pickup', 'enemy', 'player', 'shots',
      'above', 'overlay']);
  });

  it('shows the contestant stage instead of the arena while the walk-on holds the show', () => {
    const r = renderer(), w = busyWorld(2);
    w.broadcast.entrance = {n: 90, t: 1.5, duration: 4.6, ready: []};
    calls.length = 0;
    r.draw(w, 0, 1 / 60, 0, opts());
    const fills = calls.filter(c => c[0] === 'fillStyle').map(c => c[1]);
    expect(fills).toContain('#070f29');
    expect(fills).toContain('#ed2998');
    expect(fills).not.toContain('#2c3e43'); // no studio rail
    w.broadcast.entrance = null;
    calls.length = 0;
    r.draw(w, 0, 1 / 60, 16, opts());
    expect(calls.filter(c => c[0] === 'fillStyle').map(c => c[1])).toContain('#2c3e43');
  });

  it('a room that only restyles the rail gets its rail over the studio floor, and its fill all around', () => {
    const w = busyWorld(1), images = (views: RoomView[]) => {
      const r = renderer(views);
      r.draw(w, 0, 1 / 60, 0, opts());
      calls.length = 0;
      w.tick++;
      r.draw(w, 0, 1 / 60, 16, opts());
      return calls;
    };
    const plain = images([]).filter(c => c[0] === 'drawImage').length;
    const themed = images([{id: w.circuit.current, rail: THEMED_RAILS.tilt}]);
    expect(themed.filter(c => c[0] === 'drawImage').length).toBe(plain + 1);
    expect(themed.some(c => c[0] === 'fillStyle' && c[1] === '#153b39')).toBe(true);
  });

  it('builds the show art for the menus', () => {
    const art = paintShowArt();
    expect(Object.keys(art).sort()).toEqual(['menuLogo', 'paper', 'prizeIcon', 'splashLogo', 'stage']);
    expect(art.prizeIcon('toaster')?.width).toBe(16); // Player records' prize shelf: one 16 x 16 cell per prize
    expect(art.prizeIcon('no such prize')).toBeNull();
  });
});

describe('draw order and door lights', () => {
  it('sorts actors so the lower one on screen is drawn later', () => {
    const w = busyWorld(2), pass = new ActorPass();
    w.enemies.length = 0;
    w.enemies.push(enemy(1, 'grunt', 100, 400), enemy(2, 'grunt', 900, 100), enemy(3, 'grunt', 0, 0, {dead: true}));
    const flat = pass.collect(w, 0, 1, false).map(s => s.depth);
    expect(flat).toEqual([...flat].sort((a, b) => a - b));
    expect(pass.collect(w, 0, 1, false).filter(s => s.kind === 0)).toHaveLength(2);
    const turned = pass.collect(w, 1, 0, false).filter(s => s.kind === 0).map(s => w.enemies[s.index]?.x);
    expect(turned).toEqual([100, 900]);
  });

  it('shows downed contestants (they lie where they fell) and hides seats that left', () => {
    const p = {connected: true, deadT: 0, hp: 0} as Player;
    expect(contestantVisible(p)).toBe(true);
    expect(contestantVisible({...p, hp: 2, deadT: 0.3})).toBe(true);
    expect(contestantVisible({...p, connected: false})).toBe(false);
  });

  it('keeps a co-op tag on screen through a roll and the hit-grace blink', () => {
    const labels: string[] = [];
    const text = {draw: (_g: unknown, label: string) => { labels.push(label); }} as unknown as TextCache;
    const sc = new Scene({sprites: new SpriteCache(), text, guns: new GunArt(), fx: new FxLayer(),
      rooms: new RoomLookup(null), camera: new Camera()});
    sc.coop = true;
    const w = busyWorld(2), [a, b] = w.players as [Player, Player];
    drawStudioContestant(fakeContext(), b, w, sc);
    Object.assign(a, {invuln: 1, invulnerabilityT: 0});
    drawStudioContestant(fakeContext(), a, w, sc);
    expect(labels).toEqual(['P2', 'P1 / YOU']);
  });

  it('draws a Gigantaur or Tiny Tim to the size of their body, and Dual Wield with a gun in each hand', () => {
    const sc = new Scene({sprites: new SpriteCache(), text: {draw: () => undefined} as unknown as TextCache,
      guns: new GunArt(), fx: new FxLayer(), rooms: new RoomLookup(null), camera: new Camera()});
    const w = busyWorld(1), p = {...w.players[0] as Player, invuln: 0, weapon: 'blaster' as const};
    const scales = () => calls.filter(c => c[0] === 'scale').map(c => c[1]);
    for (const [r, size] of [[40, 4], [2.5, 0.25], [10, undefined]] as const) {
      calls.length = 0;
      drawStudioContestant(fakeContext(), {...p, r}, w, sc);
      expect(scales()).toEqual(size === undefined ? [] : [size]);
    }
    const guns: number[] = [];
    sc.guns.draw = (_g, x) => { guns.push(x); };
    drawStudioContestant(fakeContext(), {...p, aim: 0}, w, sc);
    drawStudioContestant(fakeContext(), {...p, aim: 0, perks: []}, w, sc);
    expect(guns).toHaveLength(3);
  });

  it('lights doors by state: exit, secret exit, arriving enemy, idle', () => {
    const idle = {open: 0, timer: 0, warn: 0};
    expect(doorLight(idle, {side: 0, to: 'x', label: {id: 'door.cash_out'}, kind: 'route'})).toBe('#6ef1d2');
    expect(doorLight(idle, {side: 3, to: 'x', label: {id: 'door.cash_out'}, kind: 'secret'})).toBe('#d2a2ef');
    expect(doorLight({...idle, warn: 0.2}, undefined)).toBe('#ff678d');
    expect(doorLight(idle, undefined)).toBe('#d3b355');
  });
});
