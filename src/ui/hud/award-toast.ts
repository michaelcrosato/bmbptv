// A short card over everything, in any mode: "ACHIEVEMENT UNLOCKED" and the award's name. It stays 4.5 seconds and
// is read out by the live region too.
import {h, setText} from '../kit/ui-dom.ts';

const TOAST_MS = 4500;

export class AwardToast {
  private readonly root: HTMLElement;
  private readonly title: HTMLElement;
  private readonly text: HTMLElement;
  private timer = 0;

  constructor(doc: Document) {
    this.title = h(doc, 'b');
    this.text = h(doc, 'span');
    this.root = h(doc, 'div', {class: 'award-toast', id: 'awardToast', 'aria-hidden': 'true'}, this.title, this.text);
    this.root.hidden = true;
    (doc.getElementById('stage') ?? doc.body).append(this.root);
  }

  show(title: string, text: string): void {
    setText(this.title, title);
    setText(this.text, text);
    this.root.hidden = false;
    const win = this.root.ownerDocument.defaultView;
    if (!win) return;
    win.clearTimeout(this.timer);
    this.timer = win.setTimeout(() => { this.root.hidden = true; }, TOAST_MS);
  }
}
