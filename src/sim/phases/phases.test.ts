import {describe, expect, it} from 'vitest';
import {lineText} from '../../lang/lang-api.ts';
import {enterRoom, roomRecord} from '../circuit/circuit.ts';
import {circuitKit, eventsOfKind, stepUntil, stubRoom, stubSecret} from '../circuit/circuit-test-kit.ts';
import {prizeRoomTuning} from '../circuit/room-tuning.ts';
import {GUN_DROPS} from '../weapons/weapons.data.ts';
import {routeConfig, runPlayer} from '../run/run-config.ts';
import type {Sim} from '../sim-types.ts';
import {clearWave} from './phases.ts';
import {vaultLayout} from './vault-layout.ts';

// The banner's lower third as players read it.
const sub = (s: Sim): string => { const b = s.w.broadcast.banner?.sub; return b ? lineText(b) : ''; };

const solo = () => routeConfig([runPlayer('P1')]);
function inRoom(id: string, values: Record<string, unknown> = {}) {
  const kit = circuitKit(solo(), [], values), s = kit.sim();
  kit.step();
  enterRoom(s, id, 2);
  return {kit, s};
}
const score = (s: Sim) => s.w.team.score;
// Steps with the team kept safe, so a test is about the room and not about surviving it.
function safeSteps(kit: ReturnType<typeof circuitKit>, n: number): void {
  for (let i = 0; i < n; i++) { for (const p of kit.w.players) p.invuln = 99; kit.step(); }
}

describe('clearing a combat room', () => {
  it('pays the tier times $2,500 (secret rooms use their parent tier)', () => {
    for (const [id, bonus] of [['money', 2500], ['motor', 5000], ['rotor', 7500], ['last', 10000],
      ['fanclub', 2500], ['sponsors', 10000]] as const) {
      const {s} = inRoom(id), before = score(s);
      clearWave(s);
      expect(score(s) - before).toBe(bonus);
      expect(eventsOfKind(s.events, 'banner').some(e => e.text.id === 'wave.clear.title'
        && e.text.values?.bonus === bonus)).toBe(true);
    }
  });
  it('finishes the room, drops four prizes and offers three gifts to each contestant', () => {
    const {s} = inRoom('money');
    s.w.pickups.length = 0;
    clearWave(s);
    expect(s.w.phase).toBe('intermission');
    expect(roomRecord(s, 'money').cleared).toBe(true);
    expect(s.w.pickups.map(p => p.type).sort()).toEqual(['cash', 'cash', 'gold', 'tv']);
    expect(s.w.team.gifts).toHaveLength(3);
  });
  it('happens once', () => {
    const {s} = inRoom('money'), before = score(s);
    clearWave(s);
    clearWave(s);
    expect(score(s) - before).toBe(2500);
  });
  it('names the earned secret door on the clear banner (captions may be off)', () => {
    const plain = inRoom('money').s;
    clearWave(plain);
    expect(sub(plain)).toBe('PICK ONE / WALK TO AN EXIT');
    const {s} = inRoom('money'), r = roomRecord(s, 'money');
    r.kills = 160; r.chain = 80; r.time = 50;
    clearWave(s);
    expect(r.secretUnlocked).toBe(true);
    expect(sub(s)).toBe('SECRET FOUND: FAN CLUB / WEST PURPLE DOOR');
  });
});

