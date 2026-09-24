// The HUD's arena view button (Z): it names the view it switches to, so its label says what it does rather than
// being a toggle. The corners point in while the whole arena shows, out in the close view.
import {h, setAttr, setText, uiButton} from '../kit/ui-dom.ts';

const VIEWS = {
  all: {text: 'NEAR', title: 'Close view (Z)', aria: 'Full arena view. Switch to close view.',
    path: 'M8 3v5H3M16 3v5h5M8 21v-5H3M16 21v-5h5'},
  near: {text: 'ALL', title: 'Full arena (Z)', aria: 'Close view. Show the full arena.',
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
    setText(this.text, v.text);
    this.el.title = v.title;
    setAttr(this.el, 'aria-label', v.aria);
    this.path.setAttribute('d', v.path);
  }
}
