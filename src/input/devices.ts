// Keyboard, mouse, touch sticks and gamepad, read into one RawInput per frame. Screen directions only: the app turns
// them into world directions with the camera. UI keys become UI actions for the app's router.
import {AIM_KEYS, MOVE_KEYS, PAD, PLAY_KEYS, PRESS_KEYS, UI_KEYS} from './bindings.data.ts';
import {CreateOptions, Pads, type PadStyle} from './pads.ts';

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
  private padPrev: Record<string, boolean> = {};
  private readonly pads = new Pads();
  private readonly createOptions = new CreateOptions();
  private menuHeld: {dir: 'up' | 'down' | 'left' | 'right'; next: number} | null = null;
  private menuWait = false; // true: a direction still held from play does not steer the menu that opened under it
  private playing = false;
  private touchAuto = true;
  private device: RawInput['device'] = 'keyboard';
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
    if (this.playing && !on) this.menuWait = true;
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
    this.device = 'keyboard';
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
      this.device = 'touch';
      this.mouse.active = false;
      const which = pt.x < this.canvas.getBoundingClientRect().width / 2 ? 'move' : 'aim';
      this.touch[which] ??= {id: e.pointerId, x: pt.x, y: pt.y, px: pt.x, py: pt.y, dx: 0, dy: 0, angle: -Math.PI / 2};
    } else if (e.button === 0) {
      this.device = 'keyboard';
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

  // The device the player used last: keyboard (and mouse), pad or touch. Control labels follow it.
  lastDevice(): RawInput['device'] { return this.device; }

  // The make of the pad in use, for button prompts, and a short rumble on it (plan 5.3, 5.4).
  padStyle(): PadStyle { return this.pads.style(); }
  rumble(strong: number, weak: number, ms: number): void { this.pads.rumble(strong, weak, ms); }

  private firstPad(): Gamepad | null { return this.pads.active().pad; }

  // Once per frame. Every button is edge-detected here and nowhere else, so no press is seen twice
  // (this fixes the old Select button that opened the map for one frame).
  poll(): void {
    const {pad, switched} = this.pads.active();
    if (!pad || switched) this.padPrev = {};   // another pad took over: none of its held buttons count as presses
    if (!pad) return;
    const now: Record<string, boolean> = {};
    const edge = (name: string, pressed: boolean) => {
      now[name] = pressed;
      const down = pressed && !this.padPrev[name];
      if (down) this.device = 'pad';
      return down;
    };
    const button = (i: number) => !!pad.buttons[i]?.pressed;
    if (edge('perk', [PAD.bumperL, PAD.bumperR, PAD.triggerL].some(button)) && this.playing) this.press('action');
    const menu = this.createOptions.step(button(PAD.select), button(PAD.start), edge('start', button(PAD.start)));
    if (menu.pause) this.handler('pause');
    if (menu.map || edge('touchpad', button(PAD.touchpad))) this.handler('map');
    if (edge('confirm', button(PAD.confirm))) this.handler('confirm');
    if (edge('back', button(PAD.back)) && !this.handler('back') && this.playing) this.press('exit');
    if (edge('room', button(PAD.room)) && this.playing) this.press('room');
    if (!this.playing) this.menuDirection(pad, button);
    else for (const dir of ['up', 'down', 'left', 'right'] as const) if (edge(dir, button(PAD[dir]))) this.handler(dir);
    if (this.playing) {
      for (const k of this.roomKeys) {
        if (k.pad !== undefined && edge(`room${k.bit}`, button(k.pad))) this.extra |= 1 << k.bit;
      }
    } else {
      if (edge('tabPrev', button(PAD.bumperL))) this.handler('tabPrev');
      if (edge('tabNext', button(PAD.bumperR))) this.handler('tabNext');
    }
    this.padPrev = now;
  }

  // Menus: the D-pad or the left stick moves focus once on the press, then again while held (after a short wait), so
  // a long list or a slider can be run through without tapping. When play gives way to a menu (death, the results,
  // pause), the stick is usually still pushed: it must come back to the centre first, or it would move focus off the
  // default button at once (and A could then pick Main menu).
  private menuDirection(pad: Gamepad, button: (i: number) => boolean): void {
    const [lx = 0, ly = 0] = pad.axes, t = PAD.menuStick;
    const dir = button(PAD.up) || ly < -t ? 'up' : button(PAD.down) || ly > t ? 'down' :
      button(PAD.left) || lx < -t ? 'left' : button(PAD.right) || lx > t ? 'right' : null;
    const now = performance.now(), held = this.menuHeld;
    if (!dir) { this.menuHeld = null; this.menuWait = false; return; }
    if (this.menuWait) return;
    if (held?.dir === dir && now < held.next) return;
    this.menuHeld = {dir, next: now + (held?.dir === dir ? PAD.menuRepeat : PAD.menuFirstRepeat)};
    this.handler(dir);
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
    const pad = this.firstPad();
    if (pad) {
      const [lx = 0, ly = 0, rx = 0, ry = 0] = pad.axes;
      if (Math.hypot(lx, ly) > PAD.moveDead) { mx = lx; my = ly; this.device = 'pad'; }
      if (Math.hypot(rx, ry) > PAD.aimDead) { aimAngle = Math.atan2(ry, rx); fire = true; pointer = null; }
      else if (pad.buttons[PAD.triggerR]?.pressed && !fire) fire = true;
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
