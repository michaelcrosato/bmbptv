// Choose your contestant: three slots, each a saved contestant (play as them, or delete them after a question) or
// empty (create one), and the Veteran for testing. Choosing opens the contestant's hub. From the co-op lobby the
// choice goes back to the lobby, through the hub (its main button returns there).
import {money} from '../../../core/core-api.ts';
import type {ContestantRoster, RosterPick, SavedContestant} from '../../../persistence/persistence-api.ts';
import {dialogFrame} from '../../kit/dialog-frame.ts';
import {h, setAttr, setHidden, setText, uiButton} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance} from '../../ui-api.ts';
import {deleteContestant, selectPick} from '../contestants/contestant-model.ts';
import type {HubArgs} from '../hub/contestant-hub.ts';
import type {NamingArgs} from './contestant-naming.ts';
import './roster.css';

export interface SelectArgs { lobby?: boolean }    // opened from the co-op lobby
const NOT_SAVED = 'This browser could not save your contestants. Check that site storage is allowed.';

const shows = (n: number) => `${n} SHOW${n === 1 ? '' : 'S'}`;

// One slot: a saved contestant with PLAY and DELETE, or an empty slot with NEW CONTESTANT.
class SlotView {
  readonly root: HTMLElement;
  readonly play: HTMLButtonElement;
  readonly remove: HTMLButtonElement;
  readonly create: HTMLButtonElement;
  private readonly name: HTMLElement;
  private readonly facts: HTMLElement;
  private readonly badge: HTMLElement;

  constructor(doc: Document, i: number, on: {play(): void; remove(): void; create(): void}) {
    this.name = h(doc, 'b', {class: 'roster-name', id: `slotName${i}`});
    this.facts = h(doc, 'span', {class: 'roster-facts', id: `slotFacts${i}`});
    this.badge = h(doc, 'small', {class: 'roster-badge', text: 'SELECTED'});
    this.play = uiButton(doc, 'PLAY', on.play, {class: 'primary', id: `slotPlay${i}`});
    this.remove = uiButton(doc, 'DELETE', on.remove, {class: 'secondary roster-delete', id: `slotDelete${i}`});
    this.create = uiButton(doc, '+ NEW CONTESTANT', on.create, {class: 'secondary roster-create',
      id: `slotCreate${i}`});
    this.root = h(doc, 'section', {class: 'roster-slot', 'data-slot': i, 'aria-label': `Contestant slot ${i + 1}`},
      h(doc, 'small', {class: 'roster-kicker', text: `SLOT ${i + 1}`}), this.badge, this.name, this.facts,
      h(doc, 'div', {class: 'roster-actions'}, this.play, this.remove), this.create);
  }

  show(c: SavedContestant | null, selected: boolean): void {
    this.root.classList.toggle('empty', !c);
    this.root.classList.toggle('selected', selected);
    setHidden(this.badge, !selected);
    setText(this.name, c ? c.name : 'EMPTY SLOT');
    setText(this.facts, c ? `PRIZE MONEY ${money(c.money)} · ${shows(c.runs)}` : 'Create a contestant to play.');
    setText(this.play, c ? `PLAY AS ${c.name}` : 'PLAY');
    setAttr(this.play, 'aria-label', c ? `Play as ${c.name}` : null);
    setAttr(this.remove, 'aria-label', c ? `Delete ${c.name}` : null);
    setHidden(this.play, !c);
    setHidden(this.remove, !c);
    setHidden(this.create, !!c);
  }
}

function veteranCard(doc: Document, pick: () => void): {root: HTMLElement; button: HTMLButtonElement} {
  const button = uiButton(doc, 'VETERAN (TEST)', pick, {class: 'secondary', id: 'slotVeteran'});
  const root = h(doc, 'section', {class: 'roster-veteran', 'aria-label': 'Veteran contestant'},
    h(doc, 'p', {}, h(doc, 'b', {text: 'THE VETERAN · FOR TESTING'}),
      'Every upgrade, perk and Challenge Card unlocked, four guns. Banks no Prize Money.'), button);
  return {root, button};
}

export function contestantSelect(ctx: ScreenCtx, arg?: unknown): ScreenInstance {
  const {doc, actions, view} = ctx, lobby = !!(arg as SelectArgs | undefined)?.lobby;
  const back = () => (lobby ? ctx.pop() : actions.toTitle());
  const f = dialogFrame(doc, {id: 'contestants', eyebrow: 'BIG MONEY BIG PRIZES / CONTESTANTS',
    title: 'CHOOSE YOUR CONTESTANT', note: 'Prize Money from every show buys upgrades, perks and Challenge Cards.',
    width: 860, back, cls: 'roster-dlg'});
  const status = h(doc, 'p', {class: 'roster-status', id: 'rosterStatus', role: 'status', 'aria-live': 'polite'});
  const save = (r: ContestantRoster): boolean => {
    const ok = actions.saveContestants(r);
    setText(status, ok ? '' : NOT_SAVED);
    return ok;
  };
  // The hub of the contestant just chosen. From the lobby it replaces this screen, so its button goes back there.
  const proceed = () => {
    const hub: HubArgs = {lobby};
    if (lobby) ctx.pop();
    ctx.ui.open('hub', hub);
  };
  const choose = (pick: RosterPick) => { if (save(selectPick(view.contestants(), pick))) proceed(); };
  const slots = [0, 1, 2].map(i => new SlotView(doc, i, {
    play: () => choose(i),
    create: () => ctx.ui.open('naming', {slot: i, done: proceed} satisfies NamingArgs),
    remove: () => confirmDelete(i),
  }));
  const confirmDelete = (i: number) => {
    const c = view.contestants().slots[i];
    if (!c) return;
    ctx.ui.open('confirm', {eyebrow: 'CONTESTANTS', title: `DELETE ${c.name}?`, accept: 'Delete contestant',
      copy: `${c.name} leaves the show for good, with ${money(c.money)} Prize Money and every upgrade, perk and card.`,
      run: () => { save(deleteContestant(view.contestants(), i)); refresh(); slots[i]?.create.focus(); }});
  };
  const vet = veteranCard(doc, () => choose('veteran'));
  f.body.append(h(doc, 'div', {class: 'roster-slots'}, ...slots.map(s => s.root)), vet.root);
  f.footer.classList.add('roster-footer');
  f.footer.append(h(doc, 'p', {text: 'Contestants and their Prize Money are saved on this device.'}), status);
  let shown = '';
  // Follows the saved roster (a purchase in the hub, a new or deleted contestant) while this screen is on top.
  const refresh = () => {
    const r = view.contestants(), key = JSON.stringify(r);
    if (key === shown) return;
    shown = key;
    slots.forEach((s, i) => s.show(r.slots[i] ?? null, r.selected === i));
    vet.root.classList.toggle('selected', r.selected === 'veteran');
  };
  refresh();
  const first = () => {
    const sel = view.contestants().selected;
    const s = typeof sel === 'number' ? slots[sel] : null;
    return sel === 'veteran' ? vet.button : s && !s.play.hidden ? s.play :
      slots.find(x => !x.play.hidden)?.play ?? slots[0]?.create ?? null;
  };
  return {root: f.root, label: f.label, focus: first, back, tick: refresh, primary: () => first()?.click()};
}
