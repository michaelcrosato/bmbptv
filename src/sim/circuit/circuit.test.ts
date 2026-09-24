import {describe, expect, it} from 'vitest';
import {NEUTRAL_INPUT} from '../../core/core-api.ts';
import {practiceConfig, routeConfig} from '../run/run-config.ts';
import {setPhase} from '../phases/phases.ts';
import type {Player} from '../world/world-types.ts';
import {enterRoom, finishRoom, roomRecord} from './circuit.ts';
import {circuitKit, eventsOfKind, stepUntil, stubRoom, stubSecret} from './circuit-test-kit.ts';
import {doorReached, portalList, refreshPortals, stepDoors} from './doors.ts';
import {exitIdlePrompt} from './exit-reminder.ts';

const house = () => stubRoom({id: 'house', kind: 'boss', tier: 6, secret: 'winners', doors: []},
  {phaseStep: () => false}, stubSecret('winners', 'house', 'lounge'));
const solo = () => routeConfig([{name: 'P1', perk: null}]);
const at = (p: Player | undefined, x: number, y: number) => { if (p) { p.x = x; p.y = y; } };

describe('the route start', () => {
  it('opens on the contestants walk-on, then starts the Money Pit from its west door', () => {
    const kit = circuitKit(solo());
    kit.step();
    expect(kit.w.broadcast.entrance).not.toBeNull();
    expect(kit.w.phase).toBe('intro');
    expect(kit.w.circuit.started).toBe(false);
    stepUntil(kit, () => kit.w.phase === 'combat', 600);
    expect(kit.w.circuit.current).toBe('money');
    expect(kit.w.circuit.entry).toBe(3);
    expect(kit.w.players[0]?.x).toBeLessThan(200);
    expect(kit.w.encounter?.room).toBe('money');
    expect(kit.w.circuit.path).toEqual(['money']);
  });
  it('the stage caption names the first room', () => {
    const kit = circuitKit(solo());
    const captions = eventsOfKind(kit.step(), 'caption').map(e => e.text);
    expect(captions).toContain(
      'CONTESTANT STAGE / Four booths. Down the aisle, then through the right door to the Money Pit.');
  });
  it('drops the room gun beside the team when the wave starts', () => {
    const kit = circuitKit(solo());
    stepUntil(kit, () => kit.w.phase === 'combat', 600);
    expect(kit.w.pickups.some(p => p.type === 'minigun')).toBe(true);
  });
});

describe('open doors', () => {
  it('route rooms open north to the next level, and west to an earned secret room', () => {
    const kit = circuitKit(solo(), [house()]), s = kit.sim();
    kit.step();
    setPhase(s, 'exit');
    expect(portalList(s)).toEqual([{side: 0, to: 'motor', label: 'NEXT: MOTOR POOL', kind: 'route'}]);
    roomRecord(s, 'money').secretUnlocked = true;
    expect(portalList(s)[1]).toEqual({side: 3, to: 'fanclub', label: 'FAN CLUB', kind: 'secret'});
    roomRecord(s, 'money').secretVisited = true;
    expect(portalList(s)).toHaveLength(1);
  });
  it('no door is open while fighting or choosing a gift', () => {
    const kit = circuitKit(solo()), s = kit.sim();
    kit.step();
    for (const phase of ['combat', 'intermission', 'transition', 'bonus'] as const) {
      setPhase(s, phase);
      expect(portalList(s)).toEqual([]);
    }
  });
  it('secret rooms return south to their parent; The House cashes out', () => {
    const kit = circuitKit(solo(), [house()]), s = kit.sim();
    kit.step();
    enterRoom(s, 'fanclub', 1);
    setPhase(s, 'secretExit');
    expect(portalList(s)).toEqual([{side: 2, to: 'money', label: 'RETURN: MONEY PIT', kind: 'return'}]);
    enterRoom(s, 'vault', 2);
    setPhase(s, 'bonusEnd');
    expect(portalList(s)[0]?.label).toBe('NEXT: HOUSE');
    enterRoom(s, 'house', 2);
    setPhase(s, 'exit');
    expect(portalList(s)[0]).toEqual({side: 0, to: 'finish', label: 'CASH OUT', kind: 'route'});
  });
  it('a practice room ends the test through its north door', () => {
    const geo = stubRoom({id: 'geometry'});
    const kit = circuitKit(practiceConfig('geometry', 'P1'), [geo]), s = kit.sim();
    kit.step();
    setPhase(s, 'exit');
    expect(portalList(s)[0]).toMatchObject({side: 0, to: 'finish', label: 'END ROOM TEST'});
  });
  it("Dev Mode's tour leads to the next map, secret rooms included", () => {
    const kit = circuitKit({...solo(), kind: 'dev', tour: true, entry: 2}), s = kit.sim();
    kit.step();
    setPhase(s, 'exit');
    expect(portalList(s)[0]).toMatchObject({to: 'fanclub', label: 'NEXT TEST: FAN CLUB'});
    roomRecord(s, 'fanclub').cleared = true;
    enterRoom(s, 'fanclub', 2);                       // a cleared secret room in the tour still leaves by the north
    expect(portalList(s)[0]).toMatchObject({side: 0, label: 'NEXT TEST: MOTOR POOL'});
    expect(s.w.broadcast.banner?.sub).toBe('NORTH TO CONTINUE / Q FOR MAP');
  });
});

