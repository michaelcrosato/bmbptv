import {describe, expect, it} from 'vitest';
import {killEnemy} from '../combat/enemy-death.ts';
import {damageEnemy} from '../combat/combat.ts';
import {finishRoom} from '../circuit/circuit.ts';
import {liveProfile, spawnPlanFor} from '../encounter/plan-builder.ts';
import {spawnEnemy} from '../enemies/enemies.ts';
import {fakeRoom, frame, stepN, testEnemy, testSim} from '../players/player-test-kit.ts';
import {collect, spawnPickup, stepPickups} from '../pickups/pickups.ts';
import {bonusValue, offerSponsorGifts, stepGifts} from '../rewards/rewards.ts';
import {stepTeam} from '../team/team.ts';
import type {Sim} from '../world/sim-context.ts';
import {EXTRA_LIFE_SCORE} from '../world/world-new.ts';
import {REROLL_PAD} from '../rewards/rewards.data.ts';
import type {CardId} from './challenge-cards.data.ts';

const withCards = (...cards: CardId[]) => testSim({cards});

// How many of `type` drop from `n` ordinary kills.
function drops(s: Sim, type: (t: string) => boolean, n = 3000): number {
  let count = 0;
  for (let i = 0; i < n; i++) {
    const e = testEnemy(s, 400, 300, 1);
    killEnemy(s, e, 'normal', 0, false);
    count += s.w.pickups.filter(p => type(p.type)).length;
    s.w.pickups.length = 0;
    s.w.enemies.length = 0;
  }
  return count;
}
const GUNS = ['spread', 'rapid', 'rocket', 'laser', 'minigun', 'flame'];

describe('Challenge Cards: what they add to every contestant', () => {
  it('stat bonuses and penalties, and Health, for the whole team', () => {
    const s = testSim({perks: [null, null], cards: ['rumble', 'stickMud', 'harshLanguage']});
    for (const p of s.w.players) {
      expect([p.hp, p.maxHp]).toEqual([6, 6]);
      expect(bonusValue(s, p, 'speed')).toBeCloseTo(-0.33);
      expect([bonusValue(s, p, 'damage'), bonusValue(s, p, 'rate'), bonusValue(s, p, 'prize')]).toEqual([0.5, 0.5, 3]);
    }
  });
});

describe('Challenge Cards: what spawns', () => {
  it('rule out weapon power-ups, Bingos or Invincible power-ups everywhere', () => {
    expect(spawnPickup(withCards('harshLanguage'), 'rocket', 300, 300)).toBeNull();
    expect(spawnPickup(withCards('tooYoung'), 'nuke', 300, 300)).toBeNull();
    expect(spawnPickup(withCards('notInvincible'), 'invulnerability', 300, 300)).toBeNull();
    expect(spawnPickup(withCards('harshLanguage'), 'cash', 300, 300)?.type).toBe('cash');
    expect(drops(withCards('harshLanguage'), t => GUNS.includes(t))).toBe(0);
  });

  it('double weapon, Bingo and Invincible drops', () => {
    const isGun = (t: string) => GUNS.includes(t);
    expect(drops(withCards('toysRUs'), isGun)).toBeGreaterThan(drops(testSim(), isGun) * 1.6);
    expect(drops(withCards('bingoName'), t => t === 'nuke')).toBeGreaterThan(drops(testSim(), t => t === 'nuke') * 1.6);
    const stars = (t: string) => t === 'invulnerability';
    expect(drops(withCards('invincible'), stars, 6000)).toBeGreaterThan(drops(testSim(), stars, 6000) * 1.4);
  });

  it('an Invincible power-up lasts 25% longer with I\'m Invincible!', () => {
    const s = withCards('invincible'), p = s.w.players[0]!, item = spawnPickup(s, 'invulnerability', p.x, p.y);
    if (item) collect(s, p, item);
    expect(p.invulnerabilityT).toBe(7.5);
  });

  it('Bingos are easier to reach with Bingo Was His Name-O', () => {
    const reach = (s: Sim) => {
      const p = s.w.players[0]!, item = spawnPickup(s, 'nuke', p.x + 64, p.y);
      for (let i = 0; i < 30; i++) stepPickups(s);
      return item?.collected ?? false;
    };
    expect(reach(testSim())).toBe(false);
    expect(reach(withCards('bingoName'))).toBe(true);
  });
});

