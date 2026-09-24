// Co-op rules through whole steps with two to four players: every rule acts on its own player (targets, hits,
// pickups, messages), doors wait for the whole living team, out players, spare-life claims, revives at the next
// door, continues, the team-out timer, health that follows the team as players leave and come back, and a player
// who leaves mid-vehicle.
import {describe, expect, it} from 'vitest';
import {NEUTRAL_INPUT, type InputFrame} from '../../core/core-api.ts';
import {buildTuningTable} from '../../tuning/tuning-api.ts';
import type {Command} from '../commands.ts';
import {spawnEnemy} from '../enemies/enemies.ts';
import type {SimEvent} from '../events.ts';
import {spawnPickup} from '../pickups/pickups.ts';
import {makeRoomRegistry} from '../rooms/room-registry.ts';
import {routeConfig} from '../run/run-config.ts';
import type {Sim, StepContext} from '../sim-types.ts';
import {SIM_TUNING} from '../sim-tuning.ts';
import {step} from '../step/step-order.ts';
import {giveVehicle} from '../vehicles/vehicles.ts';
import {makeSim} from '../world/sim-context.ts';
import {createWorld} from '../world/world-new.ts';
import type {Enemy, Player, World} from '../world/world-types.ts';

// A quiet co-op show: no arrivals, floor attacks, supplies or enemy fire unless a test adds them.
const QUIET = {'spawn.stop': true, 'spawn.hazards': false, 'spawn.supplies': false, 'enemy.fire': false};

class Show {
  readonly w: World;
  readonly ctx: StepContext;
  events: SimEvent[] = [];

  constructor(players: number, values: Record<string, unknown> = {}) {
    const list = Array.from({length: players}, (_, i) => ({name: `P${i + 1}`, perk: null}));
    this.w = createWorld(routeConfig(list, true), 3);
    this.ctx = {tuning: buildTuningTable(SIM_TUNING, {...QUIET, ...values}), rooms: makeRoomRegistry([])};
    // The walk-on, skipped by everyone pressing ready, then the Money Pit's fight once the entry grace is over.
    for (let i = 0; i < 600 && this.w.phase !== 'combat'; i++) this.step(1, [], () => ({...NEUTRAL_INPUT, action: 1}));
    for (let i = 0; i < 600 && this.w.broadcast.lock > 0; i++) this.step();
    for (const p of this.w.players) { p.invuln = 0; p.invulnerabilityT = 0; p.shield = 0; }
    this.events = [];
  }

  get sim(): Sim { return makeSim(this.w, this.ctx.tuning, this.ctx.rooms, this.events); }
  p(pid: number): Player {
    const p = this.w.players[pid];
    if (!p) throw new Error(`no P${pid + 1}`);
    return p;
  }

  step(n = 1, commands: Command[] = [], frame: (pid: number) => InputFrame = () => NEUTRAL_INPUT): void {
    for (let i = 0; i < n; i++) {
      this.events.push(...step(this.w, this.w.players.map((_, pid) => frame(pid)), i ? [] : commands, this.ctx));
    }
  }
  seconds(s: number, frame?: (pid: number) => InputFrame): void { this.step(Math.round(s * 60), [], frame); }

  // A hit that costs a life right now.
  knockOut(pid: number): void {
    const p = this.p(pid);
    Object.assign(p, {lives: 1, invuln: 0, invulnerabilityT: 0, shield: 0, deadT: 0});
    const e = this.enemy(p.x, p.y, 'grunt');
    this.step();
    e.dead = true;
    this.seconds(0.3);
  }
  enemy(x: number, y: number, type = 'grunt'): Enemy {
    const e = spawnEnemy(this.sim, type, 0, {x, y, facing: 0});
    if (!e) throw new Error('enemy');
    return e;
  }
  place(pid: number, x: number, y: number): void { Object.assign(this.p(pid), {x, y}); }
  texts(k: 'notice' | 'caption' | 'banner', pid?: number): string[] {
    return this.events.filter(e => e.k === k && (pid === undefined || (e as {pid?: number}).pid === pid))
      .map(e => (e as {text: string}).text);
  }
}

