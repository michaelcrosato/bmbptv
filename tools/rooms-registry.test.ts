// Checks across every plug-in room: ids, tuning keys, enemy types and the data the menus need.
import {describe, expect, it} from 'vitest';
import {SIM_TUNING} from '../src/sim/sim-api.ts';
import {ROOM_SIMS} from '../src/rooms/room-sims.ts';
import {ROOM_VIEWS} from '../src/rooms/room-views.ts';

describe('the plug-in rooms', () => {
  it('have matching ids, views and catalogue entries', () => {
    for (const r of ROOM_SIMS) expect(r.entry.id, r.id).toBe(r.id);
    expect(new Set(ROOM_SIMS.map(r => r.id)).size).toBe(ROOM_SIMS.length); // one room per id, whatever the sort
    expect(ROOM_VIEWS.map(v => v.id).sort()).toEqual(ROOM_SIMS.map(r => r.id).sort());
  });
  it('declare every tuning key once across the whole game', () => {
    const seen = new Map<string, string>(), dupes: string[] = [];
    for (const d of SIM_TUNING) { if (seen.has(d.key)) dupes.push(`${d.key} (sim twice)`); seen.set(d.key, 'sim'); }
    for (const r of ROOM_SIMS) {
      for (const d of r.tuning) {
        if (seen.has(d.key)) dupes.push(`${d.key} (${seen.get(d.key)} and ${r.id})`);
        seen.set(d.key, r.id);
      }
    }
    expect(dupes).toEqual([]);
  });
  it('give every enemy type one owner', () => {
    const owner = new Map<string, string>(), clashes: string[] = [];
    for (const r of ROOM_SIMS) {
      for (const t of Object.keys(r.enemyTypes)) {
        if (owner.has(t)) clashes.push(`${t}: ${owner.get(t)} and ${r.id}`);
        owner.set(t, r.id);
      }
    }
    expect(clashes).toEqual([]);
  });
  it('give each themed room a guide, a rule card and a practice setup', () => {
    for (const r of ROOM_SIMS.filter(x => x.entry.kind === 'themed')) {
      expect(r.guide, r.id).not.toBeNull();
      expect(r.ruleCard, r.id).not.toBeNull();
      expect(r.practice.length, r.id).toBeGreaterThan(0);
    }
  });
});
