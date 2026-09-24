// Building the page without markup strings: text always goes in through textContent (lint forbids innerHTML), so
// names from players or the network can never become markup.
import {ROOM_ICONS} from './room-icons.data.ts';

export type Kid = Node | string | null | undefined | false;
export type Props = Record<string, string | number | boolean | null | undefined>;

// h(doc, 'button', {class: 'primary', type: 'button', disabled: true}, 'START')
export function h<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, props: Props = {},
  ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = doc.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = String(v);
    else if (k === 'text') e.textContent = String(v);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const k of kids) if (k !== null && k !== undefined && k !== false) e.append(k);
  return e;
}

// A plain button (type=button) with a click handler.
export function uiButton(doc: Document, label: Kid | Kid[], onClick: () => void, props: Props = {}):
  HTMLButtonElement {
  const b = h(doc, 'button', {type: 'button', ...props}, ...(Array.isArray(label) ? label : [label]));
  b.addEventListener('click', onClick);
  return b;
}

// Writes text only when it changed, so a 12 Hz refresh does not churn the page.
export function setText(e: Element, text: string): void { if (e.textContent !== text) e.textContent = text; }
export function setHidden(e: HTMLElement, hidden: boolean): void { if (e.hidden !== hidden) e.hidden = hidden; }
export function setAttr(e: Element, name: string, value: string | null): void {
  if (value === null) { if (e.hasAttribute(name)) e.removeAttribute(name); } else if (e.getAttribute(name) !== value) {
    e.setAttribute(name, value);
  }
}

// A line-art room icon (48x48, stroked in currentColor). Secret rooms and unknown ids get the arrow.
export function roomIcon(doc: Document, id: string): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = doc.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 48 48');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', 'room-icon');
  for (const [tag, attrs] of ROOM_ICONS[id] ?? ROOM_ICONS.arrow ?? []) {
    const part = doc.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) part.setAttribute(k, v);
    svg.append(part);
  }
  return svg;
}

// Canvas art as an image, or null when the canvas cannot be read.
export function canvasImage(doc: Document, canvas: HTMLCanvasElement | undefined, cls: string): HTMLImageElement |
  null {
  if (!canvas) return null;
  try {
    return h(doc, 'img', {class: cls, src: canvas.toDataURL(), alt: '', draggable: 'false'});
  } catch { return null; }
}