describe('co-op: every rule acts on its own player', () => {
  it('enemies chase the nearest living player: never one who is out, respawning or away', () => {
    const s = new Show(4);
    s.place(0, 260, 300); s.place(1, 250, 300); s.place(2, 240, 300); s.place(3, 700, 300);
    s.p(0).lives = 0; s.p(0).outSince = 0;
    s.p(1).deadT = 0.6;
    s.step(1, [{c: 'leave', pid: 2}]);
    const e = s.enemy(200, 300);
    s.step();
    expect(e.target).toBe(3);
    s.step(1, [{c: 'join', pid: 2, name: 'P3'}]);
    expect(e.target).toBe(2);
  });

  it('a shot hits the first living player on its path, and passes over an out one', () => {
    const s = new Show(2, {'enemy.fire': true});
    s.place(0, 400, 300); s.place(1, 500, 300);
    s.p(0).lives = 0; s.p(0).outSince = 0;
    s.w.shots.push({id: 999, x: 350, y: 300, vx: 600, vy: 0, t: 5, r: 4, type: 'normal', source: 'enemy', dead: false});
    s.step(20);
    expect([s.p(0).lives, s.p(1).lives]).toEqual([0, 2]);
  });

  it('personal items and messages go to their owner', () => {
    const s = new Show(3);
    s.w.pickups.length = 0;
    s.place(0, 200, 200); s.place(1, 480, 300); s.place(2, 760, 400);
    spawnPickup(s.sim, 'rocket', 480, 300);
    spawnPickup(s.sim, 'invulnerability', 760, 400);
    const mine = spawnPickup(s.sim, 'heart', 200, 200, 14, 1); // only P2 may take this one, though P1 stands on it
    s.step(2);
    expect(s.p(1).weapon).toBe('rocket');
    expect(s.p(2).invulnerabilityT).toBeGreaterThan(5);
    expect([s.p(0).lives, s.p(1).lives, mine?.collected]).toEqual([3, 3, false]);
    expect(s.texts('notice', 1).join()).toContain('ROCKET');
    expect(s.texts('notice', 2).join()).toContain('Invulnerable');
    expect(s.texts('caption')).toEqual([]);
    expect(s.texts('notice', 0)).toEqual([]);
  });
});

