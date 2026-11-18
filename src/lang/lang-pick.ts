// Choosing the language (AI Hub Languages v1, *Choosing the language*): the address's ?lang= first, then the player's
// saved choice, the browser's languages, and the game's own. A code matches in full, then the same language in the
// same writing system, then the same language. The three test languages are chosen only by the address.
import type {LanguageAsk} from './lang-types.ts';

export const TEST_LANGUAGES = ['en-XA', 'zh-XC', 'ar-XB'] as const;
export const RTL = /^(ar|fa|ur|he|ps|sd|ug|yi|ckb|dv)\b/i;     // written right to left
export const JOINED = /^(ar|fa|ur|ps|sd|ug|ckb)\b/i;           // Arabic script: letters join

function parts(code: string): [string, string] | [] {
  try {
    const l = new Intl.Locale(code).maximize();
    return [l.language, l.script ?? ''];
  } catch {
    return [];
  }
}

export function pickLanguage(own: string, available: readonly string[], ask: LanguageAsk): string {
  if (ask.url && (TEST_LANGUAGES as readonly string[]).includes(ask.url)) return ask.url;
  for (const want of [ask.url, ask.saved, ...ask.browser]) {
    if (!want) continue;
    const [language, script] = parts(want);
    if (!language) continue;
    const hit = available.find(a => a.toLowerCase() === want.toLowerCase()) ??
      available.find(a => { const p = parts(a); return p[0] === language && p[1] === script; }) ??
      available.find(a => parts(a)[0] === language);
    if (hit) return hit;
  }
  return own;
}

// A language's name in that language, for the Language menu: "Español latinoamericano", "繁體中文".
export function languageName(code: string): string {
  let name = code;
  try { name = new Intl.DisplayNames([code], {type: 'language'}).of(code) ?? code; } catch { /* the code itself */ }
  return name.charAt(0).toLocaleUpperCase(code) + name.slice(1);
}

export const directionOf = (lang: string): 'ltr' | 'rtl' => (RTL.test(lang) ? 'rtl' : 'ltr');
