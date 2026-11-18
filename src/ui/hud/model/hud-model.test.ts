import {describe, expect, it} from 'vitest';
import {DATA_ROOMS, type RoomEntry} from '../../../content/content-api.ts';
import {makeRoomRegistry, makeSim, newRunWorld, practiceConfig, roomRecord, routeConfig, runPlayer, SIM_TUNING,
  type AnyRoomSim, type RoomHud, type Sim} from '../../../sim/sim-api.ts';
import {buildTuningTable} from '../../../tuning/tuning-api.ts';
import {hudModel, promptText, secretLine, tenths} from './hud-model.ts';

const HUD: RoomHud = {objective: 'WAVE 2/5 / SAVED 3', action: 'EMP 2', bossHint: 'SHOOT THE CORE',
  boss: {name: 'THE ENGINE', hp: 25, max: 100, phase: 2, phases: 3, color: '#ff0000'}, markers: [],
  fields: [['EMP', '2/2']], prompt: 'T / Y: EMP'};

function fakeRoom(id: string): AnyRoomSim {
  const entry: RoomEntry = {...(DATA_ROOMS[0] as RoomEntry), id, typed: 'FAKE', kind: 'themed', secret: null,
    rule: null};
  return {id, entry, secretRoom: null, flags: {perksOff: true, ownsCombat: true, fullScreen: false, solo: true},
    enemyTypes: {}, enemyNames: {}, tuning: [], guide: null, ruleCard: null, practice: [], devActions: [],
    keys: [{code: 'KeyR', bit: 0, label: 'RELOAD'}], initRoom: () => null, hud: () => HUD};
}

function sim(room = false): Sim {
  const rooms = makeRoomRegistry(room ? [fakeRoom('fake')] : []);
  const config = room ? practiceConfig('fake', 'P1') : routeConfig([runPlayer('P1', ['heretic'])]);
  return makeSim(newRunWorld(config, 7), buildTuningTable(SIM_TUNING), rooms);
}

