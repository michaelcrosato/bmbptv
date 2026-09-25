import {describe, expect, it} from 'vitest';
import {hashValue} from '../../core/core-api.ts';
import {addBullet, emitShot, LIMITS, makeRoomRegistry, makeSim, newRunWorld, routeConfig, runPlayer, spawnEnemy,
  spawnPickup, type StepContext, type World} from '../../sim/sim-api.ts';
import {applyPatch} from '../protocol/delta.ts';
import {NET} from '../protocol/net-limits.ts';
import {Wire} from '../protocol/wire.ts';
import type {Channel, Link} from '../net-types.ts';
import {SnapshotHistory, snapMessage} from './host-snapshots.ts';

const ctx: StepContext = {tuning: {values: {}, decls: {}, hash: ''}, rooms: makeRoomRegistry([])};

// The biggest World the simulation's caps allow: every list full, with long names.
function fullWorld(): World {
  const w = newRunWorld(routeConfig([0, 1, 2, 3].map(i => runPlayer(`${'W'.repeat(15)}${i}`, ['ripleys'])), true), 3);
  const s = makeSim(w, ctx.tuning, ctx.rooms);
  for (let i = 0; w.enemies.length < LIMITS.enemies && i < 2000; i++) spawnEnemy(s, i % 3 ? 'grunt' : 'gunner', i % 4);
  for (let i = 0; w.bullets.length < LIMITS.bullets && i < 2000; i++) {
    addBullet(s, {owner: i % 4, x: i % 900, y: i % 500, vx: 480.123456789, vy: -310.987654321, angle: 1.2345678901,
      type: 'rocket', weapon: 'rocket', t: 0.8123456789, r: 4.5, damage: 3.25});
  }
  for (let i = 0; w.shots.length < LIMITS.shots && i < 2000; i++) emitShot(s, i, i / 2, 123.456789, -98.7654321, 'big');
  for (let i = 0; w.pickups.length < LIMITS.pickups && i < 2000; i++) spawnPickup(s, 'coin', i % 900, i % 500);
  for (const e of w.enemies) { e.x += 0.123456789012345; e.y -= 0.98765432109876; e.hp = 7.123456789; }
  return w;
}

class Pipe implements Link {
  readonly remote = 'pipe';
  closed = false;
  texts: string[] = [];
  onmessage: ((text: string) => void) | null = null;
  onclose: (() => void) | null = null;
  send(_c: Channel, text: string): boolean { this.texts.push(text); return true; }
  close(): void { this.closed = true; }
}

describe('snapshots at the caps', () => {
  it('fills every list to its cap for this test', () => {
    const w = fullWorld();
    expect([w.enemies.length, w.bullets.length, w.pickups.length]).toEqual(
      [LIMITS.enemies, LIMITS.bullets, LIMITS.pickups]);
  });

  it('sends the largest World in parts a data channel carries, and the guest rebuilds it exactly', () => {
    const w = fullWorld(), history = new SnapshotHistory(), snap = history.take(w);
    const out = new Pipe(), into = new Pipe(), got: unknown[] = [];
    new Wire(out, () => 0).send(snapMessage(snap, undefined, {run: 1, mode: 'play', music: 0, acks: []}));
    const bytes = out.texts.map(t => new TextEncoder().encode(t).byteLength);
    expect(Math.max(...bytes)).toBeLessThanOrEqual(64 * 1024);
    expect(out.texts.length).toBeLessThanOrEqual(NET.maxParts);
    const wire = new Wire(into, () => 0);
    wire.onmessage = m => got.push(m);
    for (const t of out.texts.reverse()) into.onmessage?.(t);
    expect(hashValue((got[0] as {w: unknown}).w)).toBe(snap.hash);
  });

  it('sends a busy step of the largest World as a patch against the confirmed snapshot', () => {
    const w = fullWorld(), history = new SnapshotHistory(), base = history.take(w);
    for (const e of w.enemies) { e.x += 1.5; e.y += 0.25; e.walk += 0.2; }
    for (const b of w.bullets) { b.x += 8; b.y -= 5; b.t -= 0.05; }
    w.tick += 3;
    const next = history.take(w), m = snapMessage(next, base, {run: 1, mode: 'play', music: 0, acks: []});
    const full = JSON.stringify(next.world).length, patch = JSON.stringify(m.d).length;
    expect(patch).toBeLessThan(full / 2);
    expect(hashValue(applyPatch(base.world, JSON.parse(JSON.stringify(m.d))))).toBe(next.hash);
    // Unchanged parts are shared, not copied.
    expect((next.world as World).circuit).toBe((base.world as World).circuit);
  });
});
