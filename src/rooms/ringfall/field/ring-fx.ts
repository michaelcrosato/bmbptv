// Show moments as events: Ringfall's particle bursts and expanding rings travel as seeded room effects (the view
// draws them the same on every screen), and notices reach the on-screen ticker and the screen reader. Nothing
// here changes the game.
import {lineRef, type LineRef} from '../../../core/core-api.ts';
import {emit, notice, type Sim, announce} from '../../../sim/sim-api.ts';

const seed = (s: Sim): number =>
  (Math.imul(s.w.tick + 1, 0x9e3779b1) ^ Math.imul(s.events.length + 7, 0x85ebca6b)) >>> 0;

// A burst of streaks; power scales the count and speed (legacy hBurst).
export function ringBurst(s: Sim, x: number, y: number, color: string, power = 1): void {
  emit(s, {k: 'fx', fx: 'room', name: 'burst', x, y, seed: seed(s), a: power, b: 0, color});
}
// An expanding ring of radius r over `life` seconds (legacy hRing).
export function ringPulse(s: Sim, x: number, y: number, color: string, r = 50, life = 0.4): void {
  emit(s, {k: 'fx', fx: 'room', name: 'ring', x, y, seed: seed(s), a: r, b: life, color});
}
// A notice for everyone, or for one player (pid) when it is about them.
export function ringSay(s: Sim, text: LineRef, pid?: number): void { notice(s, text, pid); }

// A stage banner (room.ringfall.<key>.title, .text, .sub).
export function ringBanner(s: Sim, key: string): void {
  const at = (part: string): LineRef => lineRef(`room.ringfall.${key}.${part}`);
  announce(s, at('title'), at('text'), '', 2.2, at('sub'));
}

// A gun's name as a line.
export const ringGunName = (id: string): LineRef => lineRef(`room.ringfall.gun.${id.toLowerCase()}`);

// Fill {n}, {k}, {gun}... in a text row.
export function ringFill(text: string, values: Readonly<Record<string, string | number>>): string {
  return text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''));
}
