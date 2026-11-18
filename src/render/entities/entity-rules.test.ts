import {describe, expect, it} from 'vitest';
import type {Player} from '../../sim/sim-api.ts';
import {giftCardValue, pickupHidden, pickupLabel, CARD_TIER_COLORS} from './pickup-art.ts';
import {graceHidden, protectionLeft} from './player-art.ts';
import {shotColor} from './shot-art.ts';
import {MINE_BLAST, MINE_TRIGGER} from './creature-art.ts';

describe('what the player sees on entities', () => {
  it('hit grace blinks the contestant at 9 Hz, but not under timed protection or in the title demo', () => {
    const shown = [0, 1 / 18 + 0.001, 2 / 18 + 0.001, 3 / 18 + 0.001].map(t => graceHidden(1, 0, t, false));
    expect(shown).toEqual([true, false, true, false]);
    expect(graceHidden(1, 2, 0, false)).toBe(false);
    expect(graceHidden(999, 0, 0, true)).toBe(false);
    expect(graceHidden(0, 0, 0, false)).toBe(false);
  });

  it('timed protection is the longer of the star and the vehicle entry', () => {
    const p = {invulnerabilityT: 2, vehicle: {entryInvulnT: 3}} as unknown as Player;
    expect(protectionLeft(p)).toBe(3);
    expect(protectionLeft({invulnerabilityT: 1.5, vehicle: null} as unknown as Player)).toBe(1.5);
  });

  it('items blink at 4.5 Hz only in their last three seconds', () => {
    expect(pickupHidden(5, 0)).toBe(false);
    expect(pickupHidden(2.9, 0)).toBe(true);
    expect(pickupHidden(2.9, 1 / 9 + 0.001)).toBe(false);
  });

  it('labels weapon, shield and wipe tiles as the legacy game did', () => {
    expect(['rocket', 'flame', 'spread', 'minigun', 'shield', 'nuke'].map(pickupLabel))
      .toEqual(['ROCKET', 'FLAME', 'SPREAD', 'MINIGUN', 'SHIELD', 'WIPE']);
  });

  it('writes gift values the way the cards show them', () => {
    expect(giftCardValue('ammo', 1.5)).toBe('+1.5s');
    expect(giftCardValue('luck', 25)).toBe('+25');
    expect(giftCardValue('damage', 0.15)).toBe('+15%');
    expect(giftCardValue('prize', 1.2)).toBe('+120%');
    expect(CARD_TIER_COLORS).toEqual(['#ffffff', '#66e58a', '#69a9ff', '#ffad55', '#ff6666']);
  });

  it('colours the House pulse and spiral shots apart from ordinary shots', () => {
    expect([shotColor('core'), shotColor('spiral'), shotColor('big')]).toEqual(['#ffbd70', '#f29acc', '#ff678d']);
  });

  it('warns with the true mine blast radius', () => {
    expect(MINE_BLAST).toBe(62);
    expect(MINE_TRIGGER).toBe(85);
  });
});
