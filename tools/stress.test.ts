// Crash safety (the frame loop's BROADCAST INTERRUPTED): every way to play survives thousands of steps of seeded
// random play — the test bot, random sticks and every press, idle stretches — with random commands: continues,
// gifts, rule cards, class choices, co-op leaves and joins, Dev Mode actions (the shared ones and each room's own)
// and tuning at its limits. Now and then the real renderer draws the World on a canvas that throws where Chromium
// throws, with the room's HUD and the page HUD's model, on phone and desktop screens with either camera. After every
// step: nothing threw, a plug-in room has its state, and the World is finite plain data. A failure names the run, its
// seed and the step.
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {makeStream, NEUTRAL_INPUT, nextFloat, type InputFrame, type RngState} from '../src/core/core-api.ts';
import {createRenderer, makeRoomViewRegistry, type Renderer} from '../src/render/render-api.ts';
import {ROOM_SIMS} from '../src/rooms/room-sims.ts';
import {ROOM_VIEWS} from '../src/rooms/room-views.ts';
import {botFrame} from '../src/testing/bot.ts';
import {buildTuningTable} from '../src/tuning/tuning-api.ts';
import {hudModel} from '../src/ui/hud/model/hud-model.ts';
import {CARDS, demoConfig, veteranBuild, type CardId, devEnemyCatalog, devRoomCatalog, devRunConfig, editorConfig,
  makeRoomRegistry, makeSim, newRunWorld, packLoadout, PERK_IDS, practiceConfig, routeConfig, runPlayer, SIM_TUNING,
  step, type Command, type DevLoadout, type PerkId, type RunConfig, type StepContext, type World
  } from '../src/sim/sim-api.ts';
import {installStressDocument, stressCanvas} from './stress-canvas.ts';

const decls = [...SIM_TUNING, ...ROOM_SIMS.flatMap(r => r.tuning)];
const rooms = makeRoomRegistry(ROOM_SIMS);
const ENEMIES = devEnemyCatalog(rooms).map(e => e.type);
const ROOM_IDS = devRoomCatalog(rooms).map(([id]) => id);
const PERKS: readonly (PerkId | null)[] = [...PERK_IDS, null];
// The Dev hops: each Space-bar perk, the ones that change the body or the guns most, and none.
const HOP_PERKS: readonly (PerkId | null)[] = ['deepPockets', 'samus', 'heretic', 'ripleys', 'particular',
  'weaponHog', 'gigantaur', 'tinyTim', 'sneaky', null];
const WEAPONS = ['blaster', 'minigun', 'flame', 'spread', 'rocket', 'laser', 'rapid'] as const;
const ITEMS = ['heart', 'shield', 'nuke', 'cash', 'gold', 'invulnerability', 'rocket', 'laser', 'magnet', 'nothing'];
const SHARED_ACTIONS = ['loadout', 'heal', 'refill', 'equip', 'invulnerability', 'clearProtection', 'pickup',
  'collect', 'board', 'boost', 'gift', 'finishRoom', 'unlock', 'endArrivals', 'clearEnemies', 'clearAttacks', 'spawn',
  'applyEnemies', 'applyBoss', 'phase', 'burst', 'bigBurst', 'clearEffects', 'unknownAction'];
const TRAVEL_ACTIONS = ['jump', 'tourNext', 'restart'];
const ARGS = ['', '0', '1', '2', '3', '9', '-1', 'x', 'warrior', 'wizard', 'rocket', 'laser', 'sniper'];

class Dice {
  private readonly rng: RngState;
  constructor(seed: number) { this.rng = makeStream(seed, 'stress'); }
  chance(p: number): boolean { return nextFloat(this.rng) < p; }
  int(n: number): number { return Math.floor(nextFloat(this.rng) * n); }
  pick<T>(list: readonly T[]): T { return list[this.int(list.length)] as T; }
}

function loadout(d: Dice): DevLoadout {
  return {weapon: d.pick(WEAPONS), health: 1 + d.int(5), shield: d.pick([0, 0, 30]), stored: d.pick([null, 'rocket']),
    third: d.pick([null, 'flame']), level: 1 + d.int(3), perk: d.pick(PERKS), skipIntro: d.chance(0.5)};
}

