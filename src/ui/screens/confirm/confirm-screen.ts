// A yes/no question before something that cannot be undone (leave the run, restart, the editor's deletes). Focus
// starts on Cancel, and pad Start means Cancel too: a destructive answer always takes a deliberate choice.
import {t, upper} from '../../../lang/lang-api.ts';
import {dialogFrame} from '../../kit/dialog-frame.ts';
import {h, uiButton} from '../../kit/ui-dom.ts';
import type {ConfirmArgs, ScreenCtx, ScreenInstance} from '../../ui-api.ts';

export function confirmScreen(ctx: ScreenCtx, arg?: unknown): ScreenInstance {
  const a = arg as ConfirmArgs;
  const doc = ctx.doc;
  const f = dialogFrame(doc, {id: 'confirm', eyebrow: a.eyebrow ?? upper(t('menu.current_run')), title: a.title,
    width: 540,
    accent: '#e9b184'});
  f.body.append(h(doc, 'p', {id: 'confirmCopy', text: a.copy}));
  const cancel = uiButton(doc, t('menu.cancel'), () => ctx.pop(), {class: 'secondary', id: 'confirmCancel'});
  const accept = uiButton(doc, a.accept, () => { ctx.pop(); a.run(); }, {class: 'primary', id: 'confirmAccept'});
  f.footer.classList.add('dlg-footer-end');
  f.footer.append(h(doc, 'div', {class: 'dlg-actions'}, cancel, accept));
  f.root.setAttribute('aria-describedby', 'confirmCopy');
  return {root: f.root, label: f.label, focus: () => cancel, back: () => ctx.pop(), primary: () => ctx.pop()};
}