describe('co-op: doors, out players and revives', () => {
  function atExit(s: Show): void {
    s.w.phase = 'exit';
    s.w.circuit.doorLock = 0;
    s.step();
  }

  it('the whole living team must stand in the same door; out and away players are not waited for', () => {
    const s = new Show(4);
    s.knockOut(3);
    s.step(1, [{c: 'leave', pid: 2}]);
    atExit(s);
    s.place(0, 480, 22); s.place(2, 700, 400);
    s.step(5);
    expect(s.w.phase).toBe('exit');              // P2 is still in the room
    s.place(1, 470, 22); s.p(1).deadT = 0.5;
    s.step(5);
    expect(s.w.phase).toBe('exit');              // P2 is at the door but still getting up from a hit
    s.seconds(0.5);
    expect(s.w.phase).toBe('exit');              // back up at the safest spot, away from the door
    s.place(1, 470, 22);
    s.step();
    expect(s.w.phase).toBe('transition');
    expect(s.w.circuit.travel?.to).toBe('motor');
  });

  it('the next room revives out players at the door, spread along the wall; away players stay away', () => {
    const s = new Show(4);
    s.knockOut(3);
    s.step(1, [{c: 'leave', pid: 2}]);
    atExit(s);
    s.place(0, 480, 22); s.place(1, 470, 22);
    for (let i = 0; i < 120 && s.w.circuit.current === 'money'; i++) s.step();
    expect(s.w.circuit.current).toBe('motor');
    const [a, b, c, d] = s.w.players as [Player, Player, Player, Player];
    expect([a.y, b.y, d.y]).toEqual([445, 445, 445]);
    expect([a.x, b.x, d.x]).toEqual([448, 480, 512]);
    expect(d).toMatchObject({lives: 1, outSince: -1, deadT: 0, weapon: 'blaster'});
    expect(d.invulnerabilityT).toBeGreaterThan(5);
    expect(c).toMatchObject({connected: false, lives: 3});
  });

  it('an away player waits at the new room\'s door, past the row, and comes back there', () => {
    const s = new Show(3);
    s.place(2, 480, 170);                        // where The House's body would be in the next room
    s.step(1, [{c: 'leave', pid: 2}]);
    atExit(s);
    s.place(0, 480, 22); s.place(1, 470, 22);
    for (let i = 0; i < 120 && s.w.circuit.current === 'money'; i++) s.step();
    expect(s.w.circuit.current).toBe('motor');
    s.step(1, [{c: 'join', pid: 2, name: 'P3'}]);
    expect(s.w.players.map(p => [p.x, p.y])).toEqual([[464, 445], [496, 445], [528, 445]]);
    expect(s.p(2)).toMatchObject({connected: true, lives: 3});
  });

  it('an out player claims a spare life after 30 s of play: most lives, then lowest seat, never the last', () => {
    const s = new Show(4);
    s.knockOut(0);
    s.p(1).lives = 3; s.p(2).lives = 3; s.p(3).lives = 1;
    const press = (pid: number) => ({...NEUTRAL_INPUT, action: pid === 0 ? 1 : 0});
    s.seconds(29, press);
    expect(s.p(0).lives).toBe(0);
    s.w.team.freeze = 0.5;                       // someone else's hit freeze: the claim clock waits
    s.seconds(0.5, press);
    s.seconds(0.6, press);
    expect(s.p(0).lives).toBe(0);
    s.seconds(0.6, press);
    expect([s.p(0).lives, s.p(1).lives, s.p(2).lives, s.p(3).lives]).toEqual([1, 2, 3, 1]);
    expect(s.texts('notice')).toContain('P1 CLAIMED A SPARE LIFE FROM P2 / 2 LEFT');
    s.seconds(1);
    expect(s.p(0).deadT).toBe(0);
    s.step(1, [{c: 'claimLife', pid: 0}]);      // a second claim after coming back does nothing
    expect(s.p(1).lives).toBe(2);
  });
});

describe('co-op: the team-out timer and continues', () => {
  it('the show ends 1.1 s after every connected player is out; an away player with lives does not hold it', () => {
    const s = new Show(3);
    s.knockOut(0);
    s.step(1, [{c: 'leave', pid: 2}]);
    s.knockOut(1);
    expect(s.w.team.ended).toBe(false);
    s.seconds(0.6);
    s.step(1, [{c: 'join', pid: 2, name: 'P3'}]); // back in time: the timer stops
    s.seconds(3);
    expect(s.w.team.ended).toBe(false);
    s.step(1, [{c: 'leave', pid: 2}]);
    s.seconds(1.05);
    expect(s.w.team.ended).toBe(false);
    s.seconds(0.1);
    expect(s.w.team).toMatchObject({ended: true, win: false});
  });

  it('a continue brings every connected player back side by side; an away player is not revived', () => {
    const s = new Show(4);
    s.knockOut(3);
    s.step(1, [{c: 'leave', pid: 3}]);
    s.knockOut(0); s.knockOut(1); s.knockOut(2);
    s.seconds(1.2);
    expect(s.w.team.ended).toBe(true);
    s.step(1, [{c: 'continue'}]);
    const back = [0, 1, 2].map(pid => s.p(pid));
    expect(back.map(p => p.lives)).toEqual([3, 3, 3]);
    expect(back.map(p => p.x)).toEqual([442, 480, 518]);
    expect(new Set(back.map(p => `${p.x},${p.y}`)).size).toBe(3);
    expect(s.p(3)).toMatchObject({lives: 0, connected: false});
    s.seconds(1.5);
    expect(s.w.team.ended).toBe(false);
  });

  it('a player who comes back while the results show is continued with the team', () => {
    const s = new Show(2);
    s.knockOut(1);
    s.step(1, [{c: 'leave', pid: 1}]);
    s.knockOut(0);
    s.seconds(1.2);
    expect(s.w.team.ended).toBe(true);
    // The host steps no more on the results screen, so the guest's return reaches the step with the Continue press
    // (the host's own command comes first).
    s.step(1, [{c: 'continue'}, {c: 'join', pid: 1, name: 'P2'}]);
    expect([s.p(0).lives, s.p(1).lives]).toEqual([3, 3]);
    expect([s.p(0).x, s.p(1).x]).toEqual([461, 499]);
    expect(s.p(1)).toMatchObject({connected: true, outSince: -1, weapon: 'spread'});
  });
});

