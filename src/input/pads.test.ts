import {afterEach, describe, expect, it, vi} from 'vitest';
import {CreateOptions, Pads, padStyleOf} from './pads.ts';

// A standard-mapping pad the test presses buttons and pushes sticks on.
function fakePad(index: number, id = 'Generic USB Joystick', rumble?: (type: string, p: object) => Promise<void>) {
  return {connected: true, id, index, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0],
    buttons: Array.from({length: 18}, () => ({pressed: false, touched: false, value: 0})),
    vibrationActuator: rumble ? {playEffect: rumble} : undefined};
}
type Fake = ReturnType<typeof fakePad>;
function plug(...pads: Fake[]): void {
  vi.stubGlobal('navigator', {getGamepads: () => [...pads] as unknown as Gamepad[]});
}

afterEach(() => vi.unstubAllGlobals());

describe('controllers', () => {
  it('names a pad\'s make from the id the browser gives it', () => {
    expect(padStyleOf('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'))
      .toBe('playstation');
    expect(padStyleOf('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)')).toBe('playstation');
    expect(padStyleOf('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)')).toBe('xbox');
    expect(padStyleOf('8BitDo Pro 2 (Vendor: 2dc8)')).toBe('generic');
  });

  it('tells a DualSense from other PlayStation pads', async () => {
    const {isDualSense} = await import('./pads.ts');
    expect(isDualSense('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')).toBe(true);
    expect(isDualSense('054c-0df2-DualSense Edge Wireless Controller')).toBe(true);
    expect(isDualSense('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)')).toBe(false); // DS4
    expect(isDualSense('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)')).toBe(false);
  });

  it('Create opens the map when let go; with Options pressed while held, neither the map nor pause happens', () => {
    const c = new CreateOptions();
    expect(c.step(true, false, false)).toEqual({map: false, pause: false});
    expect(c.step(false, false, false)).toEqual({map: true, pause: false});      // a plain Create press: the map
    expect(c.step(false, true, true)).toEqual({map: false, pause: true});        // a plain Options press: pause
    expect(c.step(false, false, false)).toEqual({map: false, pause: false});
    c.step(true, false, false);                                                  // 52in1's Create + Options
    expect(c.step(true, true, true)).toEqual({map: false, pause: false});
    expect(c.step(false, true, false)).toEqual({map: false, pause: false});      // Create let go first
    expect(c.step(false, false, false)).toEqual({map: false, pause: false});
    c.step(true, false, false);                                                  // Options first, then Create
    c.step(true, true, false);
    c.step(true, false, false);
    expect(c.step(false, false, false)).toEqual({map: false, pause: false});
  });

  it('the last pad used plays, and a pad plugged in later takes over once it is used', () => {
    const a = fakePad(0), b = fakePad(1, 'Xbox Wireless Controller (Vendor: 045e)');
    plug(a);
    const pads = new Pads();
    expect(pads.active()).toMatchObject({pad: a, switched: true});
    expect(pads.active()).toMatchObject({pad: a, switched: false});
    plug(a, b);
    expect(pads.active().pad).toBe(a);                    // plugged in but untouched
    b.buttons[0]!.pressed = true;
    expect(pads.active()).toMatchObject({pad: b, switched: true});
    expect(pads.style()).toBe('xbox');
    b.buttons[0]!.pressed = false;
    a.axes[2] = 0.9;                                      // the first pad's right stick
    expect(pads.active().pad).toBe(a);
    plug(b);                                              // the first one unplugged
    expect(pads.active().pad).toBe(b);
  });

  it('never takes the PS button as using a pad: it belongs to 52in1', () => {
    const a = fakePad(0), b = fakePad(1);
    plug(a, b);
    const pads = new Pads();
    pads.active();
    b.buttons[16]!.pressed = true;
    expect(pads.active().pad).toBe(a);
  });

  it('rumbles the pad in use, with both motors held to 0..1', () => {
    const played: [string, object][] = [];
    const a = fakePad(0, 'DualSense (054c)', async (type, p) => { played.push([type, p]); });
    plug(a);
    const pads = new Pads();
    pads.active();
    pads.rumble(1.4, 0.3, 120.4);
    pads.rumble(1, 1, 0);                                 // no time: nothing
    expect(played).toEqual([['dual-rumble', {startDelay: 0, duration: 120, strongMagnitude: 1, weakMagnitude: 0.3}]]);
    plug(fakePad(0));                                      // a pad that cannot rumble: nothing, no error
    expect(() => pads.rumble(1, 1, 100)).not.toThrow();
  });
});
