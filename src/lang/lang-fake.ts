// The three test languages, made from the game's own lines before their blanks are filled (AI Hub Languages v1,
// *Testing*): en-XA accented, bracketed and about 40% longer (or exactly `max` wide), zh-XC in Chinese characters
// without spaces, ar-XB in Arabic letters right to left. Each catches its own problem.

const HAN = '的一是不了人我在有他这中大来上国个到说们为子和你地出道也时年得就那要下以生会自着去之过家学对';
const ARABIC = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي';
const ACCENT: Record<string, string> = {a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú', n: 'ñ', c: 'ç', A: 'Á', E: 'É',
  I: 'Í', O: 'Ó', U: 'Ú', N: 'Ñ'};
const WIDE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}　-〿＀-￯]/u;

function graphemes(text: string): string[] {
  if (typeof Intl.Segmenter !== 'function') return Array.from(text);
  return [...new Intl.Segmenter('en', {granularity: 'grapheme'}).segment(text)].map(s => s.segment);
}

// A line's width for `max`: whole letters, a Chinese, Japanese or Korean character counting two; tags count nothing.
export function lineWidth(line: string): number {
  return graphemes(line.replace(/\{[^{}]*\}/g, '')).reduce((n, g) => n + (WIDE.test(g) ? 2 : 1), 0);
}

function fakePart(part: string, lang: string): string {
  if (lang === 'zh-XC') {
    return part.replace(/[\p{L}\p{M}]+/gu, w => Array.from({length: Math.ceil([...w].length / 2)},
      (_, k) => HAN[((w.codePointAt(k) ?? 0) * 7 + k) % HAN.length]).join(''))
      .replace(/[,.!?:;]/g, p => '，。！？：；'[',.!?:;'.indexOf(p)] ?? p).replace(/[ \t]+/g, '');
  }
  if (lang === 'ar-XB') return part.replace(/\p{L}\p{M}*/gu, c => ARABIC[(c.codePointAt(0) ?? 0) % ARABIC.length] ?? c);
  return part.replace(/[aeiounc]/gi, c => ACCENT[c] ?? c);
}

export function fakeLine(line: string, lang: string, max: number | undefined): string {
  const out = line.split(/(\{[^{}]*\})/).map((part, i) => (i % 2 ? part : fakePart(part, lang))).join('');
  if (lang !== 'en-XA') return out;
  if (max) return '[' + out + '·'.repeat(Math.max(0, max - lineWidth(out) - 2)) + ']';
  return out.split('\n').map(p => '[' + p + ' ' + '·'.repeat(Math.ceil(lineWidth(p) * 0.4)) + ']').join('\n');
}
