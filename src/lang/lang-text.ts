// Text that has to work in every writing system (AI Hub Languages v1, *Drawing text*, *Typewriter text*): break
// points that do not wait for spaces (Chinese, Japanese, Thai), and whole letters for a typewriter (built letters in
// Hindi or Thai; whole words in Arabic script, whose letters join).
import {currentLanguage} from './lang-core.ts';
import {JOINED} from './lang-pick.ts';

// Words and the spaces between them, punctuation kept with the word before it.
export function words(text: string, lang = currentLanguage()): string[] {
  if (typeof Intl.Segmenter !== 'function') return text.split(/(\s+)/).filter(Boolean);
  const out: string[] = [];
  for (const s of new Intl.Segmenter(lang, {granularity: 'word'}).segment(text)) {
    const last = out.length - 1;
    if (!s.isWordLike && last >= 0 && !/^\s+$/.test(s.segment) && !/\s$/.test(out[last] as string)) {
      out[last] += s.segment;                       // punctuation stays with the word before it
    } else out.push(s.segment);
  }
  return out;
}

// Lines no wider than `maxWidth` by `measure`, broken at word boundaries (inside a word only when it alone is wider).
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number,
  lang = currentLanguage()): string[] {
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const w of words(para, lang)) {
      const next = line + w;
      if (line && measure(next.trimEnd()) > maxWidth) { lines.push(line.trimEnd()); line = w.trimStart(); }
      else line = next;
    }
    lines.push(line.trimEnd());
  }
  return lines;
}

// What a typewriter reveals one step at a time: whole letters (whole words in Arabic script); a {tag} is one step.
export function pieces(line: string, lang = currentLanguage()): string[] {
  const seg = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(lang, {granularity: JOINED.test(lang) ? 'word' : 'grapheme'}) : null;
  return line.split(/(\{[^{}]*\})/).flatMap((part, i) =>
    (i % 2 ? [part] : seg ? [...seg.segment(part)].map(s => s.segment) : Array.from(part))).filter(p => p !== '');
}
