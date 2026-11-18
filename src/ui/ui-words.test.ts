// The screens' words as lines (plan 3.2): plural lines where the screens once added an S, numbers in the language's
// own format, the Language menu's rule, and every UI line reaching the test languages.
import {afterEach, describe, expect, it} from 'vitest';
import {installLanguage, sourceBlock, t} from '../lang/lang-api.ts';
import {tenths} from './hud/model/hud-model.ts';
import {languageMenuShown} from './screens/title/language-menu.ts';

const LINES = sourceBlock();   // every line, in English (tools/test-setup.ts)
afterEach(() => installLanguage(LINES, {}, 'en'));

describe('screen words', () => {
  it('counts with plural lines, not an added S', () => {
    expect(t('pause.ride', {vehicle: 'JEEP', count: 1, seconds: 12}))
      .toBe('JEEP · 1 armor hit left · 12 seconds. E to leave.');
    expect(t('pause.ride', {vehicle: 'JEEP', count: 2, seconds: 12})).toContain('2 armor hits left');
    expect(upperOf('hub.slider.reach', 1)).toBe('SLIDE 1 STEP EITHER WAY');
    expect(upperOf('hub.slider.reach', 3)).toBe('SLIDE 3 STEPS EITHER WAY');
    expect(t('roster.facts', {money: '$500', count: 1})).toBe('Prize Money $500 · 1 show');
    expect(t('help.perk_text', {text: 'Hold a Bingo.', count: 2, points: 10}))
      .toBe('Hold a Bingo. (2 slots, 10 points.)');
    expect(t('editor.formation.placed', {count: 1})).toBe('1 starting enemy placed.');
    expect(t('editor.kept.notice', {count: 3}))
      .toBe('3 saved rooms could not be loaded. They stay saved on this device.');
  });

  it('writes tenths of a second the language\'s way', () => {
    expect(tenths(4.25)).toBe('4.3');
    installLanguage(LINES, {}, 'de');
    expect(tenths(4.25)).toBe('4,3');
    expect(t('hud.invulnerable', {seconds: tenths(2)})).toBe('INVULNERABLE / 2,0s');
  });

  it('offers the Language menu only for a page with translations and no ?lang=', () => {
    expect(languageMenuShown({lang: 'en', available: ['en'], fromAddress: false})).toBe(false);
    expect(languageMenuShown({lang: 'en', available: ['en', 'fr'], fromAddress: false})).toBe(true);
    expect(languageMenuShown({lang: 'fr', available: ['en', 'fr'], fromAddress: true})).toBe(false);
    expect(languageMenuShown(undefined)).toBe(false);
  });

  it('shows every screen line in the test languages, the privacy notice included', () => {
    installLanguage(LINES, {}, 'en-XA');
    expect(t('privacy.nothing.title')).toMatch(/^\[Ñóthíñg léávés yóúr dévíçé ·+\]$/);
    expect(t('menu.done')).toBe('[Dóñé······]');            // exactly as wide as its max: 12
    installLanguage(LINES, {}, 'zh-XC');
    expect(t('pause.solo.title')).not.toMatch(/[A-Za-z]/);
  });
});

const upperOf = (id: string, count: number): string => t(id, {count}).toUpperCase();
