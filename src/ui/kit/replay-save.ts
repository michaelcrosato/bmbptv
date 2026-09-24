// "Save replay" on the pause and results screens: this run's recording as a file, on every device (a phone gets its
// share sheet or a download). A line under it says what happened. Runs with nothing recorded here (a co-op guest's:
// the host records) get no button.
import type {ReplaySave, ScreenCtx} from '../ui-api.ts';
import {h, setHidden, setText, uiButton} from './ui-dom.ts';

const NOTE: Record<ReplaySave, string> = {saved: 'Replay saved.', empty: 'Nothing recorded yet.', cancelled: '',
  failed: 'The replay could not be saved.'};

export function replaySaver(ctx: ScreenCtx, id: string): {button: HTMLButtonElement | null; note: HTMLElement} {
  const {doc, actions, view} = ctx;
  const note = h(doc, 'p', {class: 'dlg-small replay-note', id: `${id}Note`, hidden: true});
  if (!view.canSaveReplay?.()) return {button: null, note};
  const show = (r: ReplaySave) => {
    setText(note, NOTE[r]);
    setHidden(note, !NOTE[r]);
    if (NOTE[r]) ctx.ui.say(NOTE[r]);
  };
  const button = uiButton(doc, 'Save replay', () => { void actions.saveReplay().then(show); },
    {class: 'secondary', id});
  return {button, note};
}