describe('hudModel', () => {
  it('shows score with the multiplier, and HP out of the contestant\'s Health', () => {
    const s = sim(), p = s.w.players[0]!;
    s.w.team.score = 1234567; s.w.team.mult = 3; p.hp = 1;
    const m = hudModel(s, p);
    expect(m.score).toBe('$1,234,567 ×3');
    expect([m.hp, m.hpLabel]).toEqual(['1/3', '1 of 3 HP']);
  });

  it('shows the longer protection timer, never 0.0 while time is left', () => {
    const s = sim(), p = s.w.players[0]!;
    p.invulnerabilityT = 0.01;
    expect(hudModel(s, p).protection).toBe('INVULNERABLE / 0.1s');
    expect(tenths(4.25)).toBe('4.3');
    p.invulnerabilityT = 0;
    expect(hudModel(s, p).protectionKind).toBe('');
  });

  it('puts the route position and room in front of the objective, even with no objective', () => {
    const s = sim(), p = s.w.players[0]!;
    s.w.phase = 'intro';
    expect(hudModel(s, p).objective).toBe('1/9 MONEY PIT');
    s.w.circuit.portals = [{side: 0, to: 'motor', label: {id: 'door.next', values: {room: {id: 'room.motor.short'}}},
      kind: 'route'}];
    expect(hudModel(s, p).objective).toBe('1/9 MONEY PIT / CLEAR / NEXT: MOTOR POOL');
  });

  it('offers the local player their gifts with the seconds left', () => {
    const s = sim(), p = s.w.players[0]!;
    s.w.phase = 'intermission';
    s.w.team.giftT = 7.2;
    s.w.team.gifts = [{id: 1, owner: 0, boost: 'damage', tier: 2, x: 0, y: 0, sponsor: '', taken: false},
      {id: 2, owner: 0, boost: 'luck', tier: 5, x: 0, y: 0, sponsor: '', taken: true},
      {id: 3, owner: 1, boost: 'rate', tier: 1, x: 0, y: 0, sponsor: '', taken: false}];
    const m = hudModel(s, p);
    expect(m.gifts?.seconds).toBe(8);
    expect(m.gifts?.mine.map(g => g.index)).toEqual([0]);
    expect(m.objective).toContain('PICK YOUR BONUS / 8s');
  });

  it('shows the Space-bar perk\'s button with its cooldown', () => {
    const s = sim(), p = s.w.players[0]!;
    Object.assign(s.w, {phase: 'combat'});
    Object.assign(s.w.broadcast, {entrance: null, lock: 0});
    p.zapCD = 3.2;
    expect(hudModel(s, p).perk).toMatchObject({label: '4s', aria: 'Cast chain lightning', enabled: false});
    p.zapCD = 0;
    expect(hudModel(s, p).perk).toMatchObject({label: 'ZAP', enabled: true});
  });

  it('reads out Adrenaline, then a Sneaky player unseen, under the weapon', () => {
    const s = sim(), p = s.w.players[0]!;
    p.perks = ['heretic', 'ripAndTear'];
    p.adrenaline = 12.6;
    expect([hudModel(s, p).protection, hudModel(s, p).protectionKind]).toEqual(['ADRENALINE 12/20', 'perk']);
    p.adrenaline = 20; p.hidden = true; p.hideGuard = true;
    expect(hudModel(s, p).protection).toBe('UNSEEN / SHIELD · ADRENALINE FULL');
    p.invulnerabilityT = 2;
    expect(hudModel(s, p).protection).toBe('INVULNERABLE / 2.0s');
  });

  it('takes the objective, boss bar, hint, action and keys from the room hook', () => {
    const s = sim(true), p = s.w.players[0]!;
    s.w.phase = 'combat';
    const m = hudModel(s, p);
    expect(m.objective).toBe('FAKE / WAVE 2/5 / SAVED 3');
    expect(m.boss).toEqual({name: 'THE ENGINE', fill: 0.25, phase: 'PHASE 2/3', color: '#ff0000'});
    expect(m.bossHint).toBe('SHOOT THE CORE');
    expect(m.action).toMatchObject({label: 'EMP 2', exit: false});
    expect(m.keys.map(k => k.label)).toEqual(['RELOAD']);
    expect(m.perk).toBeNull();
  });

  it('turns the action button into EXIT in a vehicle', () => {
    const s = sim(true), p = s.w.players[0]!;
    p.vehicle = {type: 'jeep', hp: 1, maxHp: 1, vx: 0, vy: 0, heading: 0, aim: 0, walk: 0, hit: 0, flash: 0, ttl: 41.2,
      entryInvulnT: 0, entryInvulnMax: 1.5, shootT: 1};
    const m = hudModel(s, p);
    expect(m.action).toEqual({label: 'EXIT', aria: 'Leave vehicle', exit: true});
    expect(m.weapon).toBe('JEEP / 42s');
    expect(m.gun).toBe(false);
  });

  it('shows the GUN button only on foot with another own gun to switch to', () => {
    const s = sim(), p = s.w.players[0]!;
    expect(hudModel(s, p).gun).toBe(false);          // the handgun alone
    p.guns = ['blaster', 'shotgun'];
    expect(hudModel(s, p).gun).toBe(true);
    p.weapon = 'rocket';
    expect(hudModel(s, p).gun).toBe(false);          // a special in hand
  });

  it('names a room\'s own keys by their touch buttons in the prompt', () => {
    const s = sim(true), p = s.w.players[0]!;
    const m = {...hudModel(s, p), prompt: 'R: RELOAD NOW · T / Y: EMP'};
    expect(promptText(m, true)).toBe('RELOAD: RELOAD NOW · ROOM ACTION: EMP');
    expect(promptText(m, false)).toBe('R: RELOAD NOW · T / Y: EMP');
  });

  it('shows live secret progress until the secret is found or missed', () => {
    const s = sim(), p = s.w.players[0]!;
    expect(hudModel(s, p).secret).toMatch(/^SECRET · .*\/\d+ HITS/);
    const r = roomRecord(s, 'money');
    r.deaths = 1;
    expect(secretLine(s)).toBe('');
    r.deaths = 0; r.secretChecked = true;
    expect(secretLine(s)).toBe('');
    r.secretChecked = false; r.secretUnlocked = true;
    expect(secretLine(s)).toBe('');
    expect(hudModel(sim(true), p).secret).toBe('');            // a room without a secret
  });
});
