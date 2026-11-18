// PLAY TOGETHER (plan 6.1): two to four players on this screen. Each joins with their own device: a controller's
// Cross/A (the app hands this screen every controller's actions with its index), or Enter or Space for the keyboard
// and mouse, which play as one player (a mouse or a touch clicks "Join with keyboard and mouse"). A seat shows its
// player in the seat's colour, the device and the contestant: left and right on that player's own device (or the
// arrows on the card) go through the saved contestants nobody else plays, and the standard contestant. Circle/B (Esc
// for the keyboard) leaves the seat; with nobody seated it leaves the screen. Any seated player's Cross/Options (or
// Enter) starts the show once two are in.
import {SEAT_COLORS} from '../../../core/core-api.ts';
import {formatMoney, hasLine, t} from '../../../lang/lang-api.ts';
import type {ContestantRoster} from '../../../persistence/persistence-api.ts';
import {dialogFrame} from '../../kit/dialog-frame.ts';
import {h, setAttr, setHidden, setText, uiButton} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance, TogetherSeat, UiAction, UiView} from '../../ui-api.ts';
import {SEATS, TogetherSeats} from './together-model.ts';
import './together-screen.css';

export interface TogetherArgs { seats?: readonly TogetherSeat[] }

const ENTER = ['Enter', 'NumpadEnter'], LEFT = ['ArrowLeft', 'KeyA'], RIGHT = ['ArrowRight', 'KeyD'];

// A button's name on a controller of this make (the generic name when its make is unknown).
function padButton(view: UiView, action: 'confirm' | 'back', pad?: number): string {
  const style = pad === undefined ? 'generic' : view.padStyle?.(pad) ?? 'generic';
  const id = `control.${action}.pad_${style}`;
  return hasLine(id) ? t(id) : t(`control.${action}.pad`);
}

// The contestant a seat plays: a saved one's name and Prize Money, or the standard contestant.
function contestantText(r: ContestantRoster, slot: number | null): {name: string; facts: string} {
  const c = slot === null ? null : r.slots[slot];
  return c ? {name: c.name, facts: t('together.facts.saved', {money: formatMoney(c.money)})} :
    {name: t('together.contestant.standard'), facts: t('together.facts.standard')};
}

interface SeatActions { cycle(seat: number, dir: 1 | -1): void; leave(seat: number): void; joinKeys(): void }

// One seat's card. Built once; show() writes only what changed.
class SeatCard {
  readonly root: HTMLElement;
  readonly join: HTMLButtonElement;
  readonly next: HTMLButtonElement;
  private readonly device: HTMLElement;
  private readonly name: HTMLElement;
  private readonly facts: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly empty: HTMLElement;
  private readonly seated: HTMLElement;

  constructor(doc: Document, i: number, on: SeatActions) {
    const n = i + 1;
    this.device = h(doc, 'small', {class: 'together-device', id: `togetherDevice${i}`});
    this.name = h(doc, 'b', {class: 'together-name', id: `togetherName${i}`});
    this.facts = h(doc, 'span', {class: 'together-facts'});
    this.hint = h(doc, 'small', {class: 'together-hint'});
    const prev = uiButton(doc, '◀', () => on.cycle(i, -1), {class: 'secondary together-arrow', id: `togetherPrev${i}`,
      'aria-label': t('together.seat.prev')});
    this.next = uiButton(doc, '▶', () => on.cycle(i, 1), {class: 'secondary together-arrow', id: `togetherNext${i}`,
      'aria-label': t('together.seat.next')});
    const leave = uiButton(doc, t('together.seat.leave'), () => on.leave(i), {class: 'secondary together-leave',
      id: `togetherLeave${i}`});
    this.seated = h(doc, 'div', {class: 'together-seated'}, this.device,
      h(doc, 'div', {class: 'together-pick'}, prev, this.name, this.next), this.facts, this.hint, leave);
    this.empty = h(doc, 'p', {class: 'together-empty', id: `togetherEmpty${i}`});
    this.join = uiButton(doc, t('together.seat.join_keys'), () => on.joinKeys(), {class: 'secondary together-join',
      id: `togetherJoin${i}`});
    this.root = h(doc, 'section', {class: 'together-seat', 'data-seat': i, style: `--seat:${SEAT_COLORS[i]}`,
      'aria-label': t('together.seat.label', {n})}, h(doc, 'b', {class: 'together-tag', text: t('together.seat.tag',
      {n})}), this.seated, this.empty, this.join);
  }

  show(view: UiView, seat: TogetherSeat | undefined, r: ContestantRoster, joinKeys: boolean): void {
    this.root.classList.toggle('taken', !!seat);
    setHidden(this.seated, !seat);
    setHidden(this.empty, !!seat);
    setHidden(this.join, !joinKeys);
    if (!seat) { setText(this.empty, t('together.seat.empty', {pad: padButton(view, 'confirm')})); return; }
    const keys = seat.device === 'keys', c = contestantText(r, seat.slot);
    setText(this.device, keys ? t('together.device.keys') : t('together.device.pad', {n: (seat.device as number) + 1}));
    setText(this.name, c.name);
    setText(this.facts, c.facts);
    setText(this.hint, keys ? t('together.hint.keys', {change: t('together.change.keys'),
      back: t('control.back.keyboard')}) : t('together.hint.pad', {change: t('together.change.pad'),
      back: padButton(view, 'back', seat.device as number)}));
    setAttr(this.root, 'data-device', keys ? 'keys' : `pad${seat.device}`);
  }
}

