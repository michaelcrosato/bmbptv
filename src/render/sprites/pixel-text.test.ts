import {describe, expect, it} from 'vitest';
import {deviceFont, paintText, textRuns, textWidth, type Ctx} from './pixel-kit.ts';

// Records what a draw asked of the canvas.
function fakeCtx() {
  const texts: {text: string; x: number; font: string; dir: string}[] = [];
  let rects = 0;
  const g = {fillStyle: '', font: '', textBaseline: '', direction: 'ltr', textAlign: 'left',
    save() {}, restore() {},
    fillRect() { rects++; },
    fillText(text: string, x: number) { texts.push({text, x, font: g.font, dir: g.direction}); },
    measureText: (text: string) => ({width: text.length * 10})};
  return {g: g as unknown as Ctx, texts, rects: () => rects};
}

describe('text in any language', () => {
  it('keeps text the pixel font has in pixel runs, and hands every other character to the device font', () => {
    expect(textRuns('BIG MONEY $500!')).toEqual([{text: 'BIG MONEY $500!', pixel: true}]);
    expect(textRuns('PRÊMIO ¡SÍ! → Ç')).toEqual([{text: 'PRÊMIO ¡SÍ! → Ç', pixel: true}]);  // accents are marks
    expect(textRuns('PRỄMIO')).toEqual([{text: 'PR', pixel: true}, {text: 'Ễ', pixel: false},   // two marks above
      {text: 'MIO', pixel: true}]);
    expect(textRuns('大奖 $5')).toEqual([{text: '大奖', pixel: false}, {text: ' $5', pixel: true}]);
    expect(textRuns('جائزة 500')).toEqual([{text: 'جائزة 500', pixel: false}]);   // right to left: whole
  });

  it('measures pixel text as before, and sizes device runs to the pixel font', () => {
    expect(textWidth('ABC', 2)).toBe((3 * 6 - 1) * 2);
    expect(textWidth('', 2)).toBe(0);
    expect(deviceFont('É', 2)).toBe('20px system-ui, sans-serif');
    expect(deviceFont('奖', 1)).toBe('12px system-ui, sans-serif');           // Chinese never below 12 px
  });

  it('draws every character: pixels for the font\'s, device text for the rest, right to left from the right', () => {
    const latin = fakeCtx();
    paintText(latin.g, 'PRỄMIO', 0, 0, 1, '#fff', false);
    expect(latin.texts.map(t => t.text)).toEqual(['Ễ']);
    expect(latin.texts[0]?.x).toBe(12);                                       // after P and R
    expect(latin.rects()).toBeGreaterThan(20);
    const e = fakeCtx(), accented = fakeCtx();
    paintText(e.g, 'E', 0, 0, 1, '#fff', false);
    paintText(accented.g, 'É', 0, 0, 1, '#fff', false);
    expect(accented.texts).toEqual([]);
    expect(accented.rects()).toBe(e.rects() + 2);                            // the E and its two-pixel acute
    const arabic = fakeCtx();
    paintText(arabic.g, 'جائزة', 10, 0, 1, '#fff', true);
    expect(arabic.texts.map(t => [t.text, t.dir])).toEqual([['جائزة', 'rtl'], ['جائزة', 'rtl']]);  // shadow, then text
  });
});
