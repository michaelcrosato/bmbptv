// The shared dialog: a fixed header (eyebrow, heading, note, Back), one scrolling body and a fixed footer. Tabs sit
// between the header and the body. Every screen but the title uses it, in the show's blue, pink and gold.
import {t} from '../../lang/lang-api.ts';
import {h, uiButton, type Kid} from './ui-dom.ts';

export interface FrameOptions {
  id: string;                 // screen id: the heading gets `<id>Heading`
  eyebrow: string;
  title: string;
  note?: string;
  back?: () => void;          // shows "← Back" in the header
  width?: number;             // px, the design width (the dialog shrinks on small screens)
  accent?: string;            // the top border colour (a room's colour)
  cls?: string;
}

export interface FrameParts {
  root: HTMLElement; header: HTMLElement; body: HTMLElement; footer: HTMLElement;
  heading: HTMLElement; note: HTMLElement; eyebrow: HTMLElement; backButton: HTMLButtonElement | null;
  label: string;
}

export function dialogFrame(doc: Document, o: FrameOptions): FrameParts {
  const label = `${o.id}Heading`;
  const eyebrow = h(doc, 'p', {class: 'dlg-eyebrow', text: o.eyebrow});
  const heading = h(doc, 'h2', {id: label, text: o.title});
  const note = h(doc, 'p', {class: 'dlg-note', text: o.note ?? ''});
  note.hidden = !o.note;
  const backButton = o.back ? uiButton(doc, t('menu.back'), o.back,
    {class: 'secondary dlg-back', 'aria-label': t('menu.back_spoken')}) :
    null;
  const header = h(doc, 'header', {class: 'dlg-header'}, h(doc, 'div', {}, eyebrow, heading, note), backButton);
  const body = h(doc, 'div', {class: 'dlg-body'});
  const footer = h(doc, 'footer', {class: 'dlg-footer'});
  const root = h(doc, 'article', {class: `dlg ${o.cls ?? ''}`.trim(), 'data-screen': o.id}, header, body, footer);
  if (o.width) root.style.setProperty('--dlg-w', `${o.width}px`);
  if (o.accent) root.style.setProperty('--accent', o.accent);
  return {root, header, body, footer, heading, note, eyebrow, backButton, label};
}

export interface TabItem { id: string; label: string; panel: HTMLElement }
export interface Tabs { nav: HTMLElement; select(i: number): void; selected(): number }

// A tablist with roving focus: ←/→ cycle (wrapping), Home and End jump. The body scrolls back to the top on a change.
// `initial` is selected without calling onSelect.
export function menuTabs(doc: Document, items: readonly TabItem[], label: string, body: HTMLElement,
  onSelect?: (i: number) => void, initial = 0): Tabs {
  const nav = h(doc, 'nav', {class: 'dlg-tabs', role: 'tablist', 'aria-label': label});
  let current = 0;
  const buttons = items.map((it, i) => {
    it.panel.id = it.id;
    it.panel.setAttribute('role', 'tabpanel');
    it.panel.setAttribute('aria-labelledby', `${it.id}Tab`);
    const b = uiButton(doc, it.label, () => select(i), {id: `${it.id}Tab`, role: 'tab', 'aria-controls': it.id});
    b.addEventListener('keydown', e => tabKey(e, i));
    nav.append(b);
    return b;
  });
  function select(i: number, quiet = false): void {
    current = i;
    buttons.forEach((b, j) => {
      b.setAttribute('aria-selected', String(i === j));
      b.tabIndex = i === j ? 0 : -1;
      (items[j] as TabItem).panel.hidden = i !== j;
    });
    body.scrollTop = 0;
    if (!quiet) onSelect?.(i);
  }
  function tabKey(e: KeyboardEvent, i: number): void {
    const n = buttons.length;
    const to = e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'ArrowRight' ? (i + 1) % n :
      e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    e.stopPropagation();
    select(to);
    buttons[to]?.focus();
  }
  select(Math.max(0, Math.min(items.length - 1, initial)), true);
  return {nav, select, selected: () => current};
}

// A <details> block in the dialog style.
export function menuDetails(doc: Document, summary: string, ...kids: Kid[]): HTMLDetailsElement {
  return h(doc, 'details', {class: 'dlg-details'}, h(doc, 'summary', {text: summary}), ...kids);
}

// A two-column term list (controls, stats).
export function termList(doc: Document, rows: readonly (readonly [string, string])[], cls = 'dlg-terms'): HTMLElement {
  const dl = h(doc, 'dl', {class: cls});
  for (const [term, text] of rows) {
    const dd = h(doc, 'dd');
    text.split('\n').forEach((line, i) => { if (i) dd.append(h(doc, 'br')); dd.append(line); });
    dl.append(h(doc, 'dt', {text: term}), dd);
  }
  return dl;
}