export function togetherScreen(ctx: ScreenCtx, arg?: unknown): ScreenInstance {
  const {doc, actions, view} = ctx;
  const model = new TogetherSeats((arg as TogetherArgs | undefined)?.seats ?? []);
  const f = dialogFrame(doc, {id: 'together', eyebrow: t('together.eyebrow'), title: t('together.title'),
    note: t('together.note', {pad: padButton(view, 'confirm'), keys: t('control.confirm.keyboard')}), width: 940,
    back: () => leaveScreen(), cls: 'together-dlg'});
  const status = h(doc, 'p', {class: 'together-status', id: 'togetherStatus', role: 'status', 'aria-live': 'polite'});
  const start = uiButton(doc, t('together.start'), () => go(), {class: 'primary', id: 'togetherStart'});
  const cards = Array.from({length: SEATS.max}, (_, i) => new SeatCard(doc, i, {
    cycle: (seat, dir) => cycle(seat, dir), leave: seat => leave(model.seats()[seat]?.device),
    joinKeys: () => join('keys'),
  }));
  f.body.append(h(doc, 'div', {class: 'together-seats'}, ...cards.map(c => c.root)));
  f.footer.append(h(doc, 'div', {class: 'together-foot'}, status, h(doc, 'small', {class: 'together-start-hint',
    text: t('together.start_hint', {pad: padButton(view, 'confirm'), keys: t('control.confirm.keyboard')})})), start);

  const render = () => {
    const r = view.contestants(), seats = model.seats(), keysOut = model.seatOf('keys') < 0;
    cards.forEach((c, i) => c.show(view, seats[i], r, keysOut && i === seats.length));
    setText(status, model.ready() ? t('together.status.ready', {count: seats.length}) : t('together.status.more'));
    start.disabled = !model.ready();
    // A card's button that had focus may have just hidden: focus goes on to what comes next.
    const active = doc.activeElement;
    if (!(active instanceof HTMLElement) || !f.root.contains(active) || active.closest('[hidden]')) focusFirst();
  };
  // Start once it can; else the keyboard player's contestant, or the button that seats them.
  const firstFocus = (): HTMLElement | null => {
    const keys = model.seatOf('keys');
    const target = !start.disabled ? start : keys >= 0 ? cards[keys]?.next : cards[model.seats().length]?.join;
    return target && !target.closest('[hidden]') ? target : f.backButton;
  };
  const focusFirst = () => firstFocus()?.focus({preventScroll: true});
  const join = (device: TogetherSeat['device']) => {
    if (model.join(device, view.contestants()) < 0) return;
    actions.uiSound('click');
    render();
  };
  const leave = (device: TogetherSeat['device'] | undefined) => {
    if (device === undefined || !model.leave(device)) return;
    actions.uiSound('back');
    render();
  };
  const cycle = (seat: number, dir: 1 | -1) => {
    model.cycle(seat, dir, view.contestants());
    actions.uiSound('move');
    render();
  };
  const go = () => { if (model.ready()) actions.startTogether(model.seats()); };
  // Back to the title: one player again.
  const leaveScreen = () => { actions.closeTogether(); ctx.pop(); };
  // A controller's actions, by its index: every one of them belongs to this screen.
  const pad = (action: UiAction, i: number): boolean => {
    const seat = model.seatOf(i);
    if (action === 'confirm' && seat < 0) join(i);
    else if ((action === 'confirm' || action === 'pause') && seat >= 0) go();
    else if (action === 'back' && seat >= 0) leave(i);
    else if (action === 'back' && !model.seats().length) leaveScreen();
    else if ((action === 'left' || action === 'right') && seat >= 0) cycle(seat, action === 'left' ? -1 : 1);
    return true;
  };
  // The keyboard player: Enter or Space joins, then the arrows (or A and D) change the contestant and Enter starts.
  const key = (e: KeyboardEvent): boolean => {
    const seat = model.seatOf('keys');
    if (seat < 0 && (ENTER.includes(e.code) || e.code === 'Space')) { join('keys'); return true; }
    if (seat >= 0 && ENTER.includes(e.code) && model.ready()) { go(); return true; }
    const dir = LEFT.includes(e.code) ? -1 : RIGHT.includes(e.code) ? 1 : 0;
    if (seat >= 0 && dir) { cycle(seat, dir); return true; }
    return false;
  };
  // Esc: the keyboard player leaves their seat; with nobody seated, the screen closes.
  const back = () => {
    if (model.seatOf('keys') >= 0) leave('keys');
    else if (!model.seats().length) leaveScreen();
  };
  render();
  return {
    root: f.root, label: f.label, focus: firstFocus, key, pad, primary: go, back,
    tick: () => { if (model.check(view.pads?.() ?? [], view.contestants())) render(); },
  };
}
