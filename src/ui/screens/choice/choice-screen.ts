// A room's choice screen (the Gauntlet's class choice), read from the room's choice hook while the room holds play.
// Cards show the option's name in its colour, a detail line, a description and stat bars; digits pick. Picks go to
// the simulation as {c: 'choice'} commands. The screen opens and closes itself as the room's choice comes and goes.
import {lineText, t, upper} from '../../../lang/lang-api.ts';
import {makeSim, type RoomChoice, type World} from '../../../sim/sim-api.ts';
import {dialogFrame} from '../../kit/dialog-frame.ts';
import {h, setAttr, setText, uiButton} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance} from '../../ui-api.ts';
import './choice-screen.css';

function readChoice(ctx: ScreenCtx, world: World | null): RoomChoice | null {
  const p = world?.players[ctx.view.localPid()];
  if (!world || !p || world.config.kind === 'demo') return null;
  const s = makeSim(world, ctx.view.tuning(), ctx.view.rooms);
  return s.room?.choice?.(s, p) ?? null;
}

// Called on every HUD refresh and on the classChoice event.
export function syncChoice(ctx: ScreenCtx, world: World | null): void {
  const open = ctx.ui.top() === 'choice';
  const choice = ctx.view.mode() === 'play' ? readChoice(ctx, world) : null;
  if (choice && !open && ctx.ui.top() === null) ctx.ui.open('choice');
  else if (!choice && open && ctx.view.mode() === 'play') ctx.pop();
}

// The kicker names the digit key ("PRESS 1"); a touch screen has none, so its cards go without.
function card(doc: Document, o: RoomChoice['options'][number], touch: boolean, pick: () => void): HTMLButtonElement {
  const stats = h(doc, 'dl', {class: 'choice-stats'}, ...o.stats.flatMap(([ref, v]) => {
    const label = lineText(ref);
    return [h(doc, 'dt', {text: label}), h(doc, 'dd', {}, h(doc, 'meter', {min: 0, max: 1,
      value: Math.max(0, Math.min(1, v)), 'aria-label': label}))];
  }));
  const b = uiButton(doc, [h(doc, 'small', {class: 'perk-kicker',
    text: o.key && !touch ? upper(t('choice.press', {key: o.key})) : ''}),
    h(doc, 'b', {text: lineText(o.name)}), h(doc, 'strong', {text: lineText(o.detail)}),
    h(doc, 'span', {text: lineText(o.text)}),
    o.stats.length ? stats : null], pick, {class: 'choice-card', id: `choice-${o.id}`, 'data-choice': o.id});
  b.style.setProperty('--hero', o.color);
  return b;
}

export function choiceScreen(ctx: ScreenCtx): ScreenInstance {
  const {doc, actions, view} = ctx;
  const first = readChoice(ctx, view.world());
  const f = dialogFrame(doc, {id: 'choice', eyebrow: first ? lineText(first.eyebrow) : '',
    title: first ? lineText(first.title) : upper(t('choice.title')), width: 820});
  let locked = false; // this player has picked: the cards stay focusable (focus never drops to the page) but do nothing
  const pick = (id: string) => { if (!locked) actions.command({c: 'choice', pid: view.localPid(), id}); };
  const cards = (first?.options ?? []).map(o => card(doc, o, view.touch(), () => pick(o.id)));
  const status = h(doc, 'p', {class: 'choice-status', id: 'choiceStatus'});
  const timer = h(doc, 'p', {class: 'choice-timer', id: 'choiceTimer', role: 'timer', 'aria-live': 'off'});
  f.body.append(h(doc, 'div', {class: 'choice-grid'}, ...cards));
  f.footer.append(status, timer);
  const refresh = () => {
    const c = readChoice(ctx, view.world());
    if (!c) return;
    setText(status, lineText(c.status));
    setText(timer, lineText(c.timer));
    locked = c.chosen !== '';
    cards.forEach(b => {
      setAttr(b, 'aria-pressed', String(b.dataset.choice === c.chosen));
      setAttr(b, 'aria-disabled', locked ? 'true' : null);
    });
  };
  refresh();
  return {
    root: f.root, label: f.label, focus: () => cards[0] ?? null, back: () => actions.pause(), tick: refresh,
    primary: () => {
      const b = cards.find(c => c === doc.activeElement);
      if (b?.dataset.choice) pick(b.dataset.choice);
    },
    key: e => {
      const o = first?.options.find(x => x.key && (e.code === `Digit${x.key}` || e.code === `Numpad${x.key}`));
      if (!o || e.repeat) return false;
      pick(o.id);
      return true;
    },
  };
}
