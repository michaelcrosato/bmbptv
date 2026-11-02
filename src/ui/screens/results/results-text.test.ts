import {describe, expect, it} from 'vitest';
import {newRunWorld, practiceConfig, routeConfig, runPlayer, type World} from '../../../sim/sim-api.ts';
import {resultText, type ResultFacts} from './results-text.ts';

const solo: ResultFacts = {newBest: false, storageOk: true, role: 'solo'};
function route(patch: Partial<World['team']>): World {
  const w = newRunWorld(routeConfig([runPlayer('P1', ['deepPockets'])]), 3);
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

  it("says the show is over once the last credit is spent", () => {
    expect(resultText(route({win: false, continues: 0}), solo)).toMatchObject({rankLabel: "THAT'S THE SHOW",
      rank: 'NO FREE CREDITS LEFT', againLabel: 'NEW CONTESTANT'});
    expect(resultText(route({win: false, continues: 2}), solo).rankLabel).toBe('THE SHOW IS NOT OVER');
  });

  it('says where a new best was saved', () => {
    expect(resultText(route({win: true}), {...solo, newBest: true}).note)
      .toBe('NEW BEST WINNINGS · Saved on this device.');
    expect(resultText(route({win: true}), {...solo, newBest: true, storageOk: false}).note)
      .toBe('NEW BEST WINNINGS · Saved for this session only.');
  });

  it('says plainly that practice saves nothing, and offers the full show', () => {
    const w = newRunWorld(practiceConfig('robotron', 'P1'), 1);
    expect(resultText(w, solo)).toMatchObject({rank: 'NO RECORD SAVED', againLabel: 'PRACTICE AGAIN',
      fullShow: true, continueLabel: ''});
  });

  it("names Dev Mode's finished map tour, and a single test", () => {
    const test = (tour: boolean, win: boolean) => {
      const w = newRunWorld({...practiceConfig('money', 'P1'), kind: 'dev', tour}, 1);
      w.team.win = win;
      return resultText(w, solo);
    };
    expect(test(true, true)).toMatchObject({eyebrow: 'MAP TOUR COMPLETE', againLabel: 'RESTART TOUR',
      note: 'No test winnings or player records were saved. Restart to tour every map again.'});
    expect(test(true, false).eyebrow).toBe('MAP TOUR ENDED');
    expect(test(false, true)).toMatchObject({eyebrow: 'DEVELOPER TEST COMPLETE', againLabel: 'RESTART TEST'});
  });

  it('leaves the next show to the host in co-op', () => {
    const guest = resultText(route({win: false, continues: 2}), {...solo, role: 'guest'});
    expect(guest).toMatchObject({continueLabel: '', againLabel: '', heading: 'TEAM DOWN.',
      note: 'The host can continue or return the team to the lobby.'});
    const won = resultText(route({win: true}), {...solo, role: 'guest'});
    expect(won.note).toBe('The host can return the team to the lobby.');   // no continue after a win
    expect(resultText(route({win: true}), {...solo, role: 'host'}).againLabel).toBe('RETURN TEAM TO LOBBY');
  });
});
