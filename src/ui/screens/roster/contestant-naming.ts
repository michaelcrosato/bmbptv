// A new contestant's name: up to 16 characters, cleaned like every name in the game. CREATE saves the contestant in
// its slot, selected, and hands over to whatever comes next (the hub).
import {t, upper} from '../../../lang/lang-api.ts';
import {cleanPlayerName} from '../../../persistence/persistence-api.ts';
import {dialogFrame} from '../../kit/dialog-frame.ts';
import {h, setText, uiButton} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance} from '../../ui-api.ts';
import {createContestant} from '../contestants/contestant-model.ts';

export interface NamingArgs { slot: number; done(): void }

export function contestantNaming(ctx: ScreenCtx, arg?: unknown): ScreenInstance {
  const {doc, actions, view} = ctx, a = arg as NamingArgs;
  const f = dialogFrame(doc, {id: 'naming', eyebrow: upper(t('naming.eyebrow', {slot: a.slot + 1})),
    title: upper(t('naming.title')), note: t('naming.note'), width: 560, back: () => ctx.pop()});
  const input = h(doc, 'input', {id: 'contestantName', maxlength: 16, placeholder: t('naming.placeholder'),
    spellcheck: 'false',
    autocomplete: 'nickname', value: view.lastName?.() ?? ''});
  const status = h(doc, 'p', {class: 'roster-status', id: 'namingStatus', role: 'status', 'aria-live': 'polite'});
  const create = () => {
    // No name typed: the contestant is named in the player's language (the box's own example), never in English.
    const name = cleanPlayerName(input.value.trim() || t('naming.placeholder'));
    if (!actions.saveContestants(createContestant(view.contestants(), a.slot, name))) {
      setText(status, t('naming.not_saved'));
      return;
    }
    ctx.pop();
    a.done();
  };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); create(); } });
  f.body.append(h(doc, 'div', {class: 'roster-field'},
    h(doc, 'label', {for: 'contestantName', text: upper(t('naming.label'))}), input,
    h(doc, 'p', {class: 'dlg-small', text: t('naming.teammates')})), status);
  f.footer.classList.add('dlg-footer-end');
  f.footer.append(h(doc, 'div', {class: 'dlg-actions'},
    uiButton(doc, t('menu.cancel'), () => ctx.pop(), {class: 'secondary', id: 'namingCancel'}),
    uiButton(doc, upper(t('naming.create')), create, {class: 'primary', id: 'namingCreate'})));
  return {root: f.root, label: f.label, focus: () => input, back: () => ctx.pop(), primary: create};
}
