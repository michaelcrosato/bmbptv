import {describe, expect, it} from 'vitest';
import {BOUNDS, DOOR_SPOTS, makeRoomRegistry, makeSim, newRunWorld, routeConfig, type Sim, type World}
  from '../../../sim/sim-api.ts';
import {COOP_HUD_TEXT, coopHudModel} from './coop-hud-model.ts';

const tuning = {values: {}, decls: {}, hash: ''};
const noPings = new Map<number, number>();

function team(online = true): World {
  return newRunWorld(routeConfig([{name: 'Ann', perk: 'A'}, {name: 'Bo', perk: 'C'}, {name: 'Cy', perk: 'B'}],
    online), 3);
}
const sim = (w: World): Sim => makeSim(w, tuning, makeRoomRegistry([]));
const model = (w: World, me = 1, pings = noPings) => coopHudModel(sim(w), me, pings);

describe('the co-op HUD', () => {
  it('shows only in a co-op run', () => {
    expect(model(team(false))).toBeNull();
    expect(model(team())).not.toBeNull();
  });

  it('lists each connected player with lives or OUT, marks you, and shows a guest\'s round trip', () => {
    const w = team();
    w.players[2]!.lives = 0;
    const m = model(w, 1, new Map([[0, -1], [1, 48]]))!;
    expect(m.mates.map(x => [x.tag, x.lives, x.out, x.you, x.ping])).toEqual([
      ['P1', 3, false, false, ''], ['P2', 3, false, true, '48ms'], ['P3', 0, true, false, '']]);
    w.players[2]!.connected = false;
    expect(model(w)!.mates.map(x => x.tag)).toEqual(['P1', 'P2']);
  });

  it('says when the friends have gone', () => {
    const w = team();
    w.players[1]!.connected = false;
    w.players[2]!.connected = false;
    expect(model(w, 0)!.line).toBe(COOP_HUD_TEXT.alone);
  });

  it('counts the team at the busiest open exit, and says who is holding the doors', () => {
    const w = team();
    w.phase = 'combat';
    w.circuit.portals = [{side: 0, to: 'vault', label: 'VAULT', kind: 'route'}];
    const north = DOOR_SPOTS[0];
    Object.assign(w.players[0]!, {x: north.x, y: BOUNDS.t});
    expect(model(w)!.line).toBe('1/3 AT THE NORTH EXIT / ALL SURVIVORS USE THE SAME DOOR');
    Object.assign(w.players[1]!, {x: north.x + 10, y: BOUNDS.t});
    w.players[2]!.lives = 0;          // out players are not waited for
    expect(model(w)!.line).toBe('2/2 AT THE NORTH EXIT / ALL SURVIVORS USE THE SAME DOOR');
    w.players[2]!.lives = 1;
    w.players[2]!.deadT = 0.5;
    expect(model(w)!.line).toBe(`P3 IS ON THE WAY BACK / ${COOP_HUD_TEXT.holding}`);
  });

  it('shows the way back after a death, with no claim button', () => {
    const w = team();
    Object.assign(w.players[1]!, {lives: 2, deadT: 0.64});
    expect(model(w)!.revive).toEqual({title: 'RETURNING IN 0.6s', info: COOP_HUD_TEXT.returning, timer: '',
      button: '', canClaim: false});
    w.players[1]!.deadT = 0;
    expect(model(w)!.revive).toBeNull();
  });

  it('counts down to a spare-life claim, then names the teammate who gives it', () => {
    const w = team();
    w.phase = 'combat';
    w.t = 100;
    Object.assign(w.players[1]!, {lives: 0, outSince: 90});
    let r = model(w)!.revive!;
    expect(r.title).toBe('OUT OF LIVES');
    expect(r.info).toMatch(/^You revive when the team enters the next room or reaches \$[\d,]+ for an extra life\.$/);
    expect(r.timer).toBe('Spare-life claim unlocks in 20s of play. A teammate must have 2 or more lives.');
    expect([r.button, r.canClaim]).toEqual([COOP_HUD_TEXT.claimAny, false]);
    w.t = 121;
    w.players[2]!.lives = 4;
    r = model(w)!.revive!;
    expect(r.timer).toBe('P3 has 4 lives. Claim one; they always keep at least one.');
    expect([r.button, r.canClaim]).toEqual(['CLAIM P3\'S SPARE LIFE · SPACE', true]);
    w.players[0]!.lives = 1;
    w.players[2]!.lives = 1;
    r = model(w)!.revive!;
    expect([r.timer, r.button, r.canClaim]).toEqual([COOP_HUD_TEXT.waitDonor, COOP_HUD_TEXT.claimAny, false]);
  });
});
