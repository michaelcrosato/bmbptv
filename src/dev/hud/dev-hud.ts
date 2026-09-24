// Dev Mode's on-screen layer during a test: the DEV TEST badge, the inspect bar (stats toggle, next map, tour
// progress), the live diagnostics panel and the paused-test dock (step one frame or one second, speed, resume).
import type {World} from '../../sim/sim-api.ts';
import type {DiagSection} from './dev-diag.ts';
import {devButton, devEl, devSelect, devShield} from '../panel/dev-dom.ts';
import {DEV_TEXT} from '../dev-text.data.ts';

export interface HudHost {
  openPanel(): void;
  toggleStats(): void;
  nextMap(): void;
  step(n: number): void;
  resume(): void;
  saveSession(): void;
  setSpeed(v: number): void;
}

export interface DevHudView {
  visible: boolean;                  // a local test is running (or paused) and no rule card or walk-on holds it
  stepping: boolean;
  stats: boolean;
  world: World | null;
  sections: DiagSection[];
  tour: string;                      // tour progress, or '' outside a tour
  finishNext: boolean;
  dock: string;
  speed: number;
  position: string;
  size: string;
}

const SPEEDS: readonly (readonly [string, string])[] = [['0.25', '0.25×'], ['0.5', '0.5×'], ['1', '1×'], ['2', '2×'],
  ['3', '3×'], ['4', '4×']];

export class DevHud {
  private readonly doc: Document;
  private readonly badge: HTMLButtonElement;
  private readonly bar: HTMLElement;
  private readonly statsButton: HTMLButtonElement;
  private readonly nextButton: HTMLButtonElement;
  private readonly tourLabel: HTMLElement;
  private readonly diag: HTMLElement;
  private readonly dock: HTMLElement;
  private readonly dockLine: HTMLElement;
  private readonly speed: HTMLSelectElement;
  private diagKey = '';

  constructor(doc: Document, parent: HTMLElement, t: HudHost) {
    this.doc = doc;
    this.badge = devButton(doc, DEV_TEXT.badge, () => t.openPanel(), {class: 'dev-badge', hidden: ''});
    this.statsButton = devButton(doc, DEV_TEXT.statsOff, () => t.toggleStats(), {'aria-pressed': 'false'});
    this.nextButton = devButton(doc, DEV_TEXT.nextMap, () => t.nextMap(), {hidden: ''});
    this.tourLabel = devEl(doc, 'span', {class: 'dev-tour'});
    this.bar = devEl(doc, 'div', {class: 'dev-bar', hidden: ''}, this.statsButton, this.nextButton, this.tourLabel);
    // Scrollable by keyboard too, so long sections can be read without a mouse.
    this.diag = devEl(doc, 'section', {class: 'dev-diag', 'aria-label': DEV_TEXT.diagLabel, tabindex: '0',
      hidden: ''});
    this.dockLine = devEl(doc, 'p', {class: 'dev-note'});
    this.speed = devSelect(doc, SPEEDS, '1', {'aria-label': DEV_TEXT.speed});
    this.speed.addEventListener('change', () => t.setSpeed(Number(this.speed.value)));
    this.dock = devEl(doc, 'div', {class: 'dev-dock', role: 'group', 'aria-label': DEV_TEXT.dockLabel, hidden: ''},
      devEl(doc, 'h3', {}, DEV_TEXT.dockTitle), this.dockLine, devEl(doc, 'div', {class: 'dev-actions'},
        devButton(doc, DEV_TEXT.step1, () => t.step(1), {'data-dock': 'step1'}),
        devButton(doc, DEV_TEXT.step60, () => t.step(60), {'data-dock': 'step60'}), this.speed,
        devButton(doc, DEV_TEXT.dockResume, () => t.resume(), {'data-dock': 'resume', class: 'dev-primary'}),
        devButton(doc, DEV_TEXT.dockPanel, () => t.openPanel(), {'data-dock': 'panel'}),
        devButton(doc, DEV_TEXT.saveSession, () => t.saveSession(), {'data-dock': 'session'})));
    const strip = devEl(doc, 'div', {class: 'dev-strip'}, this.badge, this.bar);
    const layer = devEl(doc, 'div', {class: 'dev-layer', id: 'dmLayer'}, strip, this.diag, this.dock);
    for (const el of [this.badge, this.bar, this.diag, this.dock]) devShield(el);
    // During play a mouse click on the bar hands focus back to the arena, so Space and Enter keep playing the game
    // rather than pressing that button again. Keyboard presses keep focus where it is.
    const arena = () => doc.getElementById('game') as HTMLElement | null;
    for (const el of [this.statsButton, this.nextButton]) {
      el.addEventListener('click', e => { if (e.detail > 0 && !this.dock.offsetParent) arena()?.focus(); });
    }
    parent.append(layer);
  }

