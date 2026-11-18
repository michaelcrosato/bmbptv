// The HUD's arena view button (Z): it names the view it switches to, so its label says what it does rather than
// being a toggle. The corners point in while the whole arena shows, out in the close view.
import {t, upper} from '../../lang/lang-api.ts';
import {h, setAttr, setText, uiButton} from '../kit/ui-dom.ts';

// Each view's button: the lines naming the view it switches to, and its icon.
const VIEWS = {
  all: {text: 'hud.view.near', tip: 'hud.view.near_tip', aria: 'hud.view.near_spoken',
    path: 'M8 3v5H3M16 3v5h5M8 21v-5H3M16 21v-5h5'},
  near: {text: 'hud.view.all', tip: 'hud.view.all_tip', aria: 'hud.view.all_spoken',
    path: 'M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5'},
};

export class ArenaViewButton {
  readonly el: HTMLButtonElement;
  private readonly path: SVGPathElement;
  private readonly text: HTMLElement;

  constructor(doc: Document, toggle: () => void) {
    const ns = 'http://www.w3.org/2000/svg', svg = doc.createElementNS(ns, 'svg');
    this.path = doc.createElementNS(ns, 'path');
    for (const [k, v] of Object.entries({viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false',
      class: 'hud-view-icon'})) svg.setAttribute(k, v);
    svg.append(this.path);
    this.text = h(doc, 'span', {class: 'hud-view-text'});
    this.el = uiButton(doc, [svg, this.text], toggle, {id: 'arenaView', class: 'hud-btn hud-view'});
  }

  show(mode: 'all' | 'near'): void {
    const v = VIEWS[mode];
    if (this.el.dataset.view === mode) return;
    this.el.dataset.view = mode;
    setText(this.text, upper(t(v.text)));
    this.el.title = t(v.tip);
    setAttr(this.el, 'aria-label', t(v.aria));
    this.path.setAttribute('d', v.path);
  }
}
