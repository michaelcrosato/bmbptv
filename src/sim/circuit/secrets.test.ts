import {describe, expect, it} from 'vitest';
import {lineText} from '../../lang/lang-api.ts';
import type {LineRef} from '../../core/core-api.ts';
import {routeConfig, runPlayer} from '../run/run-config.ts';
import type {Sim} from '../sim-types.ts';
import {enterRoom, finishRoom, roomRecord} from './circuit.ts';
import {circuitKit, eventsOfKind, stubRoom, stubSecret} from './circuit-test-kit.ts';
import {secretStatus} from './secrets.ts';

// A status as the map shows it: its parts in English, joined.
const words = (parts: readonly LineRef[]): string => parts.map(lineText).join(' / ');

function inRoom(id: string, rooms = [] as ReturnType<typeof stubRoom>[]): Sim {
  const kit = circuitKit(routeConfig([runPlayer('P1')]), rooms), s = kit.sim();
  kit.step();
  enterRoom(s, id, 2);
  return s;
}

// A Money Pit run that meets its rule: 160 kills, an 80 chain, 50 s, no hits.
function moneyRun(s: Sim): void {
  const r = roomRecord(s, 'money');
  r.kills = 160; r.chain = 80; r.time = 50;
}

describe('secret rooms', () => {
  it('open when the room is cleared inside the rule', () => {
    const s = inRoom('money');
    moneyRun(s);
    finishRoom(s);
    const r = roomRecord(s, 'money');
    expect(r.secretChecked).toBe(true);
    expect(r.secretUnlocked).toBe(true);
    expect(eventsOfKind(s.events, 'caption').map(e => e.text)).toContainEqual(
      {id: 'circuit.secret.found', values: {room: {id: 'room.fanclub.name'}}});
    expect(eventsOfKind(s.events, 'run').some(e => e.what === 'secretFound')).toBe(true);
  });
  it('stay shut after a hit, a lost life, a wipe, a continue or a slow clear', () => {
    const breaks: ((s: Sim) => void)[] = [
      s => { roomRecord(s).damageHits = 1; }, s => { roomRecord(s).deaths = 1; }, s => { roomRecord(s).wipes = 1; },
      s => { roomRecord(s).continues = 1; }, s => { roomRecord(s).time = 60.1; }, s => { roomRecord(s).kills = 159; },
    ];
    for (const spoil of breaks) {
      const s = inRoom('money');
      moneyRun(s);
      spoil(s);
      finishRoom(s);
      expect(roomRecord(s, 'money').secretUnlocked).toBe(false);
    }
  });
  it('are judged once: meeting the rule after the clear is too late', () => {
    const s = inRoom('money');
    finishRoom(s);
    moneyRun(s);
    finishRoom(s);
    expect(roomRecord(s, 'money').secretUnlocked).toBe(false);
  });
  it("The Vault's rule needs every prize with 3 seconds left", () => {
    const s = inRoom('vault'), r = roomRecord(s, 'vault');
    r.prizes = 230; r.extra.timeLeft = 2.9;
    finishRoom(s);
    expect(r.secretUnlocked).toBe(false);
    const t = inRoom('vault'), v = roomRecord(t, 'vault');
    v.prizes = 230; v.extra.timeLeft = 3;
    finishRoom(t);
    expect(v.secretUnlocked).toBe(true);
  });
  it("plug-in rooms judge their own challenge through the secretMet hook", () => {
    const rule = {maxHits: 3, seconds: 0, clue: 'Win well.'};
    let met = false;
    const room = stubRoom({id: 'tilt', secret: 'coinreturn', rule}, {secretMet: () => met},
      stubSecret('coinreturn', 'tilt', 'secretBonus'));
    const s = inRoom('tilt', [room]);
    roomRecord(s).damageHits = 3;
    finishRoom(s);
    expect(roomRecord(s, 'tilt').secretUnlocked).toBe(false);
    const t = inRoom('tilt', [room]);
    met = true;
    finishRoom(t);
    expect(roomRecord(t, 'tilt').secretUnlocked).toBe(true);
  });
  it('a plug-in room that also sets shared thresholds needs both', () => {
    const rule = {maxHits: 0, seconds: 0, kills: 10, clue: 'Ten down, and win well.'};
    const room = stubRoom({id: 'tilt', secret: 'coinreturn', rule}, {secretMet: () => true},
      stubSecret('coinreturn', 'tilt', 'secretBonus'));
    const s = inRoom('tilt', [room]);
    finishRoom(s);
    expect(roomRecord(s, 'tilt').secretUnlocked).toBe(false);
    const t = inRoom('tilt', [room]);
    roomRecord(t).kills = 10;
    finishRoom(t);
    expect(roomRecord(t, 'tilt').secretUnlocked).toBe(true);
  });
});

describe('the clue status line', () => {
  it('shows live progress, hits and time', () => {
    const s = inRoom('money'), r = roomRecord(s, 'money');
    r.kills = 12; r.chain = 3; r.time = 30.2;
    expect(words(secretStatus(s, 'money'))).toBe('12/160 KILLS / 3/80 CHAIN / 0/0 HITS / 31/60s');
  });
  it('shows money with a space either side of the slash', () => {
    const s = inRoom('last'), r = roomRecord(s, 'last');
    r.score = 12345;
    expect(words(secretStatus(s, 'last'))).toBe('$12,345 / $150,000 / 0/24 VEHICLES / 0/120 CHAIN / 0/0 HITS / 0/105s');
  });
  it('says when the secret is missed, open or visited', () => {
    const s = inRoom('money'), r = roomRecord(s, 'money');
    r.damageHits = 1;
    expect(words(secretStatus(s, 'money'))).toBe('MISSED THIS RUN');
    r.secretUnlocked = true;
    expect(words(secretStatus(s, 'money'))).toBe('OPEN AFTER CLEAR');
    r.cleared = true;
    expect(words(secretStatus(s, 'money'))).toBe('SECRET DOOR OPEN');
    r.secretVisited = true;
    expect(words(secretStatus(s, 'money'))).toBe('VISITED');
  });
  it('names the time-left goal for The Vault', () => {
    const s = inRoom('vault');
    expect(words(secretStatus(s, 'vault'))).toBe('0/230 PRIZES / FINISH WITH 3s LEFT / 0/0 HITS');
  });
  it('reading the status never adds a record', () => {
    const s = inRoom('money');
    secretStatus(s, 'rotor');
    expect(s.w.circuit.records.rotor).toBeUndefined();
  });
});
