// Small page helpers for Dev Mode. Text is always set as text, never as markup.

type Kid = Node | string | null | undefined | false;

export function devEl(doc: Document, tag: string, attrs: Record<string, string> = {}, ...kids: Kid[]): HTMLElement {
  const e = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  for (const k of kids) if (k) e.append(k);
  return e;
}

export function devButton(doc: Document, label: string, onClick: () => void, attrs: Record<string, string> = {}):
  HTMLButtonElement {
  const b = devEl(doc, 'button', {type: 'button', ...attrs}, label) as HTMLButtonElement;
  b.addEventListener('click', onClick);
  return b;
}

export function devSelect(doc: Document, options: readonly (readonly [string, string])[], value: string,
  attrs: Record<string, string> = {}): HTMLSelectElement {
  const s = devEl(doc, 'select', attrs) as HTMLSelectElement;
  for (const [v, label] of options) s.append(new Option(label, v, false, v === value));
  s.value = value;
  return s;
}

// A labelled control inside a tool box.
export function devLabelled(doc: Document, text: string, control: HTMLElement, id: string): HTMLElement {
  control.id = id;
  return devEl(doc, 'span', {class: 'dev-pick'}, devEl(doc, 'label', {for: id}, text), control);
}

export function devBox(doc: Document, title: string, note: string, ...kids: Kid[]): HTMLElement {
  const noteEl = note ? devEl(doc, 'p', {class: 'dev-note'}, note) : null;
  return devEl(doc, 'section', {class: 'dev-box'}, devEl(doc, 'h3', {}, title), noteEl, ...kids);
}

// Save text as a file through the browser's download.
export function devDownload(doc: Document, win: Window, name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], {type: 'application/json'}));
  const a = devEl(doc, 'a', {href: url, download: name, hidden: ''});
  doc.body.append(a);
  a.click();
  a.remove();
  win.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Keep taps and clicks on Dev Mode's on-screen controls away from the game underneath.
export function devShield(e: HTMLElement): void {
  for (const type of ['pointerdown', 'pointerup', 'mousedown', 'touchstart', 'wheel']) {
    e.addEventListener(type, ev => ev.stopPropagation(), {passive: true});
  }
}