function devArg(d: Dice, action: string): string {
  if (action === 'loadout' || action === 'heal' || TRAVEL_ACTIONS.includes(action)) {
    return action === 'jump' ? d.pick(ROOM_IDS) : packLoadout(loadout(d));
  }
  if (action === 'equip') return d.pick(WEAPONS);
  if (action === 'pickup') return d.pick(ITEMS);
  if (action === 'board') return d.pick(['jeep', 'helicopter', 'tank']);
  if (action === 'boost') return `${d.pick(['damage', 'rate', 'ammo', 'speed', 'luck', 'magnet'])}:${d.int(31)}`;
  if (action === 'spawn') return `${d.pick(ENEMIES)}:${1 + d.int(8)}:${d.int(5) - 1}`;
  return d.pick(ARGS);
}

// A Dev Mode action: mostly the room's own (its boss phases, waves, props), sometimes one that changes room.
function devCommand(d: Dice, w: World): Command {
  const own = rooms.get(w.circuit.current)?.devActions.map(a => a.id) ?? [];
  let action = own.length && d.chance(0.6) ? d.pick(own) : d.pick(SHARED_ACTIONS);
  if (d.chance(0.04)) action = d.pick(TRAVEL_ACTIONS);
  return {c: 'dev', action, arg: devArg(d, action)};
}

// A Dev Mode tuning change: often a limit of the key's range, where divisions and loops are most likely to break.
function tuneCommand(d: Dice): Command {
  const decl = d.pick(decls);
  const value = decl.type === 'num' ? d.pick([decl.min, decl.max, decl.def, decl.min + (decl.max - decl.min) / 3]) :
    decl.type === 'check' ? d.chance(0.5) : d.pick(Object.keys(decl.options));
  return {c: 'tune', key: decl.key, value: JSON.stringify(value)};
}

function commands(d: Dice, w: World): Command[] {
  const out: Command[] = [], n = w.players.length, pid = d.int(n);
  if (d.chance(w.team.ended ? 0.05 : 0.003)) out.push({c: 'continue'});
  if (d.chance(0.01)) out.push({c: 'ready', pid});
  if (d.chance(0.01)) out.push({c: 'gift', pid, index: d.int(9)});
  if (d.chance(0.01)) {
    const s = makeSim(w, ctxFor(w).tuning, rooms), p = w.players[pid];
    const options = p ? s.room?.choice?.(s, p)?.options.map(o => o.id) ?? [] : [];
    out.push({c: 'choice', pid, id: options.length ? d.pick(options) : d.pick(['warrior', 'elf', 'x'])});
  }
  if (n > 1 && d.chance(0.003)) out.push(d.chance(0.5) ? {c: 'leave', pid} : {c: 'join', pid, name: `P${pid + 1}`});
  if (w.config.kind === 'dev' && d.chance(0.015)) out.push(devCommand(d, w));
  if (w.config.kind === 'dev' && d.chance(0.002)) out.push(tuneCommand(d));
  return out;
}

// Play style changes every 90 steps: the bot (with the room keys and presses), random sticks, or idle firing.
function frame(d: Dice, w: World, pid: number, style: number): InputFrame {
  if (style === 0) {
    return {...botFrame(w, pid), room: d.chance(0.03) ? 1 : 0, exit: d.chance(0.005) ? 1 : 0,
      extra: d.chance(0.03) ? d.int(256) : 0};
  }
  if (style === 1) {
    return {mx: d.int(255) - 127, my: d.int(255) - 127, aim: d.int(4096), fire: d.chance(0.7),
      action: d.chance(0.03) ? 1 + d.int(8) : 0, exit: d.chance(0.01) ? 1 : 0, room: d.chance(0.03) ? d.int(9) : 0,
      extra: d.chance(0.03) ? d.int(256) : 0, auto: d.chance(0.2)};
  }
  return {...NEUTRAL_INPUT, fire: style === 2, aim: (w.tick * 37) % 4096, auto: true};
}

