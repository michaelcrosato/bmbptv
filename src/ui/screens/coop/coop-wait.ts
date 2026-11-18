// A guest's waiting screen (host paused, waiting for the host, connection lost or host left the show), with the
// reason, a Rejoin button while a reconnect is possible, and Leave. Its text follows the connection as it changes.
import {t, upper} from '../../../lang/lang-api.ts';
import {dialogFrame} from '../../kit/dialog-frame.ts';
import {h, setHidden, setText, uiButton} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance} from '../../ui-api.ts';
import type {CoopWaitArgs} from './coop-types.ts';
import './coop-screens.css';

export function coopWaitScreen(ctx: ScreenCtx, arg?: unknown): ScreenInstance {
  const {doc} = ctx, a = arg as CoopWaitArgs;
  const first = a.read();
  const f = dialogFrame(doc, {id: 'coopWait', eyebrow: upper(t('coop.wait.eyebrow')), title: first.title,
    note: first.text, width: 560, cls: 'coop-wait'});
  f.note.setAttribute('role', 'status');
  f.note.setAttribute('aria-live', 'polite');
  const rejoin = uiButton(doc, upper(t('coop.wait.rejoin')), () => a.rejoin(), {class: 'secondary',
    id: 'coopWaitRejoin'});
  const leave = uiButton(doc, upper(t('coop.wait.leave')), () => a.leave(), {class: 'primary', id: 'coopWaitLeave'});
  const kept = h(doc, 'p', {class: 'dlg-small', text: t('coop.wait.kept')});
  f.body.append(kept);
  f.footer.append(rejoin, leave);
  const refresh = () => {
    const s = a.read();
    setText(f.heading, s.title);
    setText(f.note, s.text);
    setHidden(rejoin, !s.rejoin);
    setHidden(kept, !s.rejoin);    // only while reconnecting: a paused host keeps it anyway, a closed show cannot
  };
  refresh();
  // Escape keeps this screen (the game shows again when the host does); Leave is the way out.
  return {root: f.root, label: f.label, focus: () => leave, tick: refresh, back: () => undefined};
}
