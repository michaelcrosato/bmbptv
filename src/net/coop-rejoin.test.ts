// A three-player show over the loopback in which one guest joins, plays, leaves in the middle of driving and comes
// back: the host parks the vehicle where the guest stood, the enemies' health follows the team down and back up, the
// returning guest takes the same seat and its ride, and every guest ends with exactly the host's World.
import {describe, expect, it} from 'vitest';
import {hashValue, NEUTRAL_INPUT, type InputFrame} from '../core/core-api.ts';
import {makeRoomRegistry, makeSim, newRunWorld, routeConfig, spawnEnemy, step, type Player, type StepContext,
  type World} from '../sim/sim-api.ts';
import {LOBBY_TEXT, LoopbackHub, NetGuest, NetHost} from './net-api.ts';

const MS = 1000 / 60;
// No arrivals, floor attacks, supplies or enemy fire: the show only does what the test does.
const ctx: StepContext = {rooms: makeRoomRegistry([]), tuning: {decls: {}, hash: 'quiet', values: {
  'spawn.stop': true, 'spawn.hazards': false, 'spawn.supplies': false, 'enemy.fire': false}}};
const token = (n: number) => `SEAT${n}`.padEnd(24, 'Q');

class Studio {
  readonly hub = new LoopbackHub(3);
  readonly host: NetHost;
  readonly guests = new Map<number, NetGuest>();
  world: World | null = null;
  notices: string[] = [];
  now = 0;

  constructor() {
    this.hub.faults = {latencyMs: 30, jitterMs: 10, loss: 0.05, dup: 0.02};
    this.host = new NetHost(this.hub.transport(), 'b1', {now: () => this.now, world: () => this.world,
      mode: () => 'play', music: () => 0, changed: () => undefined,
        notice: t => { this.notices.push(`${t.id}:${String(t.values?.player ?? '')}`); }});
    this.host.open('Host', 'STUDIO23');
    this.wait(300);
  }

  join(n: number): NetGuest {
    const g = new NetGuest(this.hub.transport(), 'b1', {now: () => this.now, ctx: () => ctx,
      changed: () => undefined, started: () => undefined, toLobby: () => undefined});
    g.join('STUDIO23', `Guest${n}`, token(n));
    this.guests.set(n, g);
    this.wait(300);
    return g;
  }

  // Real time passes; with play, the host steps and every running guest sends its frame.
  wait(ms: number, play = false, input: (pid: number) => InputFrame = () => NEUTRAL_INPUT): void {
    for (let t = 0; t < ms; t += MS) {
      this.now += MS;
      this.hub.pump(this.now);
      const w = this.world;
      if (play && w) {
        const remote = this.host.inputs(w);
        const frames = w.players.map((_, pid) => (pid === 0 ? input(0) : remote.frames[pid] ?? NEUTRAL_INPUT));
        this.host.afterStep(w, step(w, frames, remote.commands, ctx));
        for (const g of this.guests.values()) if (g.running) g.step(input(g.pid));
      }
      if (Math.floor(this.now / 50) !== Math.floor((this.now - MS) / 50)) {
        this.host.tick(this.now);
        for (const g of this.guests.values()) g.tick(this.now);
      }
    }
  }
  play(ms: number, input?: (pid: number) => InputFrame): void { this.wait(ms, true, input); }

  p(pid: number): Player {
    const p = this.world?.players[pid];
    if (!p) throw new Error(`no P${pid + 1}`);
    return p;
  }
  guest(n: number): NetGuest {
    const g = this.guests.get(n);
    if (!g) throw new Error(`no guest ${n}`);
    return g;
  }
  // Every guest still in the show holds exactly the host's World (after a moment without steps).
  converged(): boolean {
    const host = hashValue(this.world);
    return [...this.guests.values()].filter(g => g.running).every(g => hashValue(g.feed.latest) === host);
  }

  // The show with this many guests, past the walk-on (everyone pressed ready) and into the Money Pit's fight.
  start(guests: number): World {
    for (let n = 1; n <= guests; n++) this.join(n).setReady(true);
    this.wait(300);
    expect(this.host.start(players => { this.world = newRunWorld(routeConfig(players, true), 21); })).toBe(true);
    this.wait(300);
    this.play(3000, () => ({...NEUTRAL_INPUT, action: 1}));
    this.play(1000);
    const w = this.world as World;
    expect([w.phase, w.circuit.current, w.broadcast.lock]).toEqual(['combat', 'money', 0]);
    return w;
  }
}

// Simulated-time network runs: a time limit sized for a busy machine (plan 0.4); no assertion depends on it.
const BUSY = {timeout: 30_000};

