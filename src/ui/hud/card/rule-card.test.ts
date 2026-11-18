import {describe, expect, it} from 'vitest';
import {lineText, setControlLabel, t} from '../../../lang/lang-api.ts';
import {cardSpeech} from './rule-card.ts';

// A room's lines as a player on `device` reads them: their {key:…} tags name that device's keys or buttons.
function onDevice<T>(device: string, read: () => T): T {
  setControlLabel(action => t(`control.${action}.${device}`));
  try { return read(); } finally { setControlLabel(action => t(`control.${action}.keyboard`)); }
}
const said = (id: string, device: string): string => onDevice(device, () => lineText({id}));

describe('the keys a rule card names', () => {
  it('names the keys on keyboard and pad', () => {
    expect(said('room.powder.card.step_1', 'keyboard')).toBe('Plant a bomb with T. Shoot the fuse.');
    expect(said('room.powder.card.step_1', 'pad')).toBe('Plant a bomb with Y (△). Shoot the fuse.');
    expect(said('room.powder.card.step_1', 'pad_playstation')).toBe('Plant a bomb with △. Shoot the fuse.');
    expect(said('room.ringfall.card.step_2', 'keyboard')).toBe('Grenade: T. Swap: X. Reload: R.');
  });

  it('names the room button on touch, never T or Y', () => {
    expect(said('room.powder.card.step_1', 'touch')).toBe('Plant a bomb with the room button. Shoot the fuse.');
    expect(said('room.powder.card.tip', 'touch')).toBe('Bomb (the room button): place a bomb. Shoot fuses.');
    expect(said('room.powder.card.tip', 'touch')).not.toMatch(/\bT\b|\bY\b/);
  });

  it('says "again" the same way, and names a room\'s own keys by their touch buttons', () => {
    expect(said('room.tilt.card.step_2', 'keyboard')).toBe('Aim, then press T again to launch.');
    expect(said('room.tilt.card.step_2', 'touch')).toBe('Aim, then press the room button again to launch.');
    expect(said('room.ringfall.card.step_2', 'touch'))
      .toBe('Grenade: the room button. Swap: the SWAP WEAPON button. Reload: the RELOAD button.');
  });
});

describe('cardSpeech', () => {
  const card = {title: {id: 'room.powder.card.title'}, tip: null, lines: [{id: 'room.powder.card.step_1'},
    {id: 'room.powder.card.step_2'}, {id: 'room.powder.card.step_3'}]};

  it('reads the card to screen readers as whole sentences, in the player\'s language', () => {
    expect(cardSpeech(card, 'POWDER KEG',
      false)).toBe('POWDER KEG. PLANT A BOMB. Plant a bomb with T. Shoot the fuse. ' +
      'Chain blasts open 3 magazines. Bomb the Foreman. Leave an escape route. Combat is paused. Press Enter, Space ' +
      'or T to start.');
  });

  it('reads the tip too, and tells touch players to tap', () => {
    const tilt = {title: {id: 'room.tilt.card.title'}, lines: [{id: 'room.tilt.card.step_1'}],
      tip: {id: 'room.tilt.card.tip'}};
    expect(onDevice('touch', () => cardSpeech(tilt, 'TILT', true))).toBe('TILT. CATCH. AIM. LAUNCH. Catch a nearby ' +
      'steel ball with the room button. Four quick launches tilt the machine. Combat is paused. Tap LET\'S GO to ' +
      'start.');
  });
});
