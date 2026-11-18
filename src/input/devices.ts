// Keyboard, mouse, touch sticks and gamepads, read into one RawInput per frame. Screen directions only: the app turns
// them into world directions with the camera. UI keys become UI actions for the app's router. Same-screen co-op
// (plan 6) reads every pad as a player of its own, and the keyboard, mouse and touch as one more.
import {AIM_KEYS, MOVE_KEYS, PLAY_KEYS, PRESS_KEYS, UI_KEYS} from './bindings.data.ts';
import {PadReader} from './pad-reader.ts';
import {Pads, type PadStyle} from './pads.ts';

import type {ActionHandler, RawInput, RoomKeyBinding, Stick, UiAction} from './input-types.ts';

export type {ActionHandler, RawInput, Stick, UiAction} from './input-types.ts';

type PressName = 'action' | 'exit' | 'room';

const has = (keys: Set<string>, codes: readonly string[]) => codes.some(c => keys.has(c));
const axis = (keys: Set<string>, neg: readonly string[], pos: readonly string[]) =>
  (has(keys, pos) ? 1 : 0) - (has(keys, neg) ? 1 : 0);
const typing = (e: Event) => e.target instanceof Element && !!e.target.closest('input, select, textarea');

function uiActionFor(code: string): UiAction | null {
  for (const [action, codes] of Object.entries(UI_KEYS)) if (codes.includes(code)) return action as UiAction;
  return null;
}

// Touch sticks: the left half moves, the right half aims. The base follows long drags.
function updateStick(t: Stick, x: number, y: number, radius: number): void {
  let dx = x - t.x, dy = y - t.y, len = Math.hypot(dx, dy);
  if (len > radius) {
    t.x += dx / len * (len - radius);
    t.y += dy / len * (len - radius);
    dx = x - t.x; dy = y - t.y; len = radius;
  }
  t.px = x; t.py = y;
  const strength = Math.max(0, Math.min(1, (len - 4) / (radius * 0.7 - 4)));
  t.dx = len ? dx / len * strength : 0;
  t.dy = len ? dy / len * strength : 0;
  if (strength > 0.02) t.angle = Math.atan2(t.dy, t.dx);
}

export class InputDevices {
  private keys = new Set<string>();
  private presses: Record<PressName, number> = {action: 0, exit: 0, room: 0};
  private roomKeys: readonly RoomKeyBinding[] = [];
  private extra = 0;
  private mouse = {x: 0, y: 0, down: false, active: false};
  private touch: {move: Stick | null; aim: Stick | null} = {move: null, aim: null};
  private readonly pads = new Pads();
  private readonly solo = new PadReader();               // one player: the pad in use
  private readonly readers = new Map<number, PadReader>(); // same-screen co-op: every pad, by index
  private together = false;
  private playing = false;
  private touchAuto = true;
  private device: RawInput['device'] = 'keyboard';     // the one player's device (same-screen: the keyboard player's)
  private last: RawInput['device'] = 'keyboard';       // the device used last by anyone, for button names
  private handler: ActionHandler = () => false;
  private readonly listeners: [EventTarget, string, EventListener][] = [];
  private readonly canvas: HTMLElement;
  touchUsed = false;

  constructor(canvas: HTMLElement, win: Window = window) {
    this.canvas = canvas;
    const on = (target: EventTarget, type: string, fn: (e: never) => void) => {
      target.addEventListener(type, fn as EventListener);
      this.listeners.push([target, type, fn as EventListener]);
    };
    on(win, 'keydown', (e: KeyboardEvent) => this.keydown(e));
    on(win, 'keyup', (e: KeyboardEvent) => { this.keys.delete(e.code); });
    on(win, 'blur', () => this.clear());
    on(win, 'pointerup', (e: PointerEvent) => this.pointerup(e));
    on(win, 'pointercancel', (e: PointerEvent) => this.pointerup(e));
    on(canvas, 'pointerdown', (e: PointerEvent) => this.pointerdown(e));
    on(canvas, 'pointermove', (e: PointerEvent) => this.pointermove(e));
    on(canvas, 'lostpointercapture', (e: PointerEvent) => this.pointerup(e));
    on(canvas, 'contextmenu', (e: Event) => e.preventDefault());
    // A phone or tablet starts in touch mode (its buttons and wording show before the first touch in the arena).
    const coarse = win.matchMedia?.('(pointer: coarse)');
    this.touchUsed = !!coarse?.matches;
    if (coarse) on(coarse, 'change', (e: MediaQueryListEvent) => { this.touchUsed = e.matches; });
  }