describe('reaching a door', () => {
  it('means walking into the wall inside the 72-unit gap', () => {
    const p = {x: 480, y: 26} as Player;
    expect(doorReached(p, 0)).toBe(true);
    p.y = 27;
    expect(doorReached(p, 0)).toBe(false);
    p.y = 22; p.x = 516;
    expect(doorReached(p, 0)).toBe(false);
    p.x = 515.9;
    expect(doorReached(p, 0)).toBe(true);
    expect(doorReached({x: 944, y: 280} as Player, 1)).toBe(true);
    expect(doorReached({x: 480, y: 534} as Player, 2)).toBe(true);
    expect(doorReached({x: 16, y: 300} as Player, 3)).toBe(true);
  });
  it('in co-op the whole team must stand in the same open door, and nobody may be respawning', () => {
    const kit = circuitKit(routeConfig([{name: 'A', perk: null}, {name: 'B', perk: null}])), s = kit.sim();
    kit.step();
    setPhase(s, 'exit');
    s.w.circuit.doorLock = 0;
    const [a, b] = s.w.players;
    at(a, 480, 22); at(b, 480, 300);
    stepDoors(s);
    expect(s.w.phase).toBe('exit');
    at(b, 480, 520); if (b) b.y = 538;
    stepDoors(s);
    expect(s.w.phase).toBe('exit');
    at(b, 470, 22); if (b) b.deadT = 0.5;
    stepDoors(s);
    expect(s.w.phase).toBe('exit');
    if (b) b.deadT = 0;
    stepDoors(s);
    expect(s.w.phase).toBe('transition');
    expect(s.w.circuit.travel).toEqual({to: 'motor', entry: 2});
  });
  it('an out player does not hold the team back', () => {
    const kit = circuitKit(routeConfig([{name: 'A', perk: null}, {name: 'B', perk: null}])), s = kit.sim();
    kit.step();
    setPhase(s, 'exit');
    s.w.circuit.doorLock = 0;
    const [a, b] = s.w.players;
    at(a, 480, 22);
    if (b) b.lives = 0;
    stepDoors(s);
    expect(s.w.phase).toBe('transition');
  });
});

