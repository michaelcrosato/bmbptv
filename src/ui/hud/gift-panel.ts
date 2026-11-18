// The sponsor gift choice after a room clear: your three gifts as buttons (tier colour, stat, value) and the seconds
// left before the left-most one is chosen for you. Walking into a gift in the arena works too; this panel is for
// touch, mouse and anyone who wants to read the offer before choosing.
import {t, upper} from '../../lang/lang-api.ts';
import {h, setHidden, setText, uiButton} from '../kit/ui-dom.ts';
import type {UiActions, UiView} from '../ui-api.ts';
import type {GiftModel} from './model/hud-model.ts';

export class GiftPanel {
  private readonly doc: Document;
  private readonly actions: UiActions;
  private readonly view: UiView;
  private readonly root: HTMLElement;
  private readonly list: HTMLElement;
  private readonly timer: HTMLElement;
  private readonly title: HTMLElement;
  private sig = '';

  constructor(doc: Document, parent: HTMLElement, actions: UiActions, view: UiView) {
    this.doc = doc;
    this.actions = actions;
    this.view = view;
    this.title = h(doc, 'p', {class: 'hud-gifts-title', text: upper(t('hud.gifts.pick'))});
    this.timer = h(doc, 'p', {class: 'hud-gifts-timer', role: 'timer', 'aria-live': 'off'});
    this.list = h(doc, 'div', {class: 'hud-gifts-list'});
    this.root = h(doc, 'section', {class: 'hud-gifts', id: 'hudGifts', 'aria-label': t('hud.gifts.label')}, this.title,
      this.list, this.timer);
    this.root.hidden = true;
    parent.append(this.root);
  }

  update(model: GiftModel | null): void {
    setHidden(this.root, !model);
    if (!model) { this.sig = ''; return; }
    setText(this.title, upper(t(model.waiting ? 'hud.gifts.wait' : 'hud.gifts.pick')));
    setText(this.timer, t(model.waiting ? 'hud.gifts.seconds' : 'hud.gifts.auto', {seconds: model.seconds}));
    const sig = model.mine.map(g => `${g.index}:${g.name}:${g.tier}:${g.value}`).join('|');
    if (sig === this.sig) return;
    this.sig = sig;
    const pid = this.view.localPid();
    this.list.replaceChildren(...model.mine.map(g => {
      const b = uiButton(this.doc, '', () => this.actions.command({c: 'gift', pid, index: g.index}), {
        class: 'hud-gift', 'aria-label': t('hud.gifts.spoken', {tier: g.tier, gift: g.value}),
      });
      b.style.setProperty('--tier', g.color);
      b.append(h(this.doc, 'b', {class: 'hud-gift-icon', text: g.icon, 'aria-hidden': 'true'}),
        h(this.doc, 'strong', {class: 'hud-gift-value', text: g.value}),
        h(this.doc, 'small', {text: upper(t('hud.gifts.tier', {tier: g.tier}))}));
      return b;
    }));
  }
}