  onAction(handler: ActionHandler): void { this.handler = handler; }
  setPlaying(on: boolean): void {
    if (this.playing && !on) for (const r of [this.solo, ...this.readers.values()]) r.holdMenu();
    this.playing = on;
    if (!on) { this.mouse.down = false; this.touch.move = this.touch.aim = null; }
  }
  setTouchAuto(on: boolean): void { this.touchAuto = on; }
  // The mouse on the canvas (CSS pixels) while it aims, for the crosshair; null with touch or a pad.
  pointer(): {x: number; y: number} | null {
    return this.mouse.active && this.device === 'keyboard' ? {x: this.mouse.x, y: this.mouse.y} : null;
  }

  stickRadius(): number {
    const r = this.canvas.getBoundingClientRect();
    return Math.max(38, Math.min(56, Math.min(r.width, r.height) * 0.13));
  }
  sticks(): {move: Stick | null; aim: Stick | null; radius: number} {
    return {move: this.touch.move, aim: this.touch.aim, radius: this.stickRadius()};
  }
  clear(): void {
    this.keys.clear();
    this.mouse.down = false;
    this.touch.move = this.touch.aim = null;
    this.presses = {action: 0, exit: 0, room: 0};
    this.extra = 0;
  }
  dispose(): void {
    for (const [target, type, fn] of this.listeners) target.removeEventListener(type, fn);
    this.listeners.length = 0;
  }

  private press(name: PressName): void { this.presses[name] = Math.min(8, this.presses[name] + 1); }
  private local(e: {clientX: number; clientY: number}): {x: number; y: number} {
    const r = this.canvas.getBoundingClientRect();
    return {x: e.clientX - r.left, y: e.clientY - r.top};
  }

  // The active room's own keys: while playing they win over the global keys (Ringfall's F and E, for example).
  setRoomKeys(keys: readonly RoomKeyBinding[]): void { this.roomKeys = keys; this.extra = 0; }

  private keydown(e: KeyboardEvent): void {
    if (e.code === 'Tab' || e.ctrlKey || e.altKey || e.metaKey) return; // browser shortcuts are not game keys
    if (typing(e) && e.code !== 'Escape') return;
    const roomKey = this.playing ? this.roomKeys.find(k => k.code === e.code) : undefined;
    if (this.playing && (PLAY_KEYS.includes(e.code) || roomKey)) e.preventDefault();
    this.keys.add(e.code);
    this.use('keyboard');
    if (e.repeat) return;
    if (roomKey) { this.extra |= 1 << roomKey.bit; return; }
    const ui = uiActionFor(e.code);
    if (ui && this.handler(ui, e)) { e.preventDefault(); return; }
    if (!this.playing) return;
    for (const [name, codes] of Object.entries(PRESS_KEYS)) if (codes.includes(e.code)) this.press(name as PressName);
  }

