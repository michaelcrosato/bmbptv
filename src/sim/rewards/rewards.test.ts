import {describe, expect, it} from 'vitest';
import {lineText} from '../../lang/lang-api.ts';
import {enterRoom, roomRecord} from '../circuit/circuit.ts';
import {circuitKit, eventsOfKind, stubRoom, stubSecret} from '../circuit/circuit-test-kit.ts';
import {clearWave} from '../phases/phases.ts';
import {routeConfig, runPlayer, type RunPlayer} from '../run/run-config.ts';
import type {Sim} from '../sim-types.ts';
import type {PerkId} from '../world/world-types.ts';
import {giftBonusText, bonusValue, chooseGift, offerFansGift, offerSponsorGifts, rollTier, stepGifts,
  tierOdds} from './rewards.ts';

// The banner's lower third as players read it.
const sub = (s: Sim): string => { const b = s.w.broadcast.banner?.sub; return b ? lineText(b) : ''; };

function clearedRoom(perks: (PerkId | null)[] = [null], id = 'money'): Sim {
  const players: RunPlayer[] = perks.map((perk, i) => runPlayer(`P${i + 1}`, perk ? [perk] : []));
  const kit = circuitKit(routeConfig(players)), s = kit.sim();
  kit.step();
  enterRoom(s, id, 2);
  clearWave(s);
  return s;
}
function run(s: Sim, seconds: number): void {
  for (let i = 0; i < Math.round(seconds * 60); i++) stepGifts(s);
}

