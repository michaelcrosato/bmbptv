// A guest's waiting screen: HOST PAUSED, WAITING FOR THE HOST, CONNECTION LOST or HOST LEFT THE SHOW, with the
// reason, a Rejoin button while a reconnect is possible, and Leave. Its text follows the connection as it changes.
import {dialogFrame} from '../../kit/dialog-frame.ts';
import {h, setHidden, setText, uiButton} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance} from '../../ui-api.ts';
import type {CoopWaitArgs} from './coop-types.ts';
import './coop-screens.css';

export function coopWaitScreen(ctx: ScreenCtx, arg?: unknown): ScreenInstance {
  const {doc} = ctx, a = arg as CoopWaitArgs;
  const first = a.read();
  const f = dialogFrame(doc, {id: 'coopWait', eyebrow: 'ONLINE CO-OP', title: first.title, note: first.text, width: 560,
    cls: 'coop-wait'});
  f.note.setAttribute('role', 'status');
  f.note.setAttribute('aria-live', 'polite');
  const rejoin = uiButton(doc, 'REJOIN NOW', () => a.rejoin(), {class: 'secondary', id: 'coopWaitRejoin'});
  const leave = uiButton(doc, 'LEAVE ONLINE GAME', () => a.leave(), {class: 'primary', id: 'coopWaitLeave'});
  const kept = h(doc, 'p', {class: 'dlg-small', text: 'Your seat is kept while the host keeps the show open.'});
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
