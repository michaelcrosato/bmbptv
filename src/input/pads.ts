// Controllers (plan 5.1-5.4): every connected pad is read and the one used last plays, its make picks the button
// prompts, and it rumbles. PS (button 16) and Create + Options held together belong to 52in1, which opens its own bar
// with them (session protocol, *Rules*): the game never reads 16, and gives that pair no meaning.

export type PadStyle = 'playstation' | 'xbox' | 'generic';

// A pad's make from the id the browser gives it (vendor 054c is Sony, 045e Microsoft).
export function padStyleOf(id: string): PadStyle {
  if (/045e|xbox|xinput/i.test(id)) return 'xbox';   // first: Xbox pads are "Xbox Wireless Controller"
  if (/054c|dualsense|dualshock|^wireless controller|playstation|ps[345]/i.test(id)) return 'playstation';
  return 'generic';
}

const PS_BUTTON = 16;

// A DualSense (or DualSense Edge) from the id the browser gives it: Sony's 054c with product 0ce6 or 0df2.
export function isDualSense(id: string): boolean {
  return /dualsense|054c.{0,40}(0ce6|0df2)/i.test(id);
}

// Whether the player is using this pad now: a button (not PS) or a stick pushed well past its dead zone.
export function padBusy(p: Gamepad): boolean {
  return p.buttons.some((b, i) => i !== PS_BUTTON && b.pressed) || p.axes.some(a => Math.abs(a) > 0.5);
}

// Create (button 8) opens the map when it is let go, unless Options (9) was pressed while it was held; Options pauses
// on its press, unless Create is held. So the hub's Create + Options shortcut does nothing in the game.
export class CreateOptions {
  private held = false;
  private chord = false;

  step(create: boolean, options: boolean, optionsPressed: boolean): {map: boolean; pause: boolean} {
    if (create) {
      this.held = true;
      if (options) this.chord = true;
      return {map: false, pause: false};
    }
    const map = this.held && !this.chord;
    this.held = false;
    this.chord = false;
    return {map, pause: optionsPressed};
  }
}

export class Pads {
  private index = -1;

  // Every connected pad.
  list(): Gamepad[] {
    try {
      return (navigator.getGamepads ? [...navigator.getGamepads()] : []).filter((p): p is Gamepad => !!p?.connected);
    } catch {
      return [];
    }
  }

  // The pad used last (the first one until any is used). switched: a different pad than last frame's.
  active(): {pad: Gamepad | null; switched: boolean} {
    const pads = this.list(), before = this.index;
    const busy = pads.find(p => p.index !== this.index && padBusy(p));
    if (busy) this.index = busy.index;
    let pad = pads.find(p => p.index === this.index) ?? null;
    if (!pad && pads[0]) { pad = pads[0]; this.index = pad.index; }
    return {pad, switched: this.index !== before};
  }

  // Whether the pad at `index` is a DualSense (the one 52in1 holds the extras of, on a shared screen).
  dualSense(index: number): boolean {
    const pad = this.list().find(p => p.index === index);
    return !!pad && isDualSense(pad.id);
  }

  // A pad's make: the one in use, or the one at `index` (same-screen co-op).
  style(index = this.index): PadStyle {
    const pad = this.list().find(p => p.index === index);
    return pad ? padStyleOf(pad.id) : 'generic';
  }

  // A short rumble on the pad in use (or the one at `index`): strong is the low, heavy motor, weak the high buzz
  // (0..1 each).
  rumble(strong: number, weak: number, ms: number, index = this.index): void {
    const pad = this.list().find(p => p.index === index) as (Gamepad & {vibrationActuator?: {
      playEffect?(type: string, params: object): Promise<unknown>}}) | undefined;
    const fx = pad?.vibrationActuator?.playEffect;
    if (!fx || ms <= 0) return;
    void fx.call(pad.vibrationActuator, 'dual-rumble', {startDelay: 0, duration: Math.round(ms),
      strongMagnitude: Math.min(1, Math.max(0, strong)), weakMagnitude: Math.min(1, Math.max(0, weak))})
      ?.catch(() => undefined);
  }
}