describe('The Vault', () => {
  it('lays out 230 prizes with the five mystery gifts on their fixed spots', () => {
    const {s} = inRoom('money');
    const spots = vaultLayout(s);
    expect(spots).toHaveLength(230);
    expect(spots.filter(p => p.type === 'cash')).toHaveLength(140);
    expect(spots.filter(p => p.type === 'gold')).toHaveLength(55);
    expect([25, 43, 103, 185, 205].map(i => spots[i]?.type)).toEqual(['gift', 'gift', 'gift', 'gift', 'gift']);
    expect(spots.filter(p => p.type === 'gift')).toHaveLength(5);
    expect(new Set(spots.map(p => `${p.x},${p.y}`)).size).toBe(230);
    expect(spots[0]).toMatchObject({x: 110, y: 112});
  });
  it('is shuffled from the run seed', () => {
    const a = circuitKit(solo(), [], {}, 1), b = circuitKit(solo(), [], {}, 2);
    const la = vaultLayout(a.sim()).map(p => p.type).join(), lb = vaultLayout(b.sim()).map(p => p.type).join();
    expect(la).not.toBe(lb);
    expect(vaultLayout(circuitKit(solo(), [], {}, 1).sim()).map(p => p.type).join()).toBe(la);
  });
  it('times the sweep: a grace, "Ten seconds!", six count beeps, then the doors open', () => {
    const {kit, s} = inRoom('vault');
    expect(s.w.phase).toBe('bonus');
    expect(s.w.pickups).toHaveLength(230);
    expect(s.w.team.bonusT).toBe(18);
    for (const p of s.w.players) { p.x = 480; p.y = 540; }
    const events = [];
    while (kit.w.phase === 'bonus' && events.length < 100000) {
      for (const p of kit.w.players) { p.x = 480; p.y = 538; }
      events.push(...kit.step());
    }
    expect(kit.w.phase).toBe('bonusEnd');
    expect(kit.w.pickups).toHaveLength(0);
    expect(eventsOfKind(events, 'sound').filter(e => e.id === 'count')).toHaveLength(6);
    expect(eventsOfKind(events, 'banner').some(e => e.text.id === 'prize_room.time_up')).toBe(true);
    expect(roomRecord(s, 'vault').extra.timeLeft).toBe(0);
    expect(roomRecord(s, 'vault').cleared).toBe(true);
  });
  it('pays a clean sweep bonus when the floor is bare', () => {
    const {kit, s} = inRoom('vault');
    s.w.pickups.length = 0;
    const before = score(s);
    kit.step();
    expect(kit.w.phase).toBe('bonusEnd');
    expect(score(s) - before).toBe(10000);
    expect(kit.w.team.bonusPerfect).toBe(true);
    expect(roomRecord(s, 'vault').extra.timeLeft).toBe(18);
  });
  it('names the Gold Room door when the sweep earns it', () => {
    const {kit, s} = inRoom('vault');
    s.w.pickups.length = 0;
    roomRecord(s, 'vault').prizes = 230;
    kit.step();
    expect(roomRecord(s, 'vault').secretUnlocked).toBe(true);
    const b = kit.w.broadcast.banner;
    expect(b && [lineText(b.text), sub(kit.sim())]).toEqual(['CLEAN SWEEP!',
      'SECRET FOUND: GOLD ROOM / WEST PURPLE DOOR']);
  });
  it('has its own timer in Dev Mode', () => {
    expect(inRoom('vault', {'room.vault.bonus': 30}).s.w.team.bonusT).toBe(30);
  });
});

describe('secret prize rooms', () => {
  it('the Gold Room is a 12-second sweep of 40 gold bars', () => {
    const {s} = inRoom('goldroom');
    expect(s.w.phase).toBe('secretBonus');
    expect(s.w.team.bonusT).toBe(12);
    expect(s.w.pickups.filter(p => p.type === 'gold')).toHaveLength(40);
    expect(eventsOfKind(s.events, 'banner').map(e => e.sub)).toContainEqual({id: 'prize_room.gold_sub',
      values: {count: 12}});
  });
});

