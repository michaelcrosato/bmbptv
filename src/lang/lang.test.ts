import {afterEach, describe, expect, it} from 'vitest';
import {
  installLanguage, lineBlock, lineWidth, pickLanguage, pieces, setControlLabel, t, upper, wrapText, type LineBlock,
} from './lang-api.ts';

const block: LineBlock = lineBlock([{
  lines: {
    'menu.start': 'Start',
    'hud.lives': {zero: 'No lives left', one: '{count} life left', other: '{count} lives left'},
    'hud.money': 'Winnings: {money}',
    'help.jump': 'Press {key:jump} to jump.',
    'hud.score': 'Score {score}',
  },
  max: {'menu.start': 12},
}], ['Pip'], 'brief');
const asEnglish = () => installLanguage(block, {}, 'en');

afterEach(() => { asEnglish(); setControlLabel(a => a); });

describe('t', () => {
  it('fills blanks, formats numbers for the language and picks plural forms', () => {
    asEnglish();
    expect(t('hud.lives', {count: 0})).toBe('No lives left');
    expect(t('hud.lives', {count: 1})).toBe('1 life left');
    expect(t('hud.lives', {count: 12500})).toBe('12,500 lives left');
    expect(t('hud.score', {score: 12500})).toBe('Score 12,500');
    installLanguage(block, {de: {lines: {'hud.score': 'Punkte {score}'}}}, 'de');
    expect(t('hud.score', {score: 12500})).toBe('Punkte 12.500');
  });

  it('shows the original line when a translation is missing, empty, not text or the block is broken (Critical)', () => {
    installLanguage(block, {es: {lines: {'menu.start': '', 'hud.money': 42, 'hud.lives': {one: 3}}}}, 'es');
    expect(t('menu.start')).toBe('Start');
    expect(t('hud.money', {money: '$5'})).toBe('Winnings: $5');
    expect(t('hud.lives', {count: 2})).toBe('2 lives left');
    installLanguage(block, {es: 'broken' as never}, 'es');
    expect(t('menu.start')).toBe('Start');
    expect(t('no.such.line')).toBe('no.such.line');
  });

  it('asks the game for control labels', () => {
    setControlLabel(action => (action === 'jump' ? 'Space' : action));
    expect(t('help.jump')).toBe('Press Space to jump.');
  });

  it('isolates filled values in right-to-left text, and the original line when shown untranslated', () => {
    installLanguage(block, {ar: {lines: {'hud.score': 'النقاط {score}'}}}, 'ar');
    expect(t('hud.score', {score: 5})).toMatch(/^\S+ \u2068.\u2069$/u);
    expect(t('menu.start')).toBe('⁨Start⁩');
  });

  it('makes the three test languages from the game\'s own lines', () => {
    installLanguage(block, {}, 'en-XA');
    expect(t('menu.start')).toBe('[Stárt·····]');           // exactly max (12) wide
    expect(t('hud.score', {score: 5})).toMatch(/^\[Sçóré 5 ·+\]$/);
    installLanguage(block, {}, 'zh-XC');
    expect(t('menu.start')).not.toMatch(/[A-Za-z]/);
    installLanguage(block, {}, 'ar-XB');
    expect(t('menu.start')).toMatch(/^[؀-ۿ]+$/);
  });

  it('capitalises for the language', () => {
    installLanguage(block, {tr: {lines: {}}}, 'tr');
    expect(upper('istanbul')).toBe('İSTANBUL');
  });
});

describe('choosing the language', () => {
  const ask = (url: string | null, browser: string[] = [], saved: string | null = null) => ({url, saved, browser});
  it('takes the address, then the saved choice, then the browser, matching by language and writing system', () => {
    const have = ['en', 'es-419', 'pt-BR', 'zh-Hans', 'zh-Hant'];
    expect(pickLanguage('en', have, ask('es-419'))).toBe('es-419');
    expect(pickLanguage('en', have, ask(null, ['es-MX']))).toBe('es-419');
    expect(pickLanguage('en', have, ask(null, ['pt-PT']))).toBe('pt-BR');
    expect(pickLanguage('en', have, ask(null, ['zh-TW']))).toBe('zh-Hant');
    expect(pickLanguage('en', have, ask(null, ['fr'], 'pt-BR'))).toBe('pt-BR');
    expect(pickLanguage('en', have, ask(null, ['fr']))).toBe('en');
    expect(pickLanguage('en', have, ask('en-XA'))).toBe('en-XA');      // test languages only from the address
    expect(pickLanguage('en', have, ask(null, ['en-XA']))).toBe('en');
  });
});

describe('text in every writing system', () => {
  it('wraps text without spaces, and keeps punctuation with its word', () => {
    const lines = wrapText('你好世界，这是一个测试。', 6, s => lineWidth(s), 'zh');
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join('')).toBe('你好世界，这是一个测试。');
    expect(lines.some(l => /^[，。]/.test(l))).toBe(false);   // punctuation never starts a line
    expect(wrapText('Hello, world. Again!', 7, s => s.length, 'en')).toEqual(['Hello,', 'world.', 'Again!']);
  });

  it('reveals whole letters, a tag as one step', () => {
    expect(pieces('ab{c=#fff}d', 'en')).toEqual(['a', 'b', '{c=#fff}', 'd']);
    expect(pieces('नमस्ते', 'hi').length).toBeLessThan([...'नमस्ते'].length);
  });

  it('refuses a bad or repeated id', () => {
    expect(() => lineBlock([{lines: {'Bad Id': 'x'}}], [], '')).toThrow(/bad id/);
    expect(() => lineBlock([{lines: {'a.b': 'x'}}, {lines: {'a.b': 'y'}}], [], '')).toThrow(/two tables/);
  });
});
