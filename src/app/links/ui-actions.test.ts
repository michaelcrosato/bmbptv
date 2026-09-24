import {describe, expect, it} from 'vitest';
import {NEUTRAL_INPUT} from '../../core/core-api.ts';
import type {GameApp} from '../game-app.ts';
import type {Session} from '../../sim/sim-api.ts';
import {makeUiActions, newUiPresses, replayFileName, withUiPresses} from './ui-actions.ts';

describe('UI button presses', () => {
  it('join the next input frame once, then clear', () => {
    const p = newUiPresses();
    p.action = 1; p.room = 2; p.extra = 0b100;
    const f = withUiPresses({...NEUTRAL_INPUT, action: 1, extra: 0b1}, p);
    expect(f).toMatchObject({action: 2, room: 2, exit: 0, extra: 0b101});
    expect(p).toEqual({action: 0, exit: 0, room: 0, extra: 0});
    expect(withUiPresses(NEUTRAL_INPUT, p)).toBe(NEUTRAL_INPUT);
  });

  it('caps counts like the devices do', () => {
    const p = newUiPresses();
    p.exit = 20;
    expect(withUiPresses({...NEUTRAL_INPUT, exit: 3}, p).exit).toBe(8);
  });
});

describe('menu sounds', () => {
  it('play through the audio, and not while the sound is off', () => {
    const played: string[] = [];
    const app = {settings: {muted: false}, audio: {ui: (k: string) => { played.push(k); }}};
    const actions = makeUiActions(app as unknown as GameApp);
    actions.uiSound('move');
    actions.uiSound('back');
    app.settings.muted = true;
    actions.uiSound('click');
    expect(played).toEqual(['move', 'back']);
  });
});

describe('Save replay', () => {
  const session = (startRoom: string, count: number) => ({config: {startRoom}, count}) as unknown as Session;
  it('names the file after the starting room and the steps recorded', () => {
    expect(replayFileName(session('powder', 240))).toBe('bmbp-replay-powder-240.json');
    expect(replayFileName(session('../my room!', 3))).toBe('bmbp-replay-myroom-3.json');
    expect(replayFileName(session('', 3))).toBe('bmbp-replay-room-3.json');
  });

  it('says there is nothing to save before the first step, and for a co-op guest', async () => {
    let role = 'solo';
    const app = {coop: {role: () => role}, dev: {session: () => ({count: 0})}};
    const actions = makeUiActions(app as unknown as GameApp);
    expect(await actions.saveReplay()).toBe('empty');
    role = 'guest';
    app.dev.session = () => ({count: 9});
    expect(await actions.saveReplay()).toBe('empty');
  });
});
