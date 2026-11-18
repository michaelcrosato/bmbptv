// The page's language, chosen once at boot: ?lang= (52in1 always passes it, sessions included), the player's saved
// choice, the browser's languages, then English. The Language menu saves a choice and reloads the page into it.
import {pageBlocks} from './lang-block.ts';
import {installLanguage, t, textDirection} from './lang-core.ts';
import {pickLanguage} from './lang-pick.ts';
import type {LineBlock} from './lang-types.ts';

export interface LanguageInfo {
  lang: string;
  available: string[];       // the game's own language and every translation the page carries
  fromAddress: boolean;      // ?lang= chose it: the hub's menu is in charge, so the game shows none of its own
}

const savedKey = (win: Window) => `lang:${win.location.pathname}`;

export function startLanguage(doc: Document, win: Window, builtIn: LineBlock): LanguageInfo {
  const {source, translations} = pageBlocks(doc, builtIn);
  const url = new URLSearchParams(win.location.search).get('lang');
  let saved: string | null = null;
  try { saved = win.localStorage.getItem(savedKey(win)); } catch { /* storage blocked */ }
  const available = [source.language, ...Object.keys(translations).filter(k => k !== source.language)];
  const lang = pickLanguage(source.language, available, {url, saved, browser: win.navigator.languages ?? []});
  installLanguage(source, translations, lang);
  doc.documentElement.lang = lang;
  doc.documentElement.dir = textDirection();      // menus mirror right to left; the canvas sets its own direction
  doc.documentElement.dataset.dir = textDirection();
  return {lang, available, fromAddress: !!url};
}

// The page's own HTML (AI Hub Languages v1, *Lines put in as HTML*): an element with data-line gets that line as its
// text, one with data-line-label as its aria-label. Called once the game can name its controls ({key:action}).
export function fillPage(doc: Document): void {
  for (const el of doc.querySelectorAll<HTMLElement>('[data-line]')) {
    el.textContent = t(el.dataset.line ?? '');
    el.dir = textDirection();
  }
  for (const el of doc.querySelectorAll<HTMLElement>('[data-line-label]')) {
    el.setAttribute('aria-label', t(el.dataset.lineLabel ?? ''));
  }
}

// The Language menu: save the choice and restart the game in it.
export function chooseLanguage(win: Window, code: string): void {
  try { win.localStorage.setItem(savedKey(win), code); } catch { /* the choice lasts this load only */ }
  win.location.reload();
}
