import {describe, expect, it} from 'vitest';
import {newRunWorld, practiceConfig, routeConfig, type World} from '../../../sim/sim-api.ts';
import {resultText, type ResultFacts} from './results-text.ts';

const solo: ResultFacts = {newBest: false, storageOk: true, role: 'solo'};
function route(patch: Partial<World['team']>): World {
  const w = newRunWorld(routeConfig([{name: 'P1', perk: 'A'}]), 3);
  Object.assign(w.team, patch);
  return w;
}

describe('resultText', () => {
  it('rates a win by continues and deaths', () => {
    expect(resultText(route({win: true, usedContinues: 0, deathTotal: 1}), solo).rank).toBe('S · PRIME TIME');
    expect(resultText(route({win: true, usedContinues: 0, deathTotal: 5}), solo).rank).toBe('A · MAIN EVENT');
    expect(resultText(route({win: true, usedContinues: 1}), solo).rank).toBe('B · CROWD FAVORITE');
    expect(resultText(route({win: true}), solo)).toMatchObject({heading: 'YOU BROKE THE BANK.',
      againLabel: 'PLAY AGAIN', continueLabel: ''});
  });

  it('offers the free credits after a loss, with singular and plural', () => {
    const one = resultText(route({win: false, continues: 1}), solo);
    expect(one).toMatchObject({heading: 'OFF THE AIR.', rank: '1 FREE CREDIT LEFT',
      continueLabel: 'BACK ON AIR · 1 CREDIT', againLabel: 'NEW CONTESTANT'});
    expect(resultText(route({win: false, continues: 0}), solo).continueLabel).toBe('');
  });

  it('says where a new best was saved', () => {
    expect(resultText(route({win: true}), {...solo, newBest: true}).note)
      .toBe('NEW HIGH SCORE · Saved on this device.');
    expect(resultText(route({win: true}), {...solo, newBest: true, storageOk: false}).note)
      .toBe('NEW HIGH SCORE · Saved for this session only.');
  });

  it('says plainly that practice saves nothing, and offers the full show', () => {
    const w = newRunWorld(practiceConfig('robotron', 'P1'), 1);
    expect(resultText(w, solo)).toMatchObject({rank: 'NO RECORD SAVED', againLabel: 'PRACTICE AGAIN',
      fullShow: true, continueLabel: ''});
  });

  it('leaves the next show to the host in co-op', () => {
    const guest = resultText(route({win: false, continues: 2}), {...solo, role: 'guest'});
    expect(guest).toMatchObject({continueLabel: '', againLabel: '', heading: 'TEAM DOWN.'});
    expect(resultText(route({win: true}), {...solo, role: 'host'}).againLabel).toBe('RETURN TEAM TO LOBBY');
  });
});
