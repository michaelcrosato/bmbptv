// The TILT view draws every layer of a live table and of the Engine fight, upright or turned (portrait), against a
// canvas stand-in; it leaves other rooms alone.
import {afterEach, describe, expect, it} from 'vitest';
import {NEUTRAL_INPUT} from '../../../core/core-api.ts';
import {buildTuningTable} from '../../../tuning/tuning-api.ts';
import {makeRoomRegistry, newRunWorld, practiceConfig, step, type World} from '../../../sim/sim-api.ts';
import {TILT_ROOM} from '../tilt-room.ts';
import {TILT_VIEW} from '../tilt-view.ts';
import type {TiltEnemy, TiltState} from '../tilt-state.ts';
import {t as say, upper} from '../../../lang/lang-api.ts';
import {drawTiltDisplay, heatLamps, tiltDisplayHead, tiltDisplayText} from './table-paint-view.ts';
import {RETURN_SIGNS} from './table-props-view.ts';

type Below = Parameters<NonNullable<typeof TILT_VIEW.below>>;
type Ctx = Below[0];
type DrawInfo = Below[2];

function stubCtx(): {g: Ctx; calls: () => number} {
  let n = 0;
  const gradient = {addColorStop: () => { n++; }};
  const g = new Proxy({}, {
    get: (_t, key) => String(key).startsWith('create') ? () => gradient : () => { n++; },
    set: () => true,
  }) as unknown as Ctx;
  return {g, calls: () => n};
}

function info(rotation: number, effects = true): DrawInfo {
  return {t: 1.3, dt: 1 / 60, effects, glow: effects, localPid: 0, coop: false,
    view: {w: 960, h: 560, rotation, scale: 1},
    upright: (_g: Ctx, _x: number, _y: number, paint: () => void) => paint(),
    spark: () => undefined, float: () => undefined} as unknown as DrawInfo;
}

function table(loadout: string, steps: number): World {
  const c = {tuning: buildTuningTable(TILT_ROOM.tuning), rooms: makeRoomRegistry([TILT_ROOM])};
  const w = newRunWorld(practiceConfig('tilt', 'P1', 5, 'blaster', loadout), 7);
  step(w, [NEUTRAL_INPUT], [], c);
  w.broadcast.briefing = null;
  for (let i = 0; i < steps; i++) step(w, [{...NEUTRAL_INPUT, fire: true, room: i % 50 ? 0 : 1}], [], c);
  return w;
}

function drawAll(w: World, d: DrawInfo): number {
  const {g, calls} = stubCtx();
  expect(TILT_VIEW.surround?.(g, w, d)).toBe(true);
  expect(TILT_VIEW.floor?.(g, w, d)).toBe(true);
  TILT_VIEW.below?.(g, w, d);
  for (const e of w.enemies) TILT_VIEW.enemy?.(g, e, w, d);
  TILT_VIEW.fx?.({k: 'fx', fx: 'room', name: 'bumper', x: 340, y: 226, seed: 3, a: 0, b: 1, color: '#f3b857'}, d);
  TILT_VIEW.fx?.({k: 'fx', fx: 'room', name: 'burst', x: 480, y: 300, seed: 9, a: 1.5, b: 1, color: '#ffffff'}, d);
  TILT_VIEW.above?.(g, w, d);
  return calls();
}

const realDocument = (globalThis as {document?: unknown}).document;
afterEach(() => { (globalThis as {document?: unknown}).document = realDocument; });

describe('the TILT view', () => {
  it('draws the table, the display, enemies, balls and bursts, upright or turned', () => {
    const {g} = stubCtx();
    (globalThis as {document?: unknown}).document = {createElement: () => ({getContext: () => g})};
    const w = table('', 600), t = w.room as TiltState;
    expect(t.balls.length + w.enemies.length).toBeGreaterThan(0);
    const thief = w.enemies.find(e => e.type === 'tThief');
    if (thief) (thief.room as TiltEnemy).carry = true;
    for (const rotation of [0, Math.PI / 2]) expect(drawAll(w, info(rotation))).toBeGreaterThan(500);
    t.lockT = 2; t.stage = 'multiball';
    expect(drawAll(w, info(0, false))).toBeGreaterThan(300);
  });

  it('draws the Engine open, glowing before it opens, and armoured', () => {
    const w = table('engine', 200), e = w.enemies.find(q => q.type === 'tEngine');
    if (!e) throw new Error('no Engine');
    const er = e.room as TiltEnemy;
    for (const look of [{open: true, warm: false}, {open: false, warm: true}, {open: false, warm: false, phase: 3}]) {
      Object.assign(er, look);
      const {g, calls} = stubCtx();
      expect(TILT_VIEW.enemy?.(g, e, w, info(0))).toBe(true);
      expect(calls()).toBeGreaterThan(50);
    }
  });

  it('puts the Engine bar and the core hint on the display in the fight (the page bar would cover it)', () => {
    const w = table('engine', 200), t = w.room as TiltState, e = w.enemies.find(q => q.type === 'tEngine');
    if (!e) throw new Error('no Engine');
    t.noticeT = 0;
    Object.assign(e, {hp: e.maxHp / 2, spawn: 0});
    Object.assign(e.room as TiltEnemy, {open: true, pause: 0, phase: 2});
    const shown = tiltDisplayText(w, t, true); // the display's pixel font shows capitals
    expect({...shown, head: upper(shown.head)}).toEqual({head: 'TILT ENGINE 2/3', sub: say('room.tilt.hint_open'),
      engine: 0.5});
    (e.room as TiltEnemy).open = false;
    expect(tiltDisplayText(w, t, true).sub).toBe(say('room.tilt.hint_closed'));
    expect(tiltDisplayText(table('', 10), t, true).engine).toBe(-1);
  });

  it('leaves other rooms alone', () => {
    const w = {circuit: {current: 'money'}, room: null, enemies: []} as unknown as World, {g} = stubCtx();
    expect(TILT_VIEW.floor?.(g, w, info(0))).toBe(false);
    expect(TILT_VIEW.surround?.(g, w, info(0))).toBe(false);
  });
});