describe('co-op: health follows the team', () => {
  it('enemies keep their share of health as players leave and come back, and new arrivals match the team', () => {
    const s = new Show(3);
    s.step();
    const e = s.enemy(800, 120, 'gunner');
    const base = e.baseHp;
    expect(e.maxHp).toBe(base * 3);
    e.hp = e.maxHp * 0.6;
    s.step(1, [{c: 'leave', pid: 2}]);
    expect(e.maxHp).toBe(base * 2);
    expect(e.hp).toBeCloseTo(base * 2 * 0.6, 9);
    s.step(1, [{c: 'leave', pid: 1}]);
    const alone = s.enemy(800, 440, 'gunner');
    expect([e.maxHp, alone.maxHp]).toEqual([base, base]);
    s.step(1, [{c: 'join', pid: 1, name: 'P2'}, {c: 'join', pid: 2, name: 'P3'}]);
    expect([e.maxHp, alone.maxHp]).toEqual([base * 3, base * 3]);
    expect(e.hp).toBeCloseTo(base * 3 * 0.6, 9);
    expect(alone.hp).toBe(alone.maxHp);
  });
});

describe('co-op: vehicles', () => {
  it("every driver's hit flash fades, not only the first player's", () => {
    const s = new Show(2, {'vehicle.armor': 3});
    s.place(1, 600, 300);
    expect(giveVehicle(s.sim, s.p(1), 'jeep')).toBe(true);
    s.seconds(2);                                // past the vehicle's entry protection
    s.w.shots.push({id: 998, x: 560, y: 300, vx: 600, vy: 0, t: 5, r: 4, type: 'normal', source: 'enemy', dead: false});
    s.step(8);
    expect(s.p(1).vehicle).toMatchObject({hp: 2});
    s.seconds(0.3);
    expect(s.p(1).vehicle?.hit).toBe(0);
  });

  it('a player who leaves mid-vehicle leaves it parked, with its armor and time, for anyone to take', () => {
    const s = new Show(2, {'vehicle.armor': 3});
    s.place(0, 200, 300); s.place(1, 600, 300);
    giveVehicle(s.sim, s.p(1), 'tank');
    s.seconds(1);
    const ttl = s.p(1).vehicle?.ttl ?? 0;
    s.step(1, [{c: 'leave', pid: 1}]);
    expect(s.p(1)).toMatchObject({vehicle: null, r: 10, connected: false});
    expect(s.w.rides).toHaveLength(1);
    expect(s.w.rides[0]).toMatchObject({type: 'tank', hp: 3, x: 600, y: 300, room: 'money'});
    expect(s.w.rides[0]?.ttl).toBeCloseTo(ttl - 1 / 60, 6);
    s.place(0, 600, 300);                        // a teammate walks onto it
    s.step(3);
    expect(s.p(0).vehicle).toMatchObject({type: 'tank', hp: 3});
    expect(s.w.rides).toHaveLength(0);
    s.step(1, [{c: 'join', pid: 1, name: 'P2'}]);
    expect(s.p(1)).toMatchObject({connected: true, vehicle: null});
  });
});
