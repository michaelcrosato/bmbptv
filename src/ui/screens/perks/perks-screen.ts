// The starting perk: eight cards, keys A-H, and a 10-second countdown that picks Wipe Pocket. The countdown runs on
// the frame clock, so it waits while the tab is hidden.
import {STARTING_PERKS} from '../../../sim/sim-api.ts';
import {dialogFrame} from '../../kit/dialog-frame.ts';
import {h, setText, uiButton} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance} from '../../ui-api.ts';
import {PERK_CARDS, PERK_SCREEN} from './perk-cards.data.ts';
import './perks-screen.css';

const MAX_TICK = 0.25; // seconds: a longer gap (a hidden tab) does not eat the countdown

export function perksScreen(ctx: ScreenCtx): ScreenInstance {
  const {doc, actions} = ctx;
  const f = dialogFrame(doc, {id: 'perks', eyebrow: PERK_SCREEN.eyebrow, title: PERK_SCREEN.title, width: 920,
    back: () => actions.toTitle(), cls: 'perks-dlg'});
  let chosen = false, left = PERK_SCREEN.seconds, last = -1;
  const choose = (id: string) => {
    if (chosen) return;
    chosen = true;
    actions.unlockAudio();
    actions.startRoute(id);
  };
  const ids = Object.keys(STARTING_PERKS) as (keyof typeof STARTING_PERKS)[];
  const cards = ids.map(id => uiButton(doc, [
    h(doc, 'small', {class: 'perk-kicker', text: PERK_CARDS[id]?.kicker ?? ''}),
    h(doc, 'b', {text: `${id} · ${STARTING_PERKS[id].name.toUpperCase()}`}),
    h(doc, 'span', {text: PERK_CARDS[id]?.text ?? STARTING_PERKS[id].hint}),
  ], () => choose(id), {class: 'perk-card', id: `perk${id}`, 'data-perk': id}));
  const timer = h(doc, 'p', {class: 'perk-timer', id: 'perkCountdown', role: 'timer', 'aria-live': 'off',
    'aria-label': 'Time before Wipe Pocket is selected automatically'});
  f.body.append(h(doc, 'div', {class: 'perk-grid'}, ...cards));
  f.footer.append(h(doc, 'p', {}, PERK_SCREEN.hint, h(doc, 'br'), PERK_SCREEN.themed), timer);
  const show = () => setText(timer, `AUTO SELECT A IN ${Math.max(0, left).toFixed(1)}s`);
  show();
  return {
    root: f.root, label: f.label, focus: () => cards[0] ?? null, back: () => actions.toTitle(),
    primary: () => {
      const focused = cards.find(c => c === doc.activeElement);
      choose(focused?.dataset.perk ?? 'A');
    },
    key: e => {
      const id = /^Key([A-H])$/.exec(e.code)?.[1];
      if (!id || e.repeat) return false;
      choose(id);
      return true;
    },
    tick: now => {
      if (last >= 0) left -= Math.min(MAX_TICK, Math.max(0, (now - last) / 1000));
      last = now;
      show();
      if (left <= 0) choose('A');
    },
  };
}