describe('lounges', () => {
  const lounge = (supplies?: {type: string; x: number; y: number}[]) => {
    const room = stubRoom({id: 'halo', secret: 'reclaimer'}, supplies ? {secretSupplies: supplies} : {},
      stubSecret('reclaimer', 'halo', 'lounge'));
    const kit = circuitKit(solo(), [room]), s = kit.sim();
    kit.step();
    enterRoom(s, 'reclaimer', 1);
    return s;
  };
  it('are cleared at once, with 18 mystery prizes, the supplies they promise and no timer', () => {
    const s = lounge();
    expect(s.w.phase).toBe('secretExit');
    expect(roomRecord(s, 'reclaimer').cleared).toBe(true);
    expect(s.w.pickups.filter(p => p.type === 'gift')).toHaveLength(18);
    expect(s.w.pickups.filter(p => p.type !== 'gift').map(p => p.type)).toEqual(['heart', 'invulnerability',
      'shield']);
  });
  it("use the parent room's own supplies when it lists them", () => {
    const s = lounge([{type: 'shield', x: 400, y: 410}, {type: 'rocket', x: 560, y: 410}]);
    expect(s.w.pickups.filter(p => p.type !== 'gift').map(p => p.type)).toEqual(['shield', 'rocket']);
  });
});

describe('prize room timers of plug-in rooms', () => {
  it('each timed secret room can declare its own Dev Mode timer', () => {
    const secret = stubSecret('fusebox', 'powder', 'secretBonus');
    const decls = prizeRoomTuning(secret);
    expect(decls.map(d => [d.key, d.def])).toEqual([['room.fusebox.bonus', 12]]);
    expect(prizeRoomTuning(stubSecret('sanctuary', 'robotron', 'lounge'))).toEqual([]);
    const powder = stubRoom({id: 'powder', secret: 'fusebox'}, {tuning: decls}, secret);
    const kit = circuitKit(solo(), [powder], {'room.fusebox.bonus': 20}), s = kit.sim();
    kit.step();
    enterRoom(s, 'fusebox', 1);
    expect(s.w.team.bonusT).toBe(20);
    expect(eventsOfKind(s.events, 'banner').map(e => e.sub)).toContainEqual({id: 'prize_room.gold_sub',
      values: {count: 20}});
  });
});

describe('floor attacks', () => {
  it('furnace blasts land on the grates, the row changing every 5 s of room time', () => {
    const {kit, s} = inRoom('furnace');
    expect(s.w.phase).toBe('combat');
    stepUntil(kit, () => kit.w.hazards.length > 0, 400);
    expect(kit.w.hazards.map(h => [h.x, h.y])).toEqual([[240, 375], [480, 375], [720, 375]]);
    expect(kit.w.circuit.records.furnace?.time).toBeCloseTo(4, 1);
    for (const p of kit.w.players) { p.invuln = 99; p.hp = 3; }
    stepUntil(kit, () => kit.w.hazards.length === 0, 400);
    stepUntil(kit, () => kit.w.hazards.length > 0, 400);
    expect(kit.w.hazards[0]?.y).toBe(185);
  });
  it('air strikes mark the floor near the team', () => {
    const {kit, s} = inRoom('rotor');
    const p = s.w.players[0];
    stepUntil(kit, () => { for (const q of kit.w.players) q.invuln = 99; return kit.w.hazards.length > 0; }, 400);
    expect(kit.w.hazards).toHaveLength(2);
    for (const h of kit.w.hazards) {
      expect(Math.abs(h.x - (p?.x ?? 0))).toBeLessThanOrEqual(96);
      expect(h.r).toBe(35);
    }
  });
});

describe('weapon supplies', () => {
  it('the first comes 2.5 s in and is not the room gun; then every 11.5 s', () => {
    const {kit, s} = inRoom('money');
    s.w.pickups.length = 0;
    safeSteps(kit, 151);
    const first = kit.w.pickups.filter(p => (GUN_DROPS as readonly string[]).includes(p.type));
    expect(first).toHaveLength(1);
    expect(first[0]?.type).not.toBe('minigun');
    kit.w.pickups.length = 0;
    safeSteps(kit, 60 * 11.5 + 2);
    expect(kit.w.pickups.filter(p => (GUN_DROPS as readonly string[]).includes(p.type))).toHaveLength(1);
  });
});
