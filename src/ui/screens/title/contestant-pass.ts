// The contestant pass on the title: who you are, where your record is saved, four headline stats and a spotlight
// line of host patter that rotates by one each time you come back to the title (the heaviest line first).
import {t} from '../../../lang/lang-api.ts';
import type {PassView, Records} from '../../../records/records-api.ts';
import {h, setHidden, setText} from '../../kit/ui-dom.ts';

let visits = 0; // title visits this page session

export class ContestantPass {
  readonly root: HTMLElement;
  private readonly doc: Document;
  private readonly records: Records;
  private readonly visit: number;
  private readonly name: HTMLElement;
  private readonly state: HTMLElement;
  private readonly stats: HTMLElement;
  private readonly kicker: HTMLElement;
  private readonly line: HTMLElement;
  private readonly meter: HTMLElement;
  private readonly fill: HTMLElement;

  constructor(doc: Document, records: Records) {
    this.doc = doc;
    this.records = records;
    this.visit = visits++;
    this.name = h(doc, 'b', {id: 'showPassName'});
    this.state = h(doc, 'span', {class: 'show-pass-state', id: 'showPassState'});
    this.stats = h(doc, 'div', {class: 'show-pass-stats', id: 'showPassStats'});
    this.kicker = h(doc, 'b');
    this.line = h(doc, 'span');
    this.fill = h(doc, 'i');
    this.meter = h(doc, 'div', {class: 'show-pass-meter', 'aria-hidden': 'true'}, this.fill);
    this.root = h(doc, 'section', {class: 'show-pass', id: 'showPass', 'aria-label': t('records.pass.aria')},
      h(doc, 'div', {class: 'show-pass-head'},
        h(doc, 'span', {class: 'show-pass-kicker', text: t('records.pass.kicker')}), this.name, this.state), this.stats,
      h(doc, 'div', {class: 'show-pass-spot', id: 'showPassSpot'}, this.kicker, this.line, this.meter));
    this.update();
  }

  update(): void {
    const v: PassView = this.records.pass(this.visit), d = this.doc;
    setText(this.name, v.name);
    setText(this.state, v.state);
    this.root.classList.toggle('pass-saved', v.saved);
    const cells = v.stats.map(t => h(d, 'div', {}, h(d, 'b', {text: t.value}), h(d, 'span', {text: t.label})));
    const sig = v.stats.map(t => `${t.label}=${t.value}`).join('|');
    if (this.stats.dataset.sig !== sig) { this.stats.dataset.sig = sig; this.stats.replaceChildren(...cells); }
    setText(this.kicker, v.spot.kicker);
    setText(this.line, v.spot.line);
    setHidden(this.meter, v.spot.meter === null);
    if (v.spot.meter !== null) this.fill.style.width = `${Math.max(3, Math.min(100, v.spot.meter))}%`;
  }
}