  update(v: DevHudView): void {
    this.badge.hidden = !v.world || v.world.config.kind !== 'dev';
    this.badge.textContent = DEV_TEXT.badge + (v.stepping ? DEV_TEXT.badgePaused : '');
    this.badge.setAttribute('aria-label', this.badge.textContent + DEV_TEXT.badgeLabel);
    this.bar.hidden = !v.visible;
    this.dock.hidden = !v.stepping;
    this.statsButton.textContent = `${v.stats ? DEV_TEXT.statsOn : DEV_TEXT.statsOff} · \``;
    this.statsButton.setAttribute('aria-pressed', String(v.stats));
    this.nextButton.hidden = !v.tour;
    this.nextButton.textContent = v.finishNext ? DEV_TEXT.finishTour : DEV_TEXT.nextMap;
    this.tourLabel.textContent = v.tour;
    this.dockLine.textContent = v.dock;
    if (this.doc.activeElement !== this.speed) this.showSpeed(v.speed);
    this.diag.hidden = !v.visible || !v.stats;
    this.diag.dataset.position = v.position;
    this.diag.dataset.size = v.size;
    if (!this.diag.hidden) this.renderDiag(v.sections);
  }

  private renderDiag(sections: DiagSection[]): void {
    const key = JSON.stringify(sections);
    if (key === this.diagKey) return;
    this.diagKey = key;
    const doc = this.doc;
    if (!sections.length) { this.diag.replaceChildren(devEl(doc, 'p', {}, DEV_TEXT.diagEmpty)); return; }
    this.diag.replaceChildren(...sections.map(s => devEl(doc, 'div', {class: 'dev-diag-sec', 'data-sec': s.id},
      devEl(doc, 'h4', {}, s.title), devEl(doc, 'dl', {}, ...s.rows.flatMap(([k, val]) => [devEl(doc, 'dt', {}, k),
        devEl(doc, 'dd', {}, val)])))));
  }

  // The speed list offers common steps; a value set in the panel between them is added so the list shows it.
  private showSpeed(speed: number): void {
    const value = String(speed);
    if (![...this.speed.options].some(o => o.value === value)) this.speed.append(new Option(`${value}×`, value));
    this.speed.value = value;
  }

  focusDock(): void { this.dock.querySelector<HTMLElement>('[data-dock="step1"]')?.focus(); }
  // Whether an element is one of Dev Mode's on-screen controls (bar, diagnostics, dock).
  contains(el: Element | null): boolean {
    return !!el && [this.dock, this.bar, this.diag, this.badge].some(part => part.contains(el));
  }
  // The on-screen controls keyboard focus can visit while a test is paused, in page order.
  focusables(): HTMLElement[] {
    return [this.badge, ...this.bar.querySelectorAll<HTMLElement>('button'), this.diag,
      ...this.dock.querySelectorAll<HTMLElement>('button, select')]
      .filter(el => !el.hidden && el.offsetParent !== null);
  }
}
