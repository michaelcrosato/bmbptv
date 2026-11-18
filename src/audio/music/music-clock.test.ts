import {describe, expect, it} from 'vitest';
import {changeTime, dueSteps, nextLine, scoreStep, songDistance, songSeconds, stepAfter, stepSeconds,
  stepTime} from './music-clock.ts';

describe('tempo', () => {
  it('turns beats per minute into seconds per 16th step', () => {
    expect(stepSeconds(120)).toBeCloseTo(0.125, 12);
    expect(stepSeconds(128) * 16).toBeCloseTo(1.875, 12);   // a bar of 4/4 at 128
    expect(stepSeconds(60) * 4).toBeCloseTo(1, 12);
  });

  it('swing delays only the off-16ths', () => {
    expect(stepTime(10, 0, 0.125, 0.2)).toBe(10);
    expect(stepTime(10, 1, 0.125, 0.2)).toBeCloseTo(10 + 1.2 * 0.125, 12);
    expect(stepTime(10, 2, 0.125, 0.2)).toBeCloseTo(10.25, 12);
  });
});

describe('loop points', () => {
  it('plays the intro once, then wraps around the loop seamlessly', () => {
    const intro = 32, loop = 256;
    expect(scoreStep(0, intro, loop)).toBe(0);
    expect(scoreStep(31, intro, loop)).toBe(31);
    expect(scoreStep(32, intro, loop)).toBe(32);
    expect(scoreStep(32 + 255, intro, loop)).toBe(287);     // the loop's last step...
    expect(scoreStep(32 + 256, intro, loop)).toBe(32);      // ...is followed by its first, never the intro
    expect(scoreStep(32 + 256 * 7 + 5, intro, loop)).toBe(37);
  });

  it('a song with no loop (a sting) ends', () => {
    expect(scoreStep(15, 16, 0)).toBe(15);
    expect(scoreStep(16, 16, 0)).toBe(-1);
    expect(scoreStep(-1, 16, 0)).toBe(-1);
  });

  it('knows where a song is, around its loop', () => {
    expect(songSeconds(3, 4, 60)).toBe(3);
    expect(songSeconds(64, 4, 60)).toBe(4);
    expect(songSeconds(65.5, 4, 60)).toBeCloseTo(5.5, 12);
    expect(songSeconds(-1, 4, 60)).toBe(0);
    expect(songSeconds(9, 2, 0)).toBe(2);                    // a sting stays at its end
  });

  it('a co-op guest measures its distance from the host around the loop', () => {
    expect(songDistance(347, 1, 0, 348)).toBeCloseTo(2, 9);
    expect(songDistance(10, 14, 0, 348)).toBe(4);
    expect(songDistance(0, 348, 0, 348)).toBe(0);
    expect(songDistance(63, 5, 4, 60)).toBeCloseTo(2, 9);    // the loop's end and its start, past the intro
    expect(songDistance(1, 63, 4, 60)).toBe(62);             // one is still in the intro: measured straight
  });
});

describe('look-ahead window', () => {
  const step = stepSeconds(120); // 0.125 s

  it('schedules the steps that start before the horizon, each once', () => {
    let next = 0;
    const seen: number[] = [];
    for (let now = 0; now < 1; now += 0.025) {
      const w = dueSteps(next, 0, step, 0, now, now + 0.12, 0.1);
      for (let k = w.from; k < w.to; k++) seen.push(k);
      next = w.to;
    }
    expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);       // up to 1.12 s ahead, no step twice or missed
  });

  it('a swung off-step waits for its later time', () => {
    expect(dueSteps(1, 0, step, 0.5, 0, 0.18, 0.1)).toEqual({from: 1, to: 1}); // step 1 sounds at 0.1875
    expect(dueSteps(1, 0, step, 0.5, 0, 0.19, 0.1)).toEqual({from: 1, to: 2});
  });

  it('after a stall it skips what is too late instead of playing a burst', () => {
    const w = dueSteps(0, 0, step, 0, 5, 5.12, 0.1);
    expect(w.from).toBe(stepAfter(4.9, step));
    expect(w.to - w.from).toBeLessThan(4);
  });

  it('a song starting later has nothing due yet', () => {
    expect(dueSteps(0, 10, step, 0, 1, 1.12, 0.1)).toEqual({from: 0, to: 0});
  });
});

describe('changes of song', () => {
  const step = stepSeconds(120), bar = step * 16, beat = step * 4;

  it('land on the next bar line when it is close', () => {
    expect(changeTime(0, bar * 3 - 0.4, step, 1)).toBeCloseTo(bar * 3, 9);
    expect(changeTime(0, bar * 3, step, 1)).toBeCloseTo(bar * 3, 9);  // on the line already
  });

  it('else on the next beat, so a room never waits long', () => {
    expect(changeTime(0, bar * 3 + 0.1, step, 1)).toBeCloseTo(bar * 3 + beat, 9);
  });

  it('grid lines from any start', () => {
    expect(nextLine(1, 1.3, 0.25)).toBeCloseTo(1.5, 12);
    expect(nextLine(5, 1, 0.25)).toBe(5);                    // before the start: the start
  });
});
