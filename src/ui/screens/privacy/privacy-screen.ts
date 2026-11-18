// Privacy and terms, inside the game: nothing opens a new tab or leaves the page (52in1 runs games in a frame). The
// owner-approved wording is in privacy.lines.data.ts, one line per paragraph.
import {t} from '../../../lang/lang-api.ts';
import {dialogFrame, menuTabs} from '../../kit/dialog-frame.ts';
import {h} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance} from '../../ui-api.ts';

// The privacy notice's sections (privacy.<section>.title and .text) and the terms' paragraphs, in order.
const SECTIONS = ['nothing', 'saved', 'deleting', 'friends'] as const;
const TERMS = ['privacy.terms.free', 'privacy.terms.changes', 'privacy.contact'] as const;

export function privacyScreen(ctx: ScreenCtx, arg?: unknown): ScreenInstance {
  const {doc} = ctx;
  const title = t('privacy.title');
  const f = dialogFrame(doc, {id: 'privacy', eyebrow: t('privacy.eyebrow'), title, width: 720, back: () => ctx.pop()});
  const privacy = h(doc, 'section', {class: 'privacy-panel'},
    h(doc, 'p', {class: 'dlg-small', text: t('privacy.updated')}),
    ...SECTIONS.flatMap(s => [h(doc, 'h3', {class: 'dlg-panel-title', text: t(`privacy.${s}.title`)}),
      h(doc, 'p', {text: t(`privacy.${s}.text`)})]));
  const terms = h(doc, 'section', {class: 'privacy-panel'}, ...TERMS.map(id => h(doc, 'p', {text: t(id)})));
  const first = (arg as {section?: string} | undefined)?.section === 'terms' ? 1 : 0;
  const tabs = menuTabs(doc, [{id: 'polPrivacy', label: t('privacy.tab.privacy'), panel: privacy},
    {id: 'polTerms', label: t('privacy.tab.terms'), panel: terms}], title, f.body, () => undefined, first);
  f.header.after(tabs.nav);
  f.body.append(privacy, terms);
  return {root: f.root, label: f.label, back: () => ctx.pop(), primary: () => ctx.pop(), focus: () => f.backButton};
}
