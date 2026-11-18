// The Language menu (AI Hub Languages v1, *Choosing the language*; plan 3.5): a button on the title screen, where a
// restart costs nothing, opening a list of the languages the page carries, each named in itself. It is offered only
// when the page carries more than one language and the address has no ?lang= (52in1's own menu is in charge then).
// A choice is saved under lang: + the page's path and the page reloads into it. Buttons, so keys, a pad and touch work.
import {chooseLanguage, currentLanguage, directionOf, languageName, t, upper,
  type LanguageInfo} from '../../../lang/lang-api.ts';
import {dialogFrame} from '../../kit/dialog-frame.ts';
import {h, uiButton} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance} from '../../ui-api.ts';

export const languageMenuShown = (info: LanguageInfo | undefined): boolean =>
  !!info && !info.fromAddress && info.available.length > 1;

// The title's button (in its footer, beside Developer tools), or null when the menu is not offered.
export function languageButton(ctx: ScreenCtx): HTMLButtonElement | null {
  const info = ctx.view.language?.();
  if (!info || !languageMenuShown(info)) return null;
  return uiButton(ctx.doc, t('language.button'), () => ctx.ui.open('language'), {class: 'text-button',
    id: 'titleLanguage', 'aria-haspopup': 'dialog',
    'aria-label': t('language.button_spoken', {language: languageName(info.lang)})});
}

export function languageScreen(ctx: ScreenCtx): ScreenInstance {
  const {doc} = ctx, info = ctx.view.language?.();
  const now = info?.lang ?? currentLanguage();
  const f = dialogFrame(doc, {id: 'language', eyebrow: upper(t('language.eyebrow')), title: upper(t('language.title')),
    note: t('language.note'), width: 520, back: () => ctx.pop()});
  const choose = (code: string) => {
    if (code === now) { ctx.pop(); return; }
    const win = doc.defaultView;
    if (win) chooseLanguage(win, code);
  };
  // Each language in its own words and writing direction, so a name in Arabic reads right to left in any menu.
  const buttons = (info?.available ?? [now]).map(code => {
    const name = languageName(code);
    const b = uiButton(doc, code === now ? t('language.current', {language: name}) : name, () => choose(code),
      {class: code === now ? 'primary' : 'secondary', id: `language-${code}`, 'data-language': code,
        'aria-current': code === now ? 'true' : undefined});
    b.lang = code;
    b.dir = directionOf(code);
    return b;
  });
  f.body.append(h(doc, 'div', {class: 'dlg-list', role: 'group', 'aria-label': t('language.list')}, ...buttons));
  return {root: f.root, label: f.label,
    focus: () => buttons.find(b => b.dataset.language === now) ?? buttons[0] ?? null,
    back: () => ctx.pop(), primary: () => ctx.pop()};
}
