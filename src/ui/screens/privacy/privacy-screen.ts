// Privacy and terms, inside the game: nothing opens a new tab or leaves the page (52in1 runs games in a frame).
import {dialogFrame, menuTabs} from '../../kit/dialog-frame.ts';
import {h} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance} from '../../ui-api.ts';
import {PRIVACY_TEXT as T} from './privacy-text.data.ts';

export function privacyScreen(ctx: ScreenCtx, arg?: unknown): ScreenInstance {
  const {doc} = ctx;
  const f = dialogFrame(doc, {id: 'privacy', eyebrow: T.eyebrow, title: T.title, width: 720, back: () => ctx.pop()});
  const privacy = h(doc, 'section', {class: 'privacy-panel'}, h(doc, 'p', {class: 'dlg-small', text: T.updated}),
    ...T.privacy.flatMap(([title, text]) => [h(doc, 'h3', {class: 'dlg-panel-title', text: title}),
      h(doc, 'p', {text})]));
  const terms = h(doc, 'section', {class: 'privacy-panel'}, ...T.terms.map(text => h(doc, 'p', {text})),
    h(doc, 'p', {text: T.contact}));
  const first = (arg as {section?: string} | undefined)?.section === 'terms' ? 1 : 0;
  const tabs = menuTabs(doc, [{id: 'polPrivacy', label: T.tabs.privacy, panel: privacy},
    {id: 'polTerms', label: T.tabs.terms, panel: terms}], T.title, f.body, () => undefined, first);
  f.header.after(tabs.nav);
  f.body.append(privacy, terms);
  return {root: f.root, label: f.label, back: () => ctx.pop(), primary: () => ctx.pop(), focus: () => f.backButton};
}
