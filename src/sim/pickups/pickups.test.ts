import {describe, expect, it} from 'vitest';
import {combatSim, kitEvents} from '../combat/combat-test-kit.ts';
import type {Sim} from '../world/sim-context.ts';
import type {Player} from '../world/world-types.ts';
import {collect, pickPrize, pickupRange, spawnPickup, stepPickups, supplyDrop} from './pickups.ts';

function first(s: Sim): Player {
  const p = s.w.players[0];
  if (!p) throw new Error('player');
  return p;
}

function take(s: Sim, type: string): void {
  const p = first(s), item = spawnPickup(s, type, p.x, p.y);
  if (!item) throw new Error('pickup');
  collect(s, p, item);
}

describe('collecting', () => {
  it('pays cash and gold, raised by the PRIZES bonus', () => {
    const s = combatSim();
    take(s, 'cash');
    take(s, 'gold');
    expect(s.w.team.score).toBe(2000);
    first(s).bonuses.prize = 0.2;
    take(s, 'cash');
    expect(s.w.team.score).toBe(2600);
  });
  it('pays a prize, shows its name and counts it in the records', () => {
    const s = combatSim(), p = first(s);
    take(s, 'tv');
    expect(s.w.team.score).toBe(2500);
    expect(p.stats.prizes.tv).toBe(1);
    expect(p.stats.prizeValue).toBe(2500);
    expect(kitEvents(s, 'fx').some(f => f.fx === 'float' && f.text.id === 'pickup.prize' &&
      f.text.values?.value === 2500)).toBe(true);
  });
  it('counts only prizes and money toward the team PRIZES total, every item as a pickup', () => {
    const s = combatSim(), p = first(s);
    take(s, 'shield');
    take(s, 'cash');
    expect(s.w.team.prizes).toBe(1);
    expect(p.stats.pickups).toBe(2);
    expect(s.w.circuit.records.money?.prizes).toBe(2);
  });
  it('shields last 12 s and never shorten a longer one', () => {
    const s = combatSim(), p = first(s);
    take(s, 'shield');
    expect(p.shield).toBe(12);
    p.shield = 30;
    take(s, 'shield');
    expect(p.shield).toBe(30);
  });
  it('a heart is an extra life, the gold star is invulnerability', () => {
    const s = combatSim(), p = first(s);
    take(s, 'heart');
    take(s, 'invulnerability');
    expect(p.hp).toBe(4);
    expect(p.invulnerabilityT).toBe(6);
  });
  it('a gun pickup arms the player', () => {
    const s = combatSim(), p = first(s);
    take(s, 'rocket');
    expect(p.weapon).toBe('rocket');
  });
  it('is refused while travelling or down', () => {
    const s = combatSim({phase: 'transition'}), p = first(s);
    const item = spawnPickup(s, 'cash', p.x, p.y);
    if (!item) throw new Error('pickup');
    collect(s, p, item);
    expect(item.collected).toBe(false);
    s.w.phase = 'combat';
    p.hp = 0;
    collect(s, p, item);
    expect(item.collected).toBe(false);
  });
  it('waits while controls are still locked after a rule card or the walk-on', () => {
    const s = combatSim(), p = first(s), item = spawnPickup(s, 'cash', p.x, p.y);
    if (!item) throw new Error('pickup');
    s.w.broadcast.lock = 5;
    collect(s, p, item);
    expect(item.collected).toBe(false);
    s.w.broadcast.lock = 0;
    collect(s, p, item);
    expect(item.collected).toBe(true);
  });
});

describe('the floor', () => {
  it('pulls items within 55 toward the player and collects within 22', () => {
    const s = combatSim(), p = first(s);
    const near = spawnPickup(s, 'cash', p.x + 50, p.y), far = spawnPickup(s, 'cash', p.x - 80, p.y);
    stepPickups(s);
    expect(near?.x).toBeLessThan(p.x + 50);
    expect(far?.x).toBe(p.x - 80);
    for (let i = 0; i < 20; i++) stepPickups(s);
    expect(s.w.pickups.map(i => i.id)).toEqual([far?.id]);
    expect(pickupRange(s, p)).toBe(55);
  });
  it('lets only its owner take a personal item', () => {
    const s = combatSim({players: 2}), [a, b] = s.w.players;
    if (!a || !b) throw new Error('players');
    const item = spawnPickup(s, 'cash', a.x, a.y, 14, 1);
    stepPickups(s);
    expect(item?.collected).toBe(false);
    b.x = a.x; b.y = a.y;
    stepPickups(s);
    expect(b.stats.pickups).toBe(1);
  });
  it('items vanish when their time runs out', () => {
    const s = combatSim();
    spawnPickup(s, 'gold', 200, 200, 0.5);
    for (let i = 0; i < 31; i++) stepPickups(s);
    expect(s.w.pickups.length).toBe(0);
    expect(s.w.team.score).toBe(0);
  });
  it('supply drops land 75-140 units from a living player, inside the floor, for 17 s', () => {
    const s = combatSim({players: 2});
    for (let i = 0; i < 40; i++) {
      const item = supplyDrop(s);
      if (!item) throw new Error('supply');
      const d = Math.min(...s.w.players.map(p => Math.sqrt((p.x - item.x) ** 2 + (p.y - item.y) ** 2)));
      expect(d).toBeLessThanOrEqual(141);
      expect(item.x).toBeGreaterThanOrEqual(150);
      expect(item.y).toBeLessThanOrEqual(421);
      expect(item.t).toBe(17);
      expect(['spread', 'rapid', 'rocket', 'laser', 'minigun', 'flame']).toContain(item.type);
    }
  });
  it('rolls prizes by weight: toasters often, cars rarely, never the Mystery prize', () => {
    const s = combatSim(), counts: Record<string, number> = {};
    for (let i = 0; i < 20000; i++) { const t = pickPrize(s); counts[t] = (counts[t] ?? 0) + 1; }
    expect((counts.toaster ?? 0) / 20000).toBeCloseTo(0.22, 1);
    expect((counts.car ?? 0) / 20000).toBeLessThan(0.02);
    expect(counts.gift).toBeUndefined();
  });
});
