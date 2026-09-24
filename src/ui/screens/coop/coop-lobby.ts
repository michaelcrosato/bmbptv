// The co-op lobby: your name, then host a room or join one by its code; once in a room, the code to share, the four
// seats, your starting perk, and READY (guests) or START (the host, when everyone is ready). The status line says
// what is happening and why something failed. It follows the session about 12 times a second.
import {dialogFrame} from '../../kit/dialog-frame.ts';
import {h, setHidden, setText, uiButton} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance} from '../../ui-api.ts';
import {
  codeInput, connectionFields, copyButton, field, howItWorks, nameField, optionCard, perkHint, perkSelect, SeatRow,
  statusLine,
} from './coop-lobby-parts.ts';
import type {CoopLobbyControls, CoopLobbyState} from './coop-types.ts';
import './coop-screens.css';

interface RoomPanel {
  root: HTMLElement; code: HTMLElement; seats: SeatRow[]; perk: HTMLSelectElement; hint: HTMLElement;
  rule: HTMLElement; ready: HTMLButtonElement; start: HTMLButtonElement;
}

function roomPanel(doc: Document, c: CoopLobbyControls): RoomPanel {
  const code = h(doc, 'strong', {id: 'coopRoomCode', text: '--------'});
  const seats = [0, 1, 2, 3].map(pid => new SeatRow(doc, pid));
  const perk = perkSelect(doc, p => c.setPerk(p));
  const hint = h(doc, 'p', {class: 'dlg-small', id: 'coopPerkHint'});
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
    field(doc, 'coopPerk', 'YOUR STARTING PERK', perk), hint, rule, h(doc, 'div', {class: 'coop-go'}, ready, start));
  return {root, code, seats, perk, hint, rule, ready, start};
}

function refreshRoom(r: RoomPanel, s: CoopLobbyState): void {
  const host = s.role === 'host', seated = s.seats.some(x => x.you);
  setText(r.code, s.code || '--------');
  r.seats.forEach((row, pid) => row.show(s.seats.find(x => x.pid === pid)));
  if (r.perk.value !== s.perk && r.perk.ownerDocument.activeElement !== r.perk) r.perk.value = s.perk;
  r.perk.disabled = !seated || s.phase === 'running';
  setText(r.hint, perkHint(s.perk));
  setText(r.rule, host ? 'Choose your perk and wait for every friend to select Ready.'
    : 'Choose your perk, then Ready. Changing your perk cancels Ready.');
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
  const name = nameField(doc, first.name), net = connectionFields(doc);
  net.fill(first.connection);
  const code = codeInput(doc, () => join());
  code.value = first.lastCode;
  const host = () => controls.host(name.input.value, net.read());
  const join = () => controls.join(code.value, name.input.value, net.read());
  const hostButton = uiButton(doc, 'CREATE ROOM →', host, {class: 'primary', id: 'coopHost'});
  const joinButton = uiButton(doc, 'JOIN ROOM', join, {class: 'secondary', id: 'coopJoin'});
  const connect = h(doc, 'div', {class: 'coop-options', id: 'coopConnect'},
    optionCard(doc, 'HOST A GAME', 'Create a room and share its code with your friends.', hostButton),
    optionCard(doc, 'JOIN FRIENDS', 'Enter the room code shared by your host.',
      h(doc, 'div', {class: 'coop-join'}, field(doc, 'coopCode', 'ROOM CODE', code), joinButton)));
  const room = roomPanel(doc, controls), status = statusLine(doc);
  f.body.append(name.root, connect, room.root, howItWorks(doc), net.root);
  const leave = uiButton(doc, 'BACK', () => back(), {class: 'secondary', id: 'coopLeave'});
  f.footer.append(status.root, leave);
  const inRoom = (s: CoopLobbyState) => s.role !== 'none' && s.phase !== 'failed' && s.phase !== 'closed';
  const back = () => (inRoom(controls.state()) ? controls.leave() : ctx.pop());
  let seated = false;
  const refresh = () => {
    const s = controls.state(), busy = s.phase === 'connecting';
    if (inRoom(s) !== seated) entered(inRoom(s), s.role === 'host');
    setHidden(name.root, inRoom(s));
    setHidden(connect, inRoom(s));
    setHidden(room.root, !inRoom(s));
    hostButton.disabled = joinButton.disabled = busy;
    setText(leave, inRoom(s) ? 'LEAVE ROOM' : 'BACK');
    status.show(s.status || 'Host a show, or enter a friend\'s room code.', s.error);
    refreshRoom(room, s);
  };
  // Entering a room shows it from the top, with focus on what to do next; leaving returns to the name field. The
  // focus scrolls only as far as it must (a guest's READY sits under the seats), so who is in the room stays in view.
  const entered = (now: boolean, host: boolean) => {
    seated = now;
    net.root.open = false;
    f.body.scrollTop = 0;
    const next = !now ? name.input : host ? room.root.querySelector<HTMLElement>('#coopCopy') : room.ready;
    if (!f.root.isConnected) return;
    queueMicrotask(() => { next?.focus({preventScroll: true}); next?.scrollIntoView({block: 'nearest'}); });
  };
  refresh();
  return {root: f.root, label: f.label, focus: () => (inRoom(controls.state()) ? leave : name.input), back,
    tick: refresh, primary: () => (inRoom(controls.state()) ? undefined : host())};
}

