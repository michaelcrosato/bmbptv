// The co-op lobby: your contestant (Change contestant opens the contestant screens and comes back), then host a room
// or join one by its code; once in a room, the code to share, the four seats with their perks, the team's Challenge
// Cards, and READY (guests) or START (the host, when everyone is ready). The status line says what is happening and
// why something failed. It follows the session about 12 times a second.
import {dialogFrame} from '../../kit/dialog-frame.ts';
import {h, setHidden, setText, uiButton} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance} from '../../ui-api.ts';
import type {SelectArgs} from '../roster/contestant-select.ts';
import {
  codeInput, connectionFields, contestantField, copyButton, field, howItWorks, optionCard, SeatRow, statusLine,
  teamCardsText,
} from './coop-lobby-parts.ts';
import type {CoopLobbyControls, CoopLobbyState} from './coop-types.ts';
import './coop-screens.css';

interface RoomPanel {
  root: HTMLElement; code: HTMLElement; seats: SeatRow[]; cards: HTMLElement; rule: HTMLElement;
  ready: HTMLButtonElement; start: HTMLButtonElement;
}

function roomPanel(doc: Document, c: CoopLobbyControls): RoomPanel {
  const code = h(doc, 'strong', {id: 'coopRoomCode', text: '--------'});
  const seats = [0, 1, 2, 3].map(pid => new SeatRow(doc, pid));
  const cards = h(doc, 'p', {class: 'dlg-small coop-cards', id: 'coopCards'});
  const rule = h(doc, 'p', {class: 'dlg-small', id: 'coopRule'});
  const ready = uiButton(doc, 'READY', () => c.setReady(!c.state().ready), {class: 'primary', id: 'coopReady',
    'aria-pressed': 'false'});
  const start = uiButton(doc, 'START THE SHOW', () => c.start(), {class: 'primary', id: 'coopStart'});
  const root = h(doc, 'section', {class: 'coop-room', id: 'coopRoom', 'aria-label': 'Room'},
    h(doc, 'div', {class: 'coop-room-code'}, h(doc, 'span', {text: 'ROOM CODE'}), code,
      copyButton(doc, () => c.copyCode())),
    h(doc, 'ol', {class: 'coop-seats', id: 'coopSeats', 'aria-label': 'Players'}, ...seats.map(s => s.root)),
    h(doc, 'p', {class: 'coop-route dlg-small'}, h(doc, 'b', {text: 'PLAYTEST CIRCUIT'}),
      '9 normal levels, one route. Secret rooms open only when your team meets their requirements.'),
    cards, rule, h(doc, 'div', {class: 'coop-go'}, ready, start));
  return {root, code, seats, cards, rule, ready, start};
}

function refreshRoom(r: RoomPanel, s: CoopLobbyState): void {
  const host = s.role === 'host', seated = s.seats.some(x => x.you);
  setText(r.code, s.code || '--------');
  r.seats.forEach((row, pid) => row.show(s.seats.find(x => x.pid === pid)));
  setText(r.cards, teamCardsText(s.seats));
  setText(r.rule, host ? 'Wait for every friend to select Ready.'
    : 'Select Ready when your contestant is set. Changing your contestant cancels Ready.');
  setHidden(r.ready, host);
  r.ready.disabled = !seated || s.phase !== 'lobby';
  setText(r.ready, s.ready ? 'READY / CLICK TO CANCEL' : 'READY');
  r.ready.setAttribute('aria-pressed', String(s.ready));
  setHidden(r.start, !host);
  r.start.disabled = !s.canStart;
  setText(r.start, `START / ${s.seats.length} PLAYER${s.seats.length === 1 ? '' : 'S'}`);
}

export function coopLobbyScreen(ctx: ScreenCtx, controls: CoopLobbyControls): ScreenInstance {
  const {doc} = ctx, first = controls.state();
  const f = dialogFrame(doc, {id: 'coop', eyebrow: 'PLAY WITH FRIENDS / 2–4 PLAYERS', title: 'ONLINE CO-OP',
    note: 'Same crowd. Tougher enemies. Bring your friends to the show.', width: 760, cls: 'coop-dlg'});
  const me = contestantField(doc, () => ctx.ui.open('contestants', {lobby: true} satisfies SelectArgs));
  const net = connectionFields(doc);
  net.fill(first.connection);
  const code = codeInput(doc, () => join());
  code.value = first.lastCode;
  const chosen = () => controls.state().contestant !== '';
  const host = () => { if (chosen()) controls.host(net.read()); };
  const join = () => { if (chosen()) controls.join(code.value, net.read()); };
  const hostButton = uiButton(doc, 'CREATE ROOM →', host, {class: 'primary', id: 'coopHost'});
  const joinButton = uiButton(doc, 'JOIN ROOM', join, {class: 'secondary', id: 'coopJoin'});
  const connect = h(doc, 'div', {class: 'coop-options', id: 'coopConnect'},
    optionCard(doc, 'HOST A GAME', 'Create a room and share its code with your friends.', hostButton),
    optionCard(doc, 'JOIN FRIENDS', 'Enter the room code shared by your host.',
      h(doc, 'div', {class: 'coop-join'}, field(doc, 'coopCode', 'ROOM CODE', code), joinButton)));
  const room = roomPanel(doc, controls), status = statusLine(doc);
  f.body.append(me.root, connect, room.root, howItWorks(doc), net.root);
  const leave = uiButton(doc, 'BACK', () => back(), {class: 'secondary', id: 'coopLeave'});
  f.footer.append(status.root, leave);
  const inRoom = (s: CoopLobbyState) => s.role !== 'none' && s.phase !== 'failed' && s.phase !== 'closed';
  const back = () => (inRoom(controls.state()) ? controls.leave() : ctx.pop());
  let seated = false;
  const refresh = () => {
    const s = controls.state(), busy = s.phase === 'connecting';
    if (inRoom(s) !== seated) entered(inRoom(s), s.role === 'host');
    me.show(s.contestant, s.phase === 'running');
    setHidden(connect, inRoom(s));
    setHidden(room.root, !inRoom(s));
    hostButton.disabled = joinButton.disabled = busy || !s.contestant;
    setText(leave, inRoom(s) ? 'LEAVE ROOM' : 'BACK');
    status.show(s.status || (s.contestant ? 'Host a show, or enter a friend\'s room code.' :
      'Choose your contestant first.'), s.error);
    refreshRoom(room, s);
  };
  // Entering a room shows it from the top, with focus on what to do next; leaving returns to CREATE ROOM. The
  // focus scrolls only as far as it must (a guest's READY sits under the seats), so who is in the room stays in view.
  const entered = (now: boolean, host: boolean) => {
    seated = now;
    net.root.open = false;
    f.body.scrollTop = 0;
    const next = !now ? outside() : host ? room.root.querySelector<HTMLElement>('#coopCopy') : room.ready;
    if (!f.root.isConnected) return;
    queueMicrotask(() => { next?.focus({preventScroll: true}); next?.scrollIntoView({block: 'nearest'}); });
  };
  const outside = () => (chosen() ? hostButton : me.button);
  refresh();
  return {root: f.root, label: f.label, focus: () => (inRoom(controls.state()) ? leave : outside()), back,
    tick: refresh, primary: () => (inRoom(controls.state()) ? undefined : host())};
}