describe('Challenge Cards: enemies', () => {
  it('Roided-Up Baddies doubles enemy health; Faster Enemies adds a third to their speed', () => {
    const plain = spawnEnemy(testSim(), 'grunt')!, tough = spawnEnemy(withCards('roided', 'fasterEnemies'), 'grunt')!;
    expect(tough.maxHp).toBeCloseTo(plain.maxHp * 2);
    expect(tough.speed / plain.speed).toBeCloseTo(1.33, 1);
  });

  it('We Pissed Them Off doubles how many enemies a room keeps coming at once', () => {
    const plain = testSim(), crowd = withCards('pissedOff');
    const a = liveProfile(plain, 'money', spawnPlanFor(plain, 'money'));
    const b = liveProfile(crowd, 'money', spawnPlanFor(crowd, 'money'));
    expect([b.low, b.high, b.burst]).toEqual([a.low * 2, a.high * 2, a.burst * 2]);
  });

  it('You Dropped Something: every hit shakes loose a little cash', () => {
    const s = withCards('droppedSomething'), e = testEnemy(s, 600, 280, 100);
    damageEnemy(s, e, 1, {owner: 0});
    damageEnemy(s, e, 1, {owner: 0, tick: true});   // a burn tick is not a hit
    expect(s.w.team.score).toBe(20);
    expect(s.w.players[0]!.base.damage).toBeCloseTo(-0.6);
  });
});

describe('Challenge Cards: health', () => {
  it('Healing Factor heals 1 HP when a room is completed, never past Health', () => {
    const s = testSim({perks: [null, null], cards: ['healingFactor']}), [a, b] = s.w.players;
    if (!a || !b) throw new Error('players');
    a.hp = 1;
    finishRoom(s);
    expect([a.hp, b.hp]).toEqual([2, 3]);
  });

  it('Tough Crowd: extra HP takes twice the score', () => {
    expect(withCards('toughCrowd').w.team.extraAt).toBe(EXTRA_LIFE_SCORE * 2);
    expect(testSim().w.team.extraAt).toBe(EXTRA_LIFE_SCORE);
  });

  it('Coherency: bonuses for each teammate in range, penalties with nobody near', () => {
    const s = testSim({perks: [null, null, null], cards: ['coherency']}), [a, b, c] = s.w.players;
    if (!a || !b || !c) throw new Error('players');
    Object.assign(a, {x: 300, y: 300}); Object.assign(b, {x: 400, y: 300}); Object.assign(c, {x: 450, y: 300});
    stepTeam(s);
    expect([a.coherence, b.coherence, c.coherence]).toEqual([2, 2, 2]);
    expect([bonusValue(s, a, 'damage'), bonusValue(s, a, 'rate'), bonusValue(s, a, 'ammo')]).toEqual([0.5, 0.5, 5]);
    c.x = 900;
    stepTeam(s);
    expect([a.coherence, c.coherence]).toEqual([1, 0]);
    expect([bonusValue(s, c, 'damage'), bonusValue(s, c, 'ammo')]).toEqual([-0.25, -2.5]);
    const off = testSim();
    expect(off.w.players[0]!.coherence).toBe(-1);
    expect(bonusValue(off, off.w.players[0]!, 'damage')).toBe(0);
  });
});

describe('RRRR: the room reward re-roll pad', () => {
  it('walking onto the pad re-rolls your gifts, once per step on, as often as your RRRR allows', () => {
    const s = testSim({phase: 'intermission'}), p = s.w.players[0]!;
    p.rerolls = 1;
    offerSponsorGifts(s);
    const before = s.w.team.gifts.map(g => g.id);
    s.w.team.giftT = 1;
    Object.assign(p, {x: REROLL_PAD.x, y: REROLL_PAD.y});
    stepGifts(s);
    expect(s.w.team.gifts.map(g => g.id).some(id => before.includes(id))).toBe(false);
    expect(s.w.team.gifts).toHaveLength(3);
    expect(p.rerolls).toBe(0);
    expect(s.w.team.giftT).toBeGreaterThanOrEqual(4.9);
    const again = s.w.team.gifts.map(g => g.id);
    p.x = 300; stepGifts(s); Object.assign(p, {x: REROLL_PAD.x, y: REROLL_PAD.y}); stepGifts(s);
    expect(s.w.team.gifts.map(g => g.id)).toEqual(again);   // no re-rolls left
  });
});

describe('a Pull Range penalty', () => {
  it('pulls nothing: items near the contestant drift slowly away until they run them down', () => {
    const s = testSim(), p = s.w.players[0]!;
    p.base.magnet = -0.25;
    const item = spawnPickup(s, 'cash', p.x + 40, p.y)!;
    stepPickups(s);
    expect(item.x - p.x).toBeCloseTo(40 + 40 / 60, 5);   // 40 units a second at a -25% penalty
    for (let i = 0; i < 60; i++) stepPickups(s);
    expect(item.x - p.x).toBeCloseTo(55, 0);             // it stops once out of the magnet's reach
    expect(item.collected).toBe(false);
    for (let i = 0; i < 60 && !item.collected; i++) { stepN(s, 1, [frame({mx: 1})]); stepPickups(s); } // run it down
    expect(item.collected).toBe(true);
  });

  it('while a positive bonus pulls from farther', () => {
    const s = testSim(), p = s.w.players[0]!;
    p.base.magnet = 1;
    const item = spawnPickup(s, 'cash', p.x + 100, p.y)!;
    for (let i = 0; i < 30; i++) stepPickups(s);
    expect(item.collected).toBe(true);
    expect(fakeRoom('x', {})).toBeTruthy();
  });
});
