// Short helpers that turn show moments into events: sounds, sparks, floating text, shake and flash.
// The simulation calls these; render, audio and the UI act on the events. Words are lines (LineRefs): the views show
// them in each player's language.
import type {LineRef} from '../../core/core-api.ts';
import {emit, type Sim} from './sim-context.ts';

export const COLORS = {cyan: '#6ef1d2', gold: '#ffd766', pink: '#ff678d', white: '#edf5dc', dark: '#07121d',
  red: '#f86a63', purple: '#d2a2ef'} as const;

// pid: only that player hears it. by: the player whose gun made it (audio keeps each player's gun sounds on their own
// rate limit, so in co-op one teammate's flamer never swallows another's shots).
export function sound(s: Sim, id: string, pid?: number, by?: number): void {
  emit(s, {k: 'sound', id, ...(pid === undefined ? {} : {pid}), ...(by === undefined ? {} : {by})});
}
export function spark(s: Sim, x: number, y: number, color: string, count = 7, speed = 90): void {
  emit(s, {k: 'fx', fx: 'spark', x, y, color, count, speed});
}
// One smoke puff that hangs in the air or rises (see the event in events.ts); sparks fall.
export function smoke(s: Sim, x: number, y: number, color: string, size: number, life: number, rise = 0): void {
  emit(s, {k: 'fx', fx: 'smoke', x, y, color, size, life, rise});
}
export function floatText(s: Sim, text: LineRef, x: number, y: number, color: string = COLORS.gold, size = 1): void {
  emit(s, {k: 'fx', fx: 'float', x, y, text, color, size});
}
export function decal(s: Sim, x: number, y: number, kind = 0): void { emit(s, {k: 'fx', fx: 'decal', x, y, kind}); }
export function shake(s: Sim, amount: number): void { emit(s, {k: 'fx', fx: 'shake', amount}); }
export function flash(s: Sim, amount: number): void { emit(s, {k: 'fx', fx: 'flash', amount}); }
// A blast's look and sound (damage is separate: see combat's splash).
export function explodeFx(s: Sim, x: number, y: number, r = 40, color = '#ffb157', quiet = false): void {
  emit(s, {k: 'fx', fx: 'explode', x, y, r, color});
  shake(s, Math.min(8, r / 14));
  if (!quiet) sound(s, 'boom');
}
export function caption(s: Sim, text: LineRef, duration = 4): void { emit(s, {k: 'caption', text, duration}); }
export function a11y(s: Sim, text: LineRef, pid?: number): void {
  emit(s, pid === undefined ? {k: 'a11y', text} : {k: 'a11y', text, pid});
}
export function notice(s: Sim, text: LineRef, pid?: number): void {
  emit(s, pid === undefined ? {k: 'notice', text} : {k: 'notice', text, pid});
}
export function stat(s: Sim, statName: string, pid: number, n = 1): void {
  emit(s, {k: 'stat', stat: statName, pid, n});
}
