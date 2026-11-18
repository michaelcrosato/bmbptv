// Lines in the player's language (AI Hub Languages v1): `t(id, values)` fills a line's {blanks}, picks its plural
// form by {count}, formats numbers for the language and asks the game for its control labels ({key:action}). A
// missing, empty or broken translation shows the original line (Critical). The language is chosen once per page (a
// choice from the Language menu reloads it), so the installed state is one explicit value set at boot by
// installLanguage, never changed while the page runs (decision 0017).
import type {LineRef} from '../core/core-api.ts';
import {fakeLine} from './lang-fake.ts';
import {directionOf, TEST_LANGUAGES} from './lang-pick.ts';
import type {LineBlock, LineValue, Translations} from './lang-types.ts';

interface State {
  lang: string;                 // the language shown (maybe a test language)
  dir: 'ltr' | 'rtl';
  source: LineBlock;
  table: Record<string, unknown>; // the shown language's lines from the translations block ({}: the original)
  fake: boolean;
}

let state: State = {lang: 'en', dir: 'ltr', fake: false, table: {},
  source: {version: 1, language: 'en', lines: {}, notes: {}, max: {}, names: [], brief: ''}};
let controlLabel: (action: string) => string = action => action;

const own = (o: unknown, k: string): unknown =>
  (o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k)
    ? (o as Record<string, unknown>)[k] : undefined);

// A line that can be shown: non-empty text, or plural forms that are all text.
function usable(v: unknown): v is LineValue {
  if (typeof v === 'string') return v !== '';
  return !!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).length > 0 &&
    Object.values(v).every(s => typeof s === 'string');
}

export function installLanguage(source: LineBlock, translations: Translations, lang: string): void {
  const fake = (TEST_LANGUAGES as readonly string[]).includes(lang);
  const entry = fake ? undefined : own(translations, lang);
  const table = own(entry, 'lines');
  state = {lang, dir: directionOf(lang), source, fake,
    table: table && typeof table === 'object' ? table as Record<string, unknown> : {}};
}

// The game's own: the key, pad button or touch button that does an action on the device in use.
export function setControlLabel(fn: (action: string) => string): void { controlLabel = fn; }

export const currentLanguage = (): string => state.lang;
export const textDirection = (): 'ltr' | 'rtl' => state.dir;
export const sourceBlock = (): LineBlock => state.source;
export const hasLine = (id: string): boolean => usable(own(state.source.lines, id));

function pickForm(line: LineValue, count: number, lang: string): string {
  if (typeof line === 'string') return line;
  const forms = line as Record<string, string>;
  let rule = 'other';
  try { rule = new Intl.PluralRules(lang).select(count); } catch { /* other */ }
  return (count === 0 && forms.zero) || forms[rule] || forms.other || Object.values(forms)[0] || '';
}

// A number for the shown language: 12,500 in English, 12.500 in German, 12 500 in French.
export function formatNumber(n: number, lang = state.lang): string {
  try { return new Intl.NumberFormat(lang).format(n); } catch { return String(n); }
}

// Money: always dollars (a translation never converts them), whole, grouped the language's way: $12,500 or $12.500.
export const formatMoney = (n: number, lang = state.lang): string => '$' + formatNumber(Math.round(n), lang);

export type LineValues = Readonly<Record<string, string | number>>;

export function t(id: string, values: LineValues = {}): string {
  const translated = usable(own(state.table, id));
  const textLang = translated ? state.lang : state.source.language;
  const raw = translated ? own(state.table, id) : own(state.source.lines, id);
  if (!usable(raw)) return id;
  let line = pickForm(raw, Number(values.count ?? 0), textLang);
  if (state.fake) line = fakeLine(line, state.lang, state.source.max[id]);
  const rtl = state.dir === 'rtl';
  line = line.replace(/\{key:(\w+)\}/g, (_tag, action: string) => controlLabel(action))
    .replace(/\{(\w+)\}/g, (tag, name: string) => {
      if (!Object.prototype.hasOwnProperty.call(values, name)) return tag;
      const v = values[name] as string | number;
      const text = typeof v === 'number' ? formatNumber(v, textLang) : String(v);
      return rtl ? '⁨' + text + '⁩' : text;   // isolated: a Latin name or a number can't scramble the line
    });
  if (!translated && !state.fake && directionOf(state.source.language) !== state.dir) line = '⁨' + line + '⁩';
  return line;
}

// Capitals for the shown language (Turkish i becomes İ); scripts without capitals stay as they are.
export function upper(text: string): string {
  try { return text.toLocaleUpperCase(state.lang); } catch { return text.toUpperCase(); }
}

// A LineRef from the simulation as words: nested refs (a room's name inside a banner) become their own lines first.
export function lineText(ref: LineRef): string {
  const values: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(ref.values ?? {})) values[k] = typeof v === 'object' ? lineText(v) : v;
  return t(ref.id, values);
}
