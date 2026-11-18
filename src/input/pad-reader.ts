// One controller: its buttons edge-detected once a frame (so no press is seen twice), the presses it adds to its
// player's next frame, the menu actions it sends (a held direction repeats), and its sticks. One player reads the pad
// in use through one of these; same-screen co-op gives every pad its own.
import {PAD} from './bindings.data.ts';
import {CreateOptions} from './pads.ts';
import type {RoomKeyBinding, UiAction} from './input-types.ts';

export interface PadPresses { action: number; exit: number; room: number; extra: number }
export interface PadSticks { move: {x: number; y: number} | null; aim: number | null; fire: boolean }
type Dir = 'up' | 'down' | 'left' | 'right';
const DIRS: readonly Dir[] = ['up', 'down', 'left', 'right'];

export class PadReader {
  private prev: Record<string, boolean> = {};
  private counts: PadPresses = {action: 0, exit: 0, room: 0, extra: 0};
  private held: {dir: Dir; next: number} | null = null;
  private wait = false; // true: a direction still held from play does not steer the menu that opened under it
  private readonly createOptions = new CreateOptions();

  // Another pad took over (one player): its buttons start fresh.
  reset(): void { this.prev = {}; }
  // Play gave way to a menu: the stick must come back to the centre before it steers.
  holdMenu(): void { this.wait = true; }

  private press(name: 'action' | 'exit' | 'room'): void { this.counts[name] = Math.min(8, this.counts[name] + 1); }

  // Once a frame. send: a UI action for the app's router (true when it was used). Returns whether a button went down.
  poll(pad: Gamepad, playing: boolean, roomKeys: readonly RoomKeyBinding[], send: (a: UiAction) => boolean,
    now: number): boolean {
    let used = false;
    const seen: Record<string, boolean> = {};
    const edge = (name: string, pressed: boolean) => {
      seen[name] = pressed;
      const down = pressed && !this.prev[name];
      if (down) used = true;
      return down;
    };
    const button = (i: number) => !!pad.buttons[i]?.pressed;
    if (edge('perk', [PAD.bumperL, PAD.bumperR, PAD.triggerL].some(button)) && playing) this.press('action');
    const menu = this.createOptions.step(button(PAD.select), button(PAD.start), edge('start', button(PAD.start)));
    if (menu.pause) send('pause');
    if (menu.map || edge('touchpad', button(PAD.touchpad))) send('map');
    if (edge('confirm', button(PAD.confirm))) send('confirm');
    if (edge('back', button(PAD.back)) && !send('back') && playing) this.press('exit');
    if (edge('room', button(PAD.room)) && playing) this.press('room');
    if (!playing) this.menuDirection(pad, button, send, now);
    else for (const dir of DIRS) if (edge(dir, button(PAD[dir]))) send(dir);
    if (playing) {
      for (const k of roomKeys) {
        if (k.pad !== undefined && edge(`room${k.bit}`, button(k.pad))) this.counts.extra |= 1 << k.bit;
      }
    } else {
      if (edge('tabPrev', button(PAD.bumperL))) send('tabPrev');
      if (edge('tabNext', button(PAD.bumperR))) send('tabNext');
    }
    this.prev = seen;
    return used;
  }

  // Menus: the D-pad or the left stick moves focus once on the press, then again while held (after a short wait), so
  // a long list or a slider can be run through without tapping. When play gives way to a menu (death, the results,
  // pause), the stick is usually still pushed: it must come back to the centre first, or it would move focus off the
  // default button at once (and A could then pick Main menu).
  private menuDirection(pad: Gamepad, button: (i: number) => boolean, send: (a: UiAction) => boolean,
    now: number): void {
    const [lx = 0, ly = 0] = pad.axes, t = PAD.menuStick;
    const dir = button(PAD.up) || ly < -t ? 'up' : button(PAD.down) || ly > t ? 'down' :
      button(PAD.left) || lx < -t ? 'left' : button(PAD.right) || lx > t ? 'right' : null;
    const held = this.held;
    if (!dir) { this.held = null; this.wait = false; return; }
    if (this.wait) return;
    if (held?.dir === dir && now < held.next) return;
    this.held = {dir, next: now + (held?.dir === dir ? PAD.menuRepeat : PAD.menuFirstRepeat)};
    send(dir);
  }

  // Where the sticks move and aim (screen directions), and whether the right stick or R2 fires.
  sticks(pad: Gamepad): PadSticks {
    const [lx = 0, ly = 0, rx = 0, ry = 0] = pad.axes;
    const move = Math.hypot(lx, ly) > PAD.moveDead ? {x: lx, y: ly} : null;
    const aim = Math.hypot(rx, ry) > PAD.aimDead ? Math.atan2(ry, rx) : null;
    return {move, aim, fire: aim !== null || !!pad.buttons[PAD.triggerR]?.pressed};
  }

  // The presses since the last take, then none.
  take(): PadPresses {
    const out = this.counts;
    this.counts = {action: 0, exit: 0, room: 0, extra: 0};
    return out;
  }
}
