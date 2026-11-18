import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {PAD} from './bindings.data.ts';
import {InputDevices} from './devices.ts';
import type {UiAction} from './input-types.ts';

// A standard-mapping pad the test presses buttons and pushes sticks on.
function fakePad(index: number) {
  return {connected: true, id: 'Generic USB Joystick', index, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0],
    buttons: Array.from({length: 18}, () => ({pressed: false, touched: false, value: 0}))};
}
type Fake = ReturnType<typeof fakePad>;
let plugged: Fake[] = [];
const plug = (...pads: Fake[]) => { plugged = pads; };

// The devices on a stand-in canvas and window (no page in these tests), with every UI action written down.
function devices(): {input: InputDevices; win: EventTarget; sent: [UiAction, number | undefined][]} {
  const win = new EventTarget(), sent: [UiAction, number | undefined][] = [];
  const canvas = Object.assign(new EventTarget(), {focus: () => undefined,
    getBoundingClientRect: () => ({left: 0, top: 0, width: 960, height: 540})});
  const input = new InputDevices(canvas as unknown as HTMLElement, win as unknown as Window);
  input.onAction((action, _e, pad) => { sent.push([action, pad]); return true; });
  return {input, win, sent};
}
const key = (win: EventTarget, type: 'keydown' | 'keyup', code: string) =>
  win.dispatchEvent(Object.assign(new Event(type), {code, repeat: false, ctrlKey: false, altKey: false,
    metaKey: false}));

beforeEach(() => {
  vi.stubGlobal('navigator', {getGamepads: () => [...plugged]});
  vi.stubGlobal('Element', class {});
});
afterEach(() => vi.unstubAllGlobals());

describe('one player', () => {
  it('mixes the pad in use into the keyboard\'s player, and its presses join the keyboard\'s', () => {
    const a = fakePad(0);
    plug(a);
    const {input, win} = devices();
    input.setPlaying(true);
    input.poll();
    key(win, 'keydown', 'KeyW');
    a.axes = [0.9, 0, 0, 0];
    a.buttons[PAD.bumperL]!.pressed = true;
    input.poll();
    const raw = input.read();
    expect(raw.move.x).toBeCloseTo(0.9);              // the stick wins over W
    expect([raw.action, raw.device]).toEqual([1, 'pad']);
    expect(input.readPad(0)).toBeNull();               // no pad has a player of its own
  });
});

describe('same-screen co-op', () => {
  it('reads each pad as its own player, and the keyboard and mouse as one more that no pad moves', () => {
    const a = fakePad(0), b = fakePad(1);
    plug(a, b);
    const {input, win} = devices();
    input.setTogether(true);
    input.setPlaying(true);
    input.poll();                                    // each pad is seen once before it counts
    a.axes = [1, 0, 0, 0];
    b.axes = [0, 0, 0, -1];                          // the second pad aims up and fires
    b.buttons[PAD.room]!.pressed = true;
    key(win, 'keydown', 'KeyS');
    input.poll();
    const pa = input.readPad(0), pb = input.readPad(1), keys = input.read();
    expect(pa).toMatchObject({move: {x: 1, y: 0}, aimAngle: null, fire: false, room: 0, device: 'pad'});
    expect(pb).toMatchObject({move: {x: 0, y: 0}, fire: true, room: 1});
    expect(pb?.aimAngle).toBeCloseTo(-Math.PI / 2);
    expect(keys).toMatchObject({move: {x: 0, y: 1}, fire: false, device: 'keyboard'});
    expect(input.readPad(1)?.room).toBe(0);          // a press is read once
  });

  it('names the pad behind each action, and a button already held when a pad is first seen is not a press', () => {
    const a = fakePad(0), b = fakePad(3);
    a.buttons[PAD.confirm]!.pressed = true;           // held while the mode begins
    plug(a, b);
    const {input, sent} = devices();
    input.setTogether(true);
    input.poll();
    input.poll();
    expect(sent).toEqual([]);
    a.buttons[PAD.confirm]!.pressed = false;
    b.buttons[PAD.confirm]!.pressed = true;
    b.buttons[PAD.start]!.pressed = true;
    input.poll();
    a.buttons[PAD.back]!.pressed = true;
    input.poll();
    expect(sent).toEqual([['pause', 3], ['confirm', 3], ['back', 0]]);
  });

  it('a pad unplugged has no player until it is back; plugged in again it starts fresh', () => {
    const a = fakePad(0), b = fakePad(1);
    plug(a, b);
    const {input, sent} = devices();
    input.setTogether(true);
    input.setPlaying(true);
    input.poll();
    plug(a);                                          // the second pad unplugged
    input.poll();
    expect(input.readPad(1)).toBeNull();
    expect(input.padIndices()).toEqual([0]);
    b.buttons[PAD.confirm]!.pressed = true;           // back, with Cross held as it is plugged in
    plug(a, b);
    input.poll();
    expect(input.readPad(1)).toMatchObject({move: {x: 0, y: 0}, fire: false});
    expect(sent).toEqual([]);
    b.buttons[PAD.confirm]!.pressed = false;
    input.poll();
    b.buttons[PAD.confirm]!.pressed = true;
    input.poll();
    expect(sent).toEqual([['confirm', 1]]);
  });

  it('back to one player, the pad in use joins the keyboard\'s player again', () => {
    const a = fakePad(0);
    plug(a);
    const {input} = devices();
    input.setTogether(true);
    input.setPlaying(true);
    input.poll();
    a.axes = [0, 1, 0, 0];
    input.poll();
    expect(input.read().move.y).toBe(0);
    input.setTogether(false);
    input.poll();
    expect(input.read().move.y).toBe(1);
  });
});
