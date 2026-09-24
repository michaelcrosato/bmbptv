// Building the editor's page without markup strings: room names and file contents only ever reach the page as text.

export type EditorKid = Node | string | null | undefined | false;
export type EditorProps = Record<string, string | number | boolean | null | undefined>;

export function edEl<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, props: EditorProps = {},
  ...kids: EditorKid[]): HTMLElementTagNameMap[K] {
  const e = doc.createElement(tag);
  setProps(e, props);
  for (const k of kids) if (k !== null && k !== undefined && k !== false) e.append(k);
  return e;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
export function edSvg(doc: Document, tag: string, props: EditorProps = {}, ...kids: EditorKid[]): SVGElement {
  const e = doc.createElementNS(SVG_NS, tag) as SVGElement;
  setProps(e, props);
  for (const k of kids) if (k !== null && k !== undefined && k !== false) e.append(k);
  return e;
}

function setProps(e: Element, props: EditorProps): void {
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'text') e.textContent = String(v);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
}

export function edButton(doc: Document, label: string, props: EditorProps = {}): HTMLButtonElement {
  return edEl(doc, 'button', {type: 'button', ...props}, label);
}

export function edOptions(doc: Document, choices: Record<string, string>, selected: string): HTMLOptionElement[] {
  return Object.entries(choices).map(([value, label]) => {
    const o = edEl(doc, 'option', {value}, label);
    o.selected = value === selected;
    return o;
  });
}

export function edText(e: Element | null, text: string): void {
  if (e && e.textContent !== text) e.textContent = text;
}

// A stable element id for a room field path, so focus survives a re-render.
export function edFieldId(path: string): string { return `re-${path.replaceAll('.', '-')}`; }

export function edById<T extends HTMLElement>(root: ParentNode, id: string): T | null {
  return root.querySelector<T>(`#${CSS.escape(id)}`);
}