describe('the ball return sign', () => {
  it('stands either side of the south door (drawn over the drain, x 429-531), never under it, in any language', () => {
    expect(RETURN_SIGNS.map(s => say(s.id))).toEqual(['Ball return', 'Players are safe']);
    for (const s of RETURN_SIGNS) {
      const [from, to] = [s.x - s.width / 2, s.x + s.width / 2];   // fitted: never wider than its width
      expect(to <= 429 || from >= 531).toBe(true);
      expect(from).toBeGreaterThanOrEqual(12);
      expect(to).toBeLessThanOrEqual(948);
    }
  });
});

describe('the dot-matrix display in any language', () => {
  it('puts the heat lamps after their label, closer together for a long label, and before the combo corner', () => {
    const english = 4 * 6 - 1;                                   // "HEAT" in the pixel font: 4 glyphs, 6 px apart
    expect(heatLamps(english)).toEqual({x: 364, pitch: 9});      // the lamps where they always were
    const long = heatLamps(80);
    expect(long.x).toBe(336 + 80 + 5);
    expect(long.x + 20 * long.pitch).toBeLessThanOrEqual(548);    // all 20 lamps still fit before the combo tag
  });

  it('shows a notice as its headline and, under it, its own second-row line, so no translation can merge them', () => {
    const w = table('', 1), t = w.room as TiltState;
    Object.assign(t, {notice: {id: 'room.tilt.circuit', values: {circuits: 2}}, noticeT: 2});
    expect(tiltDisplayText(w, t, true)).toMatchObject({head: say('room.tilt.circuit', {circuits: 2}),
      sub: say('room.tilt.circuit.sub')});
    Object.assign(t, {notice: {id: 'room.tilt.closer'}});
    expect(tiltDisplayText(w, t, true)).toMatchObject({head: say('room.tilt.closer'), sub: ''});
  });

  it('keeps the headline clear of the second row and inside the screen (y 30-71) in any script', () => {
    expect(tiltDisplayHead('BALL HELD')).toEqual({y: 33, z: 1.5});   // the pixel font: rows 33-43.5, the next at 47
    // The device font's ink over and under the line, by font size in px, measured in Chromium (system-ui) for the
    // Arabic and Chinese test languages' display lines; Chinese is drawn at 12 px or more.
    const ink = {ar: {12: [10, 3], 10: [8, 3]}, zh: {12: [10, 2]}} as const;
    for (const [script, text, px] of [['ar', 'يظمما ياصصق زرققي', 10], ['zh', '年对不年会出是过时', 12]] as const) {
      const head = tiltDisplayHead(text), line = head.y + 7 * head.z, [up, down] = ink[script][12];
      const row = (y: number) => {   // a size-1 row at y: its line at y + 7, in the device font of px
        const [u, d] = (ink[script] as Record<number, readonly [number, number]>)[px] as readonly [number, number];
        return {top: y + 7 - u, bottom: y + 7 + d};
      };
      expect(Math.max(9, Math.round(10 * head.z))).toBe(12);
      expect(line - up).toBeGreaterThanOrEqual(30);                      // inside the screen's top
      expect(line + down).toBeLessThan(row(47).top);                     // clear of the second row
      expect(row(47).bottom).toBeLessThan(row(60).top);                  // which is clear of the heat row
      expect(row(60).bottom).toBeLessThanOrEqual(71);                    // inside the screen's bottom
    }
  });

  it('clips everything it draws to its screen, so a long translated line never runs past the frame', () => {
    const calls: string[] = [];
    const record = (key: string) => (...a: unknown[]) => { calls.push(`${key}(${a.slice(0, 4).join(',')})`); };
    const g = new Proxy({}, {get: (_t, key) => String(key).startsWith('create') ?
      () => ({addColorStop: () => undefined}) : record(String(key)), set: () => true}) as Ctx;
    const w = table('', 1);
    drawTiltDisplay(g, w, w.room as unknown as TiltState, info(0));
    const clip = calls.indexOf('clip()'), text = calls.findIndex((c, i) => i > clip && /^(fillRect|fillText)/.test(c));
    expect(calls).toContain('rect(330,30,300,41)');
    expect(clip).toBeGreaterThan(-1);
    expect(text).toBeGreaterThan(clip);
  });
});
