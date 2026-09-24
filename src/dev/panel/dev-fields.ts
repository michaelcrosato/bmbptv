// Setting rows and groups, generated from declarations: a number field with its unit, a switch or a choice list, the
// "when it applies" tag, help text, a changed marker and a per-setting reset.
import type {TuningDecl, TuningValue} from '../../tuning/tuning-api.ts';
import {devButton, devEl} from './dev-dom.ts';
import type {DevGroup} from '../model/dev-schema.ts';
import {DEV_TEXT} from '../dev-text.data.ts';

export interface FieldHost {
  value(key: string): TuningValue;
  changed(key: string): boolean;
  set(d: TuningDecl, raw: unknown): void;       // strict; the host reports errors and re-renders
  reset(keys: readonly string[], title: string): void;
  groupToggled(id: string, open: boolean): void;
}

const fieldId = (key: string) => `dev-f-${key.replace(/[^\w-]/g, '_')}`;
const shown = (d: TuningDecl, v: TuningValue) => d.type === 'select' ? d.options[String(v)] ?? String(v) :
  d.type === 'check' ? (v ? 'on' : 'off') : `${v}${d.unit ? ` ${d.unit}` : ''}`;

function input(doc: Document, d: TuningDecl, v: TuningValue, host: FieldHost): HTMLElement {
  const id = fieldId(d.key);
  if (d.type === 'check') {
    const c = devEl(doc, 'input', {id, type: 'checkbox', role: 'switch'}) as HTMLInputElement;
    c.checked = v === true;
    c.addEventListener('change', () => host.set(d, c.checked));
    return c;
  }
  if (d.type === 'select') {
    const s = devEl(doc, 'select', {id}) as HTMLSelectElement;
    for (const [value, label] of Object.entries(d.options)) s.append(new Option(label, value));
    s.value = String(v);
    s.addEventListener('change', () => host.set(d, s.value));
    return s;
  }
  const n = devEl(doc, 'input', {id, type: 'number', inputmode: 'decimal', min: String(d.min), max: String(d.max),
    step: String(d.step ?? 'any')}) as HTMLInputElement;
  n.value = String(v);
  n.addEventListener('change', () => host.set(d, n.value.trim() === '' ? Number.NaN : Number(n.value)));
  n.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    n.blur();                                         // commits; the row is then drawn again
    (doc.getElementById(id) as HTMLElement | null)?.focus();
  });
  return n;
}

// One setting: its label, the "when it applies" tag and the help text (both read out with the control), the control
// with its unit, and a reset button when the value differs from its default.
export function fieldRow(doc: Document, d: TuningDecl, host: FieldHost, context = ''): HTMLElement {
  const v = host.value(d.key), changed = host.changed(d.key), id = fieldId(d.key);
  const when = devEl(doc, 'span', {class: 'dev-when', id: `${id}-when`}, d.when || DEV_TEXT.live);
  const label = devEl(doc, 'span', {class: 'dev-label'}, devEl(doc, 'label', {for: id}, d.label), when);
  const control = input(doc, d, v, host);
  const box = devEl(doc, 'span', {class: 'dev-control'}, control,
    d.type === 'num' && d.unit ? devEl(doc, 'span', {class: 'dev-unit', 'aria-hidden': 'true'}, d.unit) : null);
  if (changed) {
    box.append(devButton(doc, '↺', () => host.reset([d.key], d.label), {class: 'dev-reset-one', 'data-refocus': id,
      'aria-label': `Reset ${d.label} to ${shown(d, d.def)}`, title: `Default: ${shown(d, d.def)}`}));
  }
  const range = d.type === 'num' ? `${d.min}–${d.max}${d.unit ? ` ${d.unit}` : ''}` : '';
  const help = [context, d.help ?? '', range && `Range ${range}. Default ${shown(d, d.def)}.`].filter(Boolean)
    .join(' ');
  control.setAttribute('aria-describedby', help ? `${id}-when ${id}-help` : `${id}-when`);
  return devEl(doc, 'div', {class: changed ? 'dev-field changed' : 'dev-field', 'data-key': d.key}, label, box,
    help ? devEl(doc, 'p', {class: 'dev-help', id: `${id}-help`}, help) : null);
}

export function groupBox(doc: Document, g: DevGroup, host: FieldHost, open: boolean): HTMLElement {
  const changed = g.fields.filter(f => host.changed(f.key)).length;
  const summary = devEl(doc, 'summary', {}, g.title, changed ? devEl(doc, 'span', {class: 'dev-count'},
    `${changed} changed`) : null);
  const details = devEl(doc, 'details', {class: 'dev-group', 'data-group': g.id}, summary,
    g.note ? devEl(doc, 'p', {class: 'dev-note'}, g.note) : null, ...g.fields.map(f => fieldRow(doc, f, host)),
    devButton(doc, DEV_TEXT.resetGroup, () => host.reset(g.fields.map(f => f.key), g.title), {class: 'dev-link',
      'data-reset-group': g.id, 'aria-label': `${DEV_TEXT.resetGroup}: ${g.title}`}));
  (details as HTMLDetailsElement).open = open;
  details.addEventListener('toggle', () => host.groupToggled(g.id, (details as HTMLDetailsElement).open));
  return details;
}