  private pointerdown(e: PointerEvent): void {
    if (!this.playing) return;
    e.preventDefault();
    this.canvas.focus({preventScroll: true});
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* capture is optional */ }
    const pt = this.local(e);
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      this.touchUsed = true;
      this.use('touch');
      this.mouse.active = false;
      const which = pt.x < this.canvas.getBoundingClientRect().width / 2 ? 'move' : 'aim';
      this.touch[which] ??= {id: e.pointerId, x: pt.x, y: pt.y, px: pt.x, py: pt.y, dx: 0, dy: 0, angle: -Math.PI / 2};
    } else if (e.button === 0) {
      this.use('keyboard');
      this.touchUsed = false; // a mouse in the arena: back to mouse and keyboard (touch laptops switch both ways)
      Object.assign(this.mouse, pt, {active: true, down: true});
    }
  }

  private pointermove(e: PointerEvent): void {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      for (const which of ['move', 'aim'] as const) {
        const t = this.touch[which];
        if (t?.id === e.pointerId) { const pt = this.local(e); updateStick(t, pt.x, pt.y, this.stickRadius()); }
      }
      return;
    }
    Object.assign(this.mouse, this.local(e));
    if (this.playing && !this.touch.move && !this.touch.aim) this.mouse.active = true;
  }

  private pointerup(e: PointerEvent): void {
    for (const which of ['move', 'aim'] as const) if (this.touch[which]?.id === e.pointerId) this.touch[which] = null;
    if (e.pointerType === 'mouse') this.mouse.down = false;
  }

  // The device used last: keyboard (and mouse), pad or touch. Control labels follow it.
  lastDevice(): RawInput['device'] { return this.last; }
  private use(device: RawInput['device']): void { this.device = device; this.last = device; }

  // The make of a pad (the one in use unless an index is given), for button prompts, and a short rumble on it
  // (plan 5.3, 5.4).
  padStyle(index?: number): PadStyle { return this.pads.style(index); }
  padIsDualSense(index: number): boolean { return this.pads.dualSense(index); }
  rumble(strong: number, weak: number, ms: number, index?: number): void { this.pads.rumble(strong, weak, ms, index); }
  // The indices of the pads connected now.
  padIndices(): number[] { return this.pads.list().map(p => p.index); }

  // Same-screen co-op (plan 6): every pad is read on its own and its UI actions name it; the keyboard, mouse and touch
  // are one player of their own (read() no longer mixes a pad in), and each pad's player is read with readPad().
  setTogether(on: boolean): void {
    if (on === this.together) return;
    this.together = on;
    this.readers.clear();
    this.solo.reset();
    this.solo.take();
  }

  // Once per frame. Every button is edge-detected here and nowhere else, so no press is seen twice
  // (this fixes the old Select button that opened the map for one frame).
  poll(): void {
    const now = performance.now(), {pad, switched} = this.pads.active();
    if (this.together) { this.pollEvery(now); return; }
    if (!pad || switched) this.solo.reset();   // another pad took over: none of the old pad's state carries over
    if (!pad) return;
    if (this.solo.poll(pad, this.playing, this.roomKeys, a => this.handler(a, undefined, pad.index), now)) {
      this.use('pad');
    }
    const p = this.solo.take();               // the pad's presses join the keyboard's: one player
    for (const name of ['action', 'exit', 'room'] as const) {
      this.presses[name] = Math.min(8, this.presses[name] + p[name]);
    }
    this.extra |= p.extra;
  }

  // Every pad with a reader of its own. A pad seen for the first time (plugged in, or the mode just began) starts from
  // what it holds now: a button already down is not a press, and a pushed stick does not steer a menu.
  private pollEvery(now: number): void {
    const list = this.pads.list();
    for (const i of [...this.readers.keys()]) if (!list.some(p => p.index === i)) this.readers.delete(i);
    for (const pad of list) {
      const r = this.readers.get(pad.index);
      if (r) {
        const send = (a: UiAction) => this.handler(a, undefined, pad.index);
        if (r.poll(pad, this.playing, this.roomKeys, send, now)) this.last = 'pad';
        continue;
      }
      const fresh = new PadReader();
      fresh.poll(pad, this.playing, this.roomKeys, () => true, now);
      fresh.take();
      fresh.holdMenu();
      this.readers.set(pad.index, fresh);
    }
  }

  // Same-screen co-op: one pad's player for this frame (its sticks, R2, and its presses since the last read), or null
  // while that pad is not connected.
  readPad(index: number): RawInput | null {
    const pad = this.pads.list().find(p => p.index === index), r = this.readers.get(index);
    if (!pad || !r) return null;
    const s = r.sticks(pad), p = r.take();
    let mx = s.move?.x ?? 0, my = s.move?.y ?? 0;
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    return {move: {x: mx, y: my}, aimAngle: s.aim, pointer: null, fire: s.fire, action: p.action, exit: p.exit,
      room: p.room, extra: p.extra, touchAuto: false, device: 'pad'};
  }

  read(): RawInput {
    const k = this.keys;
    let mx = axis(k, MOVE_KEYS.left, MOVE_KEYS.right), my = axis(k, MOVE_KEYS.up, MOVE_KEYS.down);
    const ax = axis(k, AIM_KEYS.left, AIM_KEYS.right), ay = axis(k, AIM_KEYS.up, AIM_KEYS.down);
    let fire = !!(ax || ay), aimAngle: number | null = fire ? Math.atan2(ay, ax) : null;
    let pointer: RawInput['pointer'] = null, auto = false;
    const {move, aim} = this.touch;
    if (move) { mx = move.dx; my = move.dy; }
    if (aim) { aimAngle = aim.angle; fire = true; auto = this.touchAuto; } else if (move && this.touchAuto) auto = true;
    if (this.mouse.active && !fire && !move) { pointer = {x: this.mouse.x, y: this.mouse.y}; fire = this.mouse.down; }
    const pad = this.together ? null : this.pads.active().pad; // same-screen co-op: every pad is its own player
    if (pad) {
      const s = this.solo.sticks(pad);
      if (s.move) { mx = s.move.x; my = s.move.y; this.use('pad'); }
      if (s.aim !== null) { aimAngle = s.aim; fire = true; pointer = null; } else if (s.fire && !fire) fire = true;
    }
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    const out: RawInput = {move: {x: mx, y: my}, aimAngle, pointer, fire, ...this.presses, extra: this.extra,
      touchAuto: auto, device: this.device};
    this.presses = {action: 0, exit: 0, room: 0};
    this.extra = 0;
    return out;
  }
}