describe('travel', () => {
  it('shows the travel card for 1.25 s, then enters the next room from the opposite door', () => {
    const kit = circuitKit(solo()), s = kit.sim();
    stepUntil(kit, () => kit.w.phase === 'combat', 600);
    setPhase(s, 'exit');
    s.w.circuit.doorLock = 0;
    at(s.w.players[0], 480, 22);
    kit.step();
    expect(kit.w.phase).toBe('transition');
    const n = stepUntil(kit, () => kit.w.circuit.current === 'motor', 200);
    expect(n).toBeGreaterThanOrEqual(74);
    expect(n).toBeLessThanOrEqual(77);
    expect(kit.w.circuit.entry).toBe(2);
    expect(kit.w.phase).toBe('combat');
    expect(kit.w.circuit.path).toEqual(['money', 'motor']);
  });
  it('coming back from a secret room arrives at the parent west door with the exits already open', () => {
    const kit = circuitKit(solo()), s = kit.sim();
    kit.step();
    roomRecord(s, 'money').cleared = true;
    roomRecord(s, 'money').gift = true;
    enterRoom(s, 'fanclub', 1);
    expect(roomRecord(s, 'money').secretVisited).toBe(true);
    setPhase(s, 'secretExit');
    s.w.circuit.doorLock = 0;
    at(s.w.players[0], 480, 538);
    kit.step();
    stepUntil(kit, () => kit.w.circuit.current === 'money', 200);
    expect(kit.w.circuit.entry).toBe(3);
    expect(kit.w.phase).toBe('exit');
    expect(kit.w.team.giftChosen).toBe(true);
    expect(kit.w.broadcast.banner?.text).toBe('BACK TO MONEY PIT');
  });
  it('returning to cleared prize and boss rooms reopens their own exit phases', () => {
    const kit = circuitKit(solo(), [house()]), s = kit.sim();
    kit.step();
    roomRecord(s, 'vault').cleared = true;
    enterRoom(s, 'vault', 3);
    expect(s.w.phase).toBe('bonusEnd');
    roomRecord(s, 'house').cleared = true;
    enterRoom(s, 'house', 3);
    expect(s.w.phase).toBe('victoryExit');
    refreshPortals(s);
    expect(s.w.circuit.portals[0]?.label).toBe('CASH OUT');
    expect(s.w.broadcast.banner?.sub).toBe('NORTH TO CASH OUT / Q FOR MAP');
  });
  it("a plug-in room's own return hook can't leave the team without an open door", () => {
    const hooks: string[] = [];
    const geo = stubRoom({id: 'geometry'}, {enter: (s, _e, returning) => {
      hooks.push(returning ? 'back' : 'first');
      if (returning) setPhase(s, 'intermission');
    }});
    const kit = circuitKit(practiceConfig('geometry', 'P1'), [geo]), s = kit.sim();
    kit.step();
    roomRecord(s, 'geometry').cleared = true;
    roomRecord(s, 'geometry').gift = true;
    enterRoom(s, 'geometry', 2);
    expect(hooks).toEqual(['first', 'back']);
    expect(s.w.phase).toBe('exit');
    refreshPortals(s);
    expect(s.w.circuit.portals[0]?.label).toBe('END ROOM TEST');
    expect(s.w.broadcast.banner?.sub).toBe('NORTH TO END THE TEST / Q FOR MAP');   // not "continue": it ends the test
  });
  it("rule cards are for themed rooms and their secret rooms, not the route's (the Winner's Lounge included)", () => {
    const powder = stubRoom({id: 'powder', secret: 'fusebox'}, {}, stubSecret('fusebox', 'powder', 'secretBonus'));
    const kit = circuitKit(solo(), [house(), powder]), s = kit.sim();
    kit.step();
    enterRoom(s, 'winners', 1);
    expect(s.w.broadcast.briefing).toBeNull();
    enterRoom(s, 'fusebox', 1);
    expect(s.w.broadcast.briefing?.room).toBe('fusebox');
  });
  it('the cash-out door ends the show as a win', () => {
    const kit = circuitKit(solo()), s = kit.sim();
    kit.step();
    enterRoom(s, 'finish', 2);
    expect(s.w.team.ended).toBe(true);
    expect(s.w.team.win).toBe(true);
  });
});

describe('the "use a door" reminder', () => {
  it('comes after 8 still seconds in a clear room, then every 12 s; moving or collecting starts the wait again', () => {
    const kit = circuitKit(practiceConfig('money', 'P1')), s = kit.sim(), c = kit.w.circuit;
    kit.step();
    kit.w.enemies.length = 0;
    kit.w.pickups.length = 0;
    setPhase(s, 'exit');
    const idleGo = (n: number) => eventsOfKind(kit.step(n), 'voice').filter(v => v.clip === 'idleGo').length;
    expect(idleGo(7 * 60)).toBe(0);
    expect(idleGo(2 * 60)).toBe(1);
    expect(c.idleNext).toBeGreaterThan(19);
    expect(idleGo(12 * 60)).toBe(1);
    kit.step(1, [{...NEUTRAL_INPUT, mx: 127}]);
    expect(c.exitIdle).toBe(0);
    expect(c.idleNext).toBe(8);
    kit.w.team.prizes++;
    kit.step();
    expect(c.exitIdle).toBe(0);
  });
  it('asks for the sponsor gift while one is waiting', () => {
    const kit = circuitKit(practiceConfig('money', 'P1')), s = kit.sim();
    kit.step();
    setPhase(s, 'intermission');
    expect(exitIdlePrompt(s)).toBe('Go! Take one sponsor gift. Then use an open door.');
    setPhase(s, 'exit');
    expect(exitIdlePrompt(s)).toBe('Go! Take any remaining power-ups. Then use an open door.');
  });
});

describe('finishing a room', () => {
  it('counts once and says so', () => {
    const kit = circuitKit(solo()), s = kit.sim();
    kit.step();
    finishRoom(s);
    finishRoom(s);
    expect(s.w.circuit.roomsCleared).toBe(1);
    expect(eventsOfKind(s.events, 'run').filter(e => e.what === 'roomCleared')).toHaveLength(1);
  });
  it('the room clock runs only while fighting an uncleared room', () => {
    const kit = circuitKit(solo());
    stepUntil(kit, () => kit.w.phase === 'combat', 600);
    kit.step(60);
    expect(kit.w.circuit.records.money?.time).toBeCloseTo(1, 1);
  });
});
