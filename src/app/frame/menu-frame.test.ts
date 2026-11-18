import {describe, expect, it} from 'vitest';
import {NEUTRAL_INPUT, type InputFrame} from '../../core/core-api.ts';
import {behindMenu} from './menu-frame.ts';

describe('a menu over live play', () => {
  it('stands the player still behind it, keeping their aim, and lets play through when it closes', () => {
    const running: InputFrame = {...NEUTRAL_INPUT, mx: 1, my: -1, aim: 300, fire: true, action: 1, exit: 1, room: 1};
    expect(behindMenu(running, true)).toEqual({...NEUTRAL_INPUT, aim: 300});
    expect(behindMenu(running, false)).toBe(running);
  });
});
