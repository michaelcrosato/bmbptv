import {describe, expect, it} from 'vitest';
import {cardText} from './rule-card.ts';

describe('cardText', () => {
  it('names the keys on keyboard and pad', () => {
    expect(cardText('T: plant. Shoot the fuse.', false)).toBe('T / Y: plant. Shoot the fuse.');
    expect(cardText('T / Y: GRENADE · CAPTURE THE 3 RELAYS', false)).toBe('T / Y: GRENADE · CAPTURE THE 3 RELAYS');
  });

  it('names the room button on touch, never T or Y', () => {
    expect(cardText('T: plant.', true)).toBe('ROOM ACTION: plant.');
    expect(cardText('T / Y: GRENADE · CAPTURE THE 3 RELAYS', true)).toBe('ROOM ACTION: GRENADE · CAPTURE THE 3 RELAYS');
    expect(cardText('T / Y / BOMB: PLACE A BOMB. SHOOT FUSES.', true)).toBe('BOMB: PLACE A BOMB. SHOOT FUSES.');
    expect(cardText('AIM → T / Y: LAUNCH', true)).toBe('AIM → ROOM ACTION: LAUNCH');
    expect(cardText('SECRET: EXIT: no change', true)).toBe('SECRET: EXIT: no change');
  });

  it('says "T again" the same way, and names a room\'s own keys by their touch buttons', () => {
    expect(cardText('Aim, then T again to launch.', false)).toBe('Aim, then T / Y again to launch.');
    expect(cardText('Aim, then T again to launch.', true)).toBe('Aim, then ROOM ACTION again to launch.');
    const keys = [{code: 'KeyX', label: 'SWAP WEAPON'}, {code: 'KeyR', label: 'RELOAD'}];
    expect(cardText('T: grenade. X: swap. R: reload.', true, keys))
      .toBe('ROOM ACTION: grenade. SWAP WEAPON: swap. RELOAD: reload.');
    expect(cardText('T: grenade. X: swap. R: reload.', false, keys)).toBe('T / Y: grenade. X: swap. R: reload.');
  });
});