// The first value in the World that is not finite plain data, as a path ('' when there is none). The World crosses
// the network and is hashed as plain data: NaN, a hole in a list, a function or a class instance breaks both.
function badValue(v: unknown, path = 'world'): string {
  if (typeof v === 'number') return Number.isFinite(v) ? '' : `${path} = ${v}`;
  if (typeof v === 'function' || typeof v === 'symbol' || typeof v === 'bigint') return `${path} is a ${typeof v}`;
  if (!v || typeof v !== 'object') return '';
  const list = Array.isArray(v);
  if (!list && Object.getPrototypeOf(v) !== Object.prototype) return `${path} is not plain data`;
  for (const [k, x] of Object.entries(v)) {
    const bad = list && x === undefined ? `${path}.${k} is undefined` : badValue(x, `${path}.${k}`);
    if (bad) return bad;
  }
  return '';
}

// Once a plug-in room is entered, it and each player carry the room's own state.
function missingRoomState(w: World): string {
  const r = rooms.get(w.circuit.current);
  if (!r || !w.circuit.started) return '';
  if (w.room === null) return `${r.id} has no room state`;
  const p = r.initPlayer ? w.players.find(q => q.room === null) : undefined;
  return p ? `${r.id}: player ${p.pid} has no room state` : '';
}

const contexts = new WeakMap<World, StepContext>();
const ctxFor = (w: World) => contexts.get(w) as StepContext;
let renderer: Renderer;

// The screens a frame is drawn on: desktop, a phone either way round, a window shrunk to nothing and a small phone
// with deep safe-area insets [width, height, pixel ratio, top inset].
const SCREENS: readonly [number, number, number, number][] = [[1280, 720, 2, 0], [390, 844, 3, 44], [844, 390, 3, 0],
  [0, 0, 1, 0], [320, 480, 2, 300]];

// The World as a player sees it, with the page HUD's model (the app reads it every 80 ms): now and then on another
// screen or with the other camera (close or turned), with touch sticks or the mouse crosshair, effects on or off.
function draw(look: Dice, w: World, pid: number, t: number): void {
  const s = makeSim(w, ctxFor(w).tuning, rooms), me = w.players[pid];
  const roomHud = me && s.room?.hud ? s.room.hud(s, me) : null;
  if (me) hudModel(s, me);
  if (look.chance(0.05)) {
    const [sw, sh, dpr, top] = look.pick(SCREENS);
    renderer.resize(sw, sh, dpr, {t: top, r: 0, b: top / 2, l: 0});
  }
  if (look.chance(0.05)) renderer.camera.toggle();
  const touch = look.chance(0.3), stick = (x: number) => (touch && look.chance(0.7) ?
    {x, y: 300, dx: look.int(3) - 1, dy: look.int(3) - 1} : null);
  renderer.draw(w, pid, 1 / 60, t, {effects: look.chance(0.8), glow: look.chance(0.5), damageNumbers: true,
    arenaHud: true, touchSticks: {move: stick(90), aim: stick(300), radius: 44}, roomHud, showHud: look.chance(0.9),
    pointer: touch ? null : {x: look.int(1280), y: look.int(720)}, touch});
}

// A fresh World, as the app starts a run (the renderer's effects cleared, the tuning table new).
function begin(config: RunConfig, seed: number): World {
  const w = newRunWorld(config, seed);
  contexts.set(w, {tuning: buildTuningTable(decls), rooms});
  renderer.clearEffects();
  return w;
}

// Over for good: won, or lost without a free credit (the results screen then offers a new run).
const over = (w: World) => w.team.ended && (w.team.win || w.team.continues <= 0);