describe('sponsor gifts', () => {
  it('offer three different stats to each contestant, in a row', () => {
    const s = clearedRoom([null, 'deepPockets', 'samus', 'heretic']);
    expect(s.w.team.gifts).toHaveLength(12);
    for (const p of s.w.players) {
      const mine = s.w.team.gifts.filter(g => g.owner === p.pid);
      expect(new Set(mine.map(g => g.boost)).size).toBe(3);
      expect(mine.map(g => g.x)).toEqual([329, 480, 631]);
    }
  });
  it('walking into your gift takes it after a short delay, and only yours', () => {
    const s = clearedRoom([null, null]);
    const [a, b] = s.w.players, gift = s.w.team.gifts.find(g => g.owner === 0);
    if (!a || !b || !gift) throw new Error('setup');
    b.x = 900; b.y = 500;
    a.x = gift.x; a.y = gift.y;
    stepGifts(s);
    expect(a.bonusCount).toBe(0);
    run(s, 1);
    expect(a.bonusCount).toBe(1);
    expect(b.bonusCount).toBe(0);
    expect(s.w.team.gifts.filter(g => g.owner === 0)).toHaveLength(0);
    expect(s.w.team.gifts.filter(g => g.owner === 1)).toHaveLength(3);
    expect(s.w.phase).toBe('intermission');
  });
  it('after 10 seconds everyone who has not chosen takes their leftmost gift, and the doors open', () => {
    const s = clearedRoom([null, null]);
    const left = s.w.team.gifts.filter(g => g.x === 329).map(g => g.boost);
    for (const p of s.w.players) { p.x = 900; p.y = 500; }
    run(s, 9.9);
    expect(s.w.phase).toBe('intermission');
    run(s, 0.2);
    expect(s.w.phase).toBe('exit');
    expect(s.w.team.giftChosen).toBe(true);
    expect(roomRecord(s, 'money').gift).toBe(true);
    expect(s.w.circuit.doorLock).toBe(0.6);
    s.w.players.forEach((p, i) => expect(p.bonuses[left[i] ?? 'luck']).toBeGreaterThan(0));
  });
  it('the gift command takes one from the panel', () => {
    const s = clearedRoom();
    const p = s.w.players[0], second = s.w.team.gifts[1];
    if (!p || !second) throw new Error('setup');
    chooseGift(s, p, 1);
    expect(p.bonuses[second.boost]).toBeGreaterThan(0);
    expect(s.w.phase).toBe('exit');
  });
  it('a contestant who left the game takes their gift at once', () => {
    const s = clearedRoom([null, null]);
    const b = s.w.players[1];
    if (b) b.connected = false;
    stepGifts(s);
    expect(s.w.team.gifts.filter(g => g.owner === 1)).toHaveLength(0);
    expect(b?.bonusCount).toBe(1);
  });
  it("an absent teammate's gift is a notice, never the one player left's own banner", () => {
    const s = clearedRoom([null, null]), [a, b] = s.w.players;
    if (!a || !b) throw new Error('setup');
    b.connected = false;                         // one player on the show: their own pick still gets the banner
    s.events.length = 0;
    stepGifts(s);
    expect(eventsOfKind(s.events, 'banner')).toEqual([]);
    expect(eventsOfKind(s.events, 'notice').map(n => lineText(n.text))).toEqual([expect.stringMatching(/^P2 \/ TIER \d \//)]);
    s.events.length = 0;
    chooseGift(s, a, 0);
    expect(eventsOfKind(s.events, 'banner')).toHaveLength(1);
    expect(eventsOfKind(s.events, 'notice')).toEqual([]);
  });
  it('a gift adds its stat once, on top of what perks give', () => {
    const s = clearedRoom(['makeEmCount']), p = s.w.players[0], gift = s.w.team.gifts[0];
    if (!p || !gift) throw new Error('setup');
    gift.boost = 'damage'; gift.tier = 2;
    chooseGift(s, p, 0);
    expect(p.bonuses.damage).toBe(0.15);
    expect([bonusValue(s, p, 'damage'), bonusValue(s, p, 'rate')]).toEqual([5.15, -0.8]);
    expect(eventsOfKind(s.events, 'banner').map(e => e.text)).toContainEqual({id: 'gift.tier_label', values: {tier: 2,
      detail: {id: 'gift.detail', values: {bonus: {id: 'gift.bonus.percent_up', values: {value: 15}},
        stat: {id: 'boost.damage.name'}}}}});
  });
  it('from a secret room the exit is the return door', () => {
    const s = clearedRoom([null], 'fanclub'), p = s.w.players[0];
    if (p) chooseGift(s, p, 0);
    expect(s.w.phase).toBe('secretExit');
  });
  it("the fans' gift mentions the secret lounge only when its door is earned", () => {
    const house = stubRoom({id: 'house', secret: 'winners'}, {}, stubSecret('winners', 'house', 'lounge'));
    const kit = circuitKit(routeConfig([runPlayer('P1')]), [house]), s = kit.sim();
    kit.step();
    enterRoom(s, 'house', 2);
    offerFansGift(s);
    expect(s.w.phase).toBe('intermission');
    expect(sub(s)).toBe('YOUR RUN ENDS ONLY AT THE CASH-OUT DOOR');
    expect(lineText(s.w.broadcast.caption ?? {id: ''})).not.toContain('lounge');
    roomRecord(s, 'house').secretUnlocked = true;
    offerFansGift(s);
    expect(sub(s)).toBe('SECRET FOUND: WINNER LOUNGE / WEST PURPLE DOOR');
    expect(lineText(s.w.broadcast.caption ?? {id: ''})).toContain('visit the secret lounge');
    const p = s.w.players[0];
    if (p) chooseGift(s, p, 0);
    expect(sub(s)).toBe('SECRET FOUND: WINNER LOUNGE / WEST PURPLE DOOR');   // still named as it opens
  });
});

describe('tiers and stats', () => {
  it('luck improves the odds', () => {
    expect(tierOdds(0)).toEqual([65, 20, 10, 4, 1]);
    expect(tierOdds(5)).toEqual([55, 30, 10, 4, 1]);
    expect(tierOdds(11)).toEqual([40, 40, 15, 4, 1]);
    expect(tierOdds(45)).toEqual([25, 50, 20, 4, 1]);
    expect(tierOdds(100)).toEqual([5, 20, 50, 20, 5]);
    expect(rollTier(0, 0.64)).toBe(1);
    expect(rollTier(0, 0.65)).toBe(2);
    expect(rollTier(0, 0.995)).toBe(5);
    expect(rollTier(99, 0.3)).toBe(3);
  });
  it('luck tops out at 100; Dev Mode stacks add their own step', () => {
    const s = clearedRoom(), p = s.w.players[0];
    if (!p) throw new Error('setup');
    p.bonuses.luck = 95;
    s.w.team.boosts.luck = 3;
    expect(bonusValue(s, p, 'luck')).toBe(100);
    s.w.team.boosts.damage = 2;
    expect(bonusValue(s, p, 'damage')).toBeCloseTo(0.4);
  });
  it('cards read as percentages, seconds or points', () => {
    expect(lineText(giftBonusText('damage', 0.15))).toBe('+15%');
    expect(lineText(giftBonusText('ammo', 2.5))).toBe('+2.5s');
    expect(lineText(giftBonusText('luck', 10))).toBe('+10');
  });
  it('new gifts replace any left over', () => {
    const s = clearedRoom();
    offerSponsorGifts(s);
    expect(s.w.team.gifts).toHaveLength(3);
    expect(s.w.team.giftT).toBe(10);
  });
});