describe('co-op: a guest leaves mid-vehicle and comes back', BUSY, () => {
  it('parks the ride, follows the team size, and gives the returning guest its seat and its ride', () => {
    const s = new Studio(), w = s.start(2), a = s.guest(1);
    // A tough enemy at 60% health, and P2 driving a jeep with two armor hits.
    const e = spawnEnemy(makeSim(w, ctx.tuning, ctx.rooms), 'tank', 0, {x: 820, y: 120, facing: 0});
    if (!e) throw new Error('enemy');
    const base = e.baseHp;
    e.hp = e.maxHp * 0.6;
    Object.assign(s.p(1), {x: 300, y: 300, r: 18, vehicle: {type: 'jeep', hp: 2, maxHp: 2, vx: 0, vy: 0, heading: 0,
      aim: 0, walk: 0, hit: 0, flash: 0, ttl: 40, entryInvulnT: 0, entryInvulnMax: 1.5, shootT: 1}});
    s.play(500, pid => ({...NEUTRAL_INPUT, mx: pid === 1 ? 127 : 0}));   // P2 drives east for half a second
    expect(s.p(1).x).toBeGreaterThan(330);
    expect(e.maxHp).toBe(base * 3);

    a.close();                                   // the tab reloads mid-drive: no goodbye, the seat is kept
    s.guests.delete(1);
    s.play(400);
    expect(s.p(1)).toMatchObject({connected: false, vehicle: null, r: 10});
    expect(w.rides).toHaveLength(1);
    expect(w.rides[0]).toMatchObject({type: 'jeep', hp: 2, room: 'money', x: s.p(1).x, y: s.p(1).y}); // where it stood
    expect(e.maxHp).toBe(base * 2);
    expect(e.hp / e.maxHp).toBeCloseTo(0.6, 9);
    s.play(600);
    s.wait(500);
    expect(s.converged()).toBe(true);            // the other guest sees the parked ride and the empty seat

    const back = s.join(1);                      // the reload: same token, same seat
    expect([back.pid, back.running]).toEqual([1, true]);
    s.play(300);
    expect(s.p(1)).toMatchObject({connected: true, name: 'Guest1'});
    expect(s.p(1).invuln).toBeGreaterThan(2);
    expect(s.p(1).vehicle).toMatchObject({type: 'jeep', hp: 2});   // standing on the ride: back in it
    expect(w.rides).toHaveLength(0);
    expect(e.maxHp).toBe(base * 3);
    expect(e.hp / e.maxHp).toBeCloseTo(0.6, 9);
    expect(s.notices).toContain('net.back:Guest1');

    const x = s.p(1).x;
    s.play(500, pid => ({...NEUTRAL_INPUT, mx: pid === 1 ? -127 : 0}));
    expect(s.p(1).x).toBeLessThan(x - 50);       // its frames drive the jeep again
    s.hub.faults = {latencyMs: 30, jitterMs: 0, loss: 0, dup: 0};
    s.play(500);
    s.wait(500);
    expect(s.converged()).toBe(true);
    const me = back.feed.prediction.predicted, host = s.p(1);
    expect(me && Math.abs(me.x - host.x) + Math.abs(me.y - host.y)).toBeLessThan(0.001);

    back.leave();                                // Leave for good: the seat is not kept
    s.guests.delete(1);
    s.play(300);
    expect(s.p(1).connected).toBe(false);
    expect(s.join(1).status).toBe(LOBBY_TEXT.started);
  });

  it("doesn't end the show while the team's last standing player is only briefly out of touch", () => {
    const s = new Studio(), w = s.start(1), g = s.guest(1);
    Object.assign(s.p(0), {hp: 0, outSince: w.t});      // the host is down: P2 is the last one standing
    s.play(300);
    s.guests.delete(1);                          // P2's page stalls for six seconds
    s.play(6000);
    expect(w.team.ended).toBe(false);
    expect(s.p(1)).toMatchObject({connected: true, hp: 3});
    s.guests.set(1, g);
    s.play(300);
    expect(g.screen(s.now).kind).toBe('play');
    s.guests.delete(1);                          // gone for good: after the silence limit the show ends as before
    s.play(14000);
    expect(s.p(1).connected).toBe(false);
    expect(w.team).toMatchObject({ended: true, win: false});
  });

  it('two guests still standing go quiet together: one stays in play, and the show goes on', () => {
    const s = new Studio(), w = s.start(2), [g1, g2] = [s.guest(1), s.guest(2)];
    Object.assign(s.p(0), {hp: 0, outSince: w.t});
    s.play(300);
    s.guests.clear();                            // the host's own network hiccups: nobody is heard for six seconds
    s.play(6000);
    expect(w.team.ended).toBe(false);
    expect([s.p(1).connected, s.p(2).connected].filter(Boolean)).toHaveLength(1);  // the other is away
    expect(s.notices.filter(n => n.startsWith('net.lost:'))).toHaveLength(1);  // never both at once
    s.guests.set(1, g1); s.guests.set(2, g2);
    s.play(300);
    expect([s.p(1).connected, s.p(2).connected]).toEqual([true, true]);
  });

  it('a standing guest who is away when the rest of the team goes down stands in again', () => {
    const s = new Studio(), w = s.start(1), g = s.guest(1);
    s.play(300);
    s.guests.delete(1);                          // P2's page stalls for six seconds, and is taken out of play at 4 s
    s.play(4500);
    expect(s.p(1).connected).toBe(false);
    Object.assign(s.p(0), {hp: 0, outSince: w.t});      // meanwhile the host goes down
    s.play(1500);
    expect(w.team.ended).toBe(false);
    expect(s.p(1)).toMatchObject({connected: true, hp: 3});
    s.guests.set(1, g);
    s.play(300);
    expect(g.screen(s.now).kind).toBe('play');
    expect(s.notices.filter(n => n === 'net.lost:Guest1')).toHaveLength(1);
  });
});