// Plays a run for this many steps, starting it again a second after it is over; returns the first problem ('' when
// it survived). hop > 0: a Dev test jumps to a random room (secret rooms included) every hop steps, restored to full
// health, so rooms are left in every state.
function play(label: string, config: RunConfig, seed: number, steps: number, hop = 0): string {
  const d = new Dice(seed), look = new Dice(seed + 7919);
  let w = begin(config, seed), i = 0, style = 0, idle = 0, live = 0;
  try {
    for (; i < steps; i++) {
      if (over(w) && ++idle > 60) { w = begin(config, seed + i); idle = 0; }
      if (i % 90 === 0) style = d.int(4);
      const frames = w.players.map(p => frame(d, w, p.pid, style)), cmds = commands(d, w);
      if (hop && i % hop === hop - 1) {
        cmds.push({c: 'dev', action: 'jump', arg: d.pick(ROOM_IDS)}, {c: 'dev', action: 'heal', arg: ''});
      }
      renderer.onEvents(step(w, frames, cmds, ctxFor(w)), w);
      const bad = missingRoomState(w) || (i % 30 === 0 ? badValue(w) : '');
      if (bad) throw new Error(bad);
      if (i % 45 === 0) draw(look, w, d.int(w.players.length), i * 16);
      if (!w.team.ended) live++;
    }
    return badValue(w) || (live < steps * 0.6 ? `${label}: the show was on for only ${live} of ${steps} steps` : '');
  } catch (error) {
    return `${label} (seed ${seed}, step ${i}, ${w.circuit.current}/${w.phase}): ${(error as Error).message}`;
  }
}

type Run = [label: string, config: RunConfig, steps: number];

// The show solo and as a team, and a team of Veterans (every upgrade, four guns) with every Challenge Card.
function routeRuns(): Run[] {
  // Without a build a contestant wears any perks given, so the team covers every perk between them.
  const kits: PerkId[][] = [['heretic', 'bankShot', 'penetrator', 'ripAndTear', 'coliseum', 'lucky'],
    ['samus', 'gigantaur', 'pilot', 'retribution', 'healthy', 'speedrunner', 'sevens'],
    ['deepPockets', 'tinyTim', 'sneaky', 'dualWield', 'crowdFavorite', 'speedster', 'itchyFinger'],
    ['ripleys', 'particular', 'weaponHog', 'timeWarp', 'pyromaniac', 'rocketeer', 'spreadShot', 'laserBeam',
      'aoeFarmer', 'magneto', 'iAmHim', 'makeEmCount']];
  const team = kits.map((perks, i) => runPlayer(`P${i + 1}`, perks));
  const vets = (['samus', 'heretic'] as PerkId[]).map((perk, i) => ({name: `V${i + 1}`,
    perks: [perk, 'bankShot', 'ripleys', 'particular'] as PerkId[], build: veteranBuild()}));
  return [['demo', demoConfig(), 2000], ['route', routeConfig([runPlayer('P1', ['ripleys'])]), 6000],
    ['route co-op', routeConfig(team, true), 6000],
    ['route veterans + cards', routeConfig(vets, true, Object.keys(CARDS) as CardId[]), 6000]];
}

// Every themed room; its practice loadouts take turns between rooms.
function practiceRuns(): Run[] {
  return ROOM_SIMS.flatMap((r, i): Run[] => {
    const l = r.practice[i % Math.max(1, r.practice.length)];
    return l ? [[`practice ${r.id}/${l.id}`, practiceConfig(r.id, 'P1', l.health, l.weapon, l.id), 2400]] : [];
  });
}

// Every room a Dev test can start in (data rooms, plug-in rooms, their secret rooms), and the tour.
function devRuns(): Run[] {
  const out = ROOM_IDS.map((id, i): Run => [`dev ${id}`, devRunConfig({room: id, entry: (i % 4) as 0 | 1 | 2 | 3,
    tour: false, loadout: loadout(new Dice(i))}), 2000]);
  out.push(['dev tour', devRunConfig({room: 'money', entry: 2, tour: true, loadout: loadout(new Dice(99))}), 4000]);
  return out;
}

