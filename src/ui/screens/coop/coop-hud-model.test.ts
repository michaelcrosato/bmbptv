import {describe, expect, it} from 'vitest';
import {BOUNDS, DOOR_SPOTS, makeRoomRegistry, makeSim, newRunWorld, routeConfig, runPlayer, type Sim, type World}
  from '../../../sim/sim-api.ts';
import {t, upper} from '../../../lang/lang-api.ts';
import {coopHudModel} from './coop-hud-model.ts';

const tuning = {values: {}, decls: {}, hash: ''};
const noPings = new Map<number, number>();

function team(online = true): World {
  const seats = [runPlayer('Ann', ['deepPockets']), runPlayer('Bo', ['samus']), runPlayer('Cy', ['sneaky'])];
  return newRunWorld(routeConfig(seats, online), 3);
}
const sim = (w: World): Sim => makeSim(w, tuning, makeRoomRegistry([]));
const model = (w: World, me = 1, pings = noPings) => coopHudModel(sim(w), me, pings);

describe('the co-op HUD', () => {
  it('shows only in a co-op run', () => {
    expect(model(team(false))).toBeNull();
    expect(model(team())).not.toBeNull();
  });

  it('lists each connected player with HP or DOWN, marks you, and shows a guest\'s round trip', () => {
    const w = team();
    w.players[2]!.hp = 0;
    const m = model(w, 1, new Map([[0, -1], [1, 48]]))!;
    expect(m.mates.map(x => [x.tag, x.hp, x.out, x.you, x.ping])).toEqual([
      ['P1', 3, false, false, ''], ['P2', 3, false, true, '48ms'], ['P3', 0, true, false, '']]);
    w.players[2]!.connected = false;
    expect(model(w)!.mates.map(x => x.tag)).toEqual(['P1', 'P2']);
  });

  it('says when the friends have gone', () => {
    const w = team();
    w.players[1]!.connected = false;
    w.players[2]!.connected = false;
    expect(model(w, 0)!.line).toBe(upper(t('coop.alone')));
    expect(model(w, 0)!.line).toBe('FRIENDS DISCONNECTED / 1× ENEMY HP');
  });

  it('counts the standing team at the busiest open exit', () => {
    const w = team();
    w.phase = 'combat';
    w.circuit.portals = [{side: 0, to: 'vault', label: {id: 'room.vault.short'}, kind: 'route'}];
    const north = DOOR_SPOTS[0];
    Object.assign(w.players[0]!, {x: north.x, y: BOUNDS.t});
    expect(model(w)!.line).toBe('1/3 AT THE NORTH EXIT / ALL SURVIVORS USE THE SAME DOOR');
    Object.assign(w.players[1]!, {x: north.x + 10, y: BOUNDS.t});
    w.players[2]!.hp = 0;          // downed players are not waited for
    expect(model(w)!.line).toBe('2/2 AT THE NORTH EXIT / ALL SURVIVORS USE THE SAME DOOR');
  });

  it('shows a downed player who is reviving them and how far along, and the other ways back', () => {
    const w = team();
    w.phase = 'combat';
    expect(model(w)!.revive).toBeNull();
    Object.assign(w.players[1]!, {hp: 0, outSince: 90, x: 300, y: 300});
    Object.assign(w.players[2]!, {x: 700, y: 300});
    Object.assign(w.players[0]!, {x: 700, y: 400});
    let r = model(w)!.revive!;
    expect(r.title).toBe('YOU ARE DOWN');
    expect(r.info).toMatch(/^A teammate who stands over you for 5 s revives you\. You also come back at the next room's door, or when the team reaches \$[\d,]+ for extra HP\.$/);
    expect(r.timer).toBe(t('coop.waiting'));
    expect(r.timer).toBe('Waiting for a teammate to stand over you.');
    Object.assign(w.players[2]!, {x: 305, y: 300});
    w.players[1]!.reviveT = 0.4;
    r = model(w)!.revive!;
    expect(r.timer).toBe('P3 IS REVIVING YOU: 40%');
  });
});