// Rooms as the editor hands them to a test (checked there): each spawn mode, the Watch option, odd door lists.
function editorRuns(): Run[] {
  const base = {id: 'editor-test', name: 'STRESS ROOM', arena: 'pit', color: '#69e3d1', weapon: 'rocket', entry: 1,
    hazard: 'air', cap: 24, target: [6, 14], burst: 3, interval: 0.5, duration: 30, cycle: 18, doors: [0, 1, 2, 3],
    mix: [{type: 'grunt', weight: 3, from: 0}, {type: 'gunner', weight: 1, from: 4}, {type: 'jeep', weight: 1,
      from: 8}],
    overrides: [{type: 'tank', at: 5, every: 0}], initialEnemies: [{type: 'runner', x: 300, y: 200, facing: 0}],
    waves: [{type: 'zombie', at: 0, every: 2, until: 20, count: 3, doors: [0, 2]},
      {type: 'mine', at: 1, every: 0, until: 1, count: 2, doors: [3]}], watch: false};
  const room = (patch: Record<string, unknown>, perk: PerkId | null = 'deepPockets') =>
    editorConfig({...base, ...patch}, 'P1', perk);
  return [['editor adaptive', room({mode: 'adaptive'}), 2000],
    ['editor schedule', room({mode: 'schedule', doors: [2]}), 2000],
    ['editor layout, no perk', room({mode: 'layout', entry: 3}, null), 2000],
    ['editor watch', room({mode: 'adaptive', watch: true}), 2000]];
}

// Dev tests that jump to a random room every few seconds, one per hop perk (and none).
function hopRuns(): Run[] {
  return HOP_PERKS.map((perk, i): Run => [`dev hop ${perk ?? 'none'}`, devRunConfig({room: ROOM_IDS[i * 3] ?? 'money',
    entry: 2, tour: false, loadout: {...loadout(new Dice(i)), perk}}), 3000]);
}

// Many agents may run the tests at once on one machine: a generous timeout per group.
const GROUP_MS = 60_000;

// Simulated time: a busy machine may take longer, so the guard against hangs is generous (plan 0.4).
const SLOW = {timeout: 60_000};

describe('crash safety under random play', SLOW, () => {
  let restore: () => void = () => undefined;
  beforeAll(() => {
    restore = installStressDocument();
    renderer = createRenderer(stressCanvas(), makeRoomViewRegistry(ROOM_VIEWS), rooms);
    renderer.resize(1280, 720, 2, {t: 0, r: 0, b: 0, l: 0});
  });
  afterAll(() => restore());

  const groups: [string, () => Run[], number][] = [
    ['the title demo and the route, solo and four-player co-op', routeRuns, 0],
    ['practice in every themed room', practiceRuns, 0],
    ['Dev tests of every room, secret rooms included, and the tour', devRuns, 0],
    ['editor tests in each spawn mode', editorRuns, 0],
    ['Dev tests hopping between rooms, drawn in portrait', hopRuns, 170],
  ];
  groups.forEach(([name, list, hop], g) => it(name, () => {
    if (hop) renderer.resize(390, 844, 3, {t: 40, r: 0, b: 20, l: 0});
    const problems = list().map(([label, config, steps], i) => play(label, config, 1000 * g + i, steps, hop));
    expect(problems.filter(Boolean)).toEqual([]);
  }, GROUP_MS));

  it('catches what it looks for: NaN or non-plain data deep in the World, canvas calls Chromium rejects', () => {
    const w = newRunWorld(practiceConfig('money', 'P1'), 1);
    expect(badValue(w)).toBe('');
    (w.enemies as unknown[]).push({id: 1, x: 5, y: NaN});
    expect(badValue(w)).toBe('world.enemies.0.y = NaN');
    w.enemies.length = 0;
    w.room = {marks: [1, undefined]};
    expect(badValue(w)).toBe('world.room.marks.1 is undefined');
    w.room = {grid: new Uint8Array(4)};
    expect(badValue(w)).toBe('world.room.grid is not plain data');
    const g = stressCanvas().getContext('2d') as CanvasRenderingContext2D, empty = stressCanvas();
    empty.width = Number.NaN;
    expect(() => g.arc(0, 0, -1, 0, 1)).toThrow(/radius/);
    expect(() => g.drawImage(empty, 0, 0)).toThrow(/0x150/);
    expect(() => g.createRadialGradient(0, 0, 0, 0, 0, Number.NaN)).toThrow(/finite/);
    expect(() => g.createLinearGradient(0, 0, 1, 1).addColorStop(0.5, 'rgba(1,2,3')).toThrow(/parse/);
  });
});
