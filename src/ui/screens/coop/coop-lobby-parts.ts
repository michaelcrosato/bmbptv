// The pieces of the co-op lobby: your contestant, the host and join cards, the four seats, the team's Challenge Cards,
// how co-op works, and the advanced connection settings.
import {CARDS, PERKS, type CardId} from '../../../sim/sim-api.ts';
import {menuDetails} from '../../kit/dialog-frame.ts';
import {h, setAttr, setHidden, setText, uiButton} from '../../kit/ui-dom.ts';
import type {CoopConnection, CoopSeat} from './coop-types.ts';

export const PLAYER_COLORS = ['#6ef1d2', '#ff91ba', '#9fbdff', '#ffd766'];

export function field(doc: Document, id: string, label: string, input: HTMLInputElement | HTMLSelectElement,
  hint = ''): HTMLElement {
  input.id = id;
  const help = hint ? h(doc, 'p', {class: 'dlg-small', id: `${id}Hint`, text: hint}) : null;
  if (help) input.setAttribute('aria-describedby', help.id);
  return h(doc, 'div', {class: 'coop-field'}, h(doc, 'label', {for: id, text: label}), input, help);
}

// Your contestant: the name your teammates see, with its perks, upgrades and card, and the button to change it.
export function contestantField(doc: Document, change: () => void):
  {root: HTMLElement; button: HTMLButtonElement; show(name: string, locked: boolean): void} {
  const name = h(doc, 'b', {class: 'coop-contestant-name', id: 'coopContestant'});
  const button = uiButton(doc, 'Change contestant', change, {class: 'secondary', id: 'coopChange',
    'aria-haspopup': 'dialog'});
  const hint = h(doc, 'p', {class: 'dlg-small', id: 'coopContestantHint'});
  const root = h(doc, 'section', {class: 'coop-contestant', 'aria-label': 'Your contestant'},
    h(doc, 'div', {}, h(doc, 'span', {class: 'coop-contestant-label', text: 'YOUR CONTESTANT'}), name, hint), button);
  return {root, button, show: (text, locked) => {
    setText(name, text || 'NOT CHOSEN YET');
    setText(hint, text ? 'Teammates see this name. Your perks, upgrades and Challenge Card come along.' :
      'Choose a contestant to host or join a show.');
    setText(button, text ? 'Change contestant' : 'Choose contestant');
    button.disabled = locked;
  }};
}

// Upper case letters and digits only, eight at most, while typing.
export function codeInput(doc: Document, onEnter: () => void): HTMLInputElement {
  const input = h(doc, 'input', {maxlength: 16, placeholder: 'XXXXXXXX', autocomplete: 'off',
    autocapitalize: 'characters', spellcheck: 'false', inputmode: 'text'});
  input.addEventListener('input', () => {
    const clean = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (clean !== input.value) input.value = clean;
  });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); onEnter(); } });
  return input;
}

export function optionCard(doc: Document, title: string, text: string, ...kids: (Node | null)[]): HTMLElement {
  return h(doc, 'section', {class: 'coop-option'}, h(doc, 'h3', {text: title}), h(doc, 'p', {text}), ...kids);
}

// One seat of four: colour, P1..P4, name, equipped perks, and HOST / READY / NOT READY, or OPEN SLOT.
export class SeatRow {
  readonly root: HTMLElement;
  private readonly name: HTMLElement;
  private readonly perk: HTMLElement;
  private readonly state: HTMLElement;
  private readonly ping: HTMLElement;

  constructor(doc: Document, pid: number) {
    this.name = h(doc, 'span', {class: 'coop-seat-name'});
    this.perk = h(doc, 'span', {class: 'coop-seat-perk'});
    this.state = h(doc, 'b', {class: 'coop-seat-state'});
    this.ping = h(doc, 'span', {class: 'coop-seat-ping'});
    this.root = h(doc, 'li', {class: 'coop-seat', 'data-pid': pid},
      h(doc, 'span', {class: 'coop-swatch', 'aria-hidden': 'true', style: `background:${PLAYER_COLORS[pid]}`}),
      h(doc, 'b', {class: 'coop-seat-id', text: `P${pid + 1}`}), this.name, this.perk, this.ping, this.state);
  }

  show(seat: CoopSeat | undefined): void {
    this.root.classList.toggle('open', !seat);
    setText(this.name, seat ? `${seat.name}${seat.you ? ' (you)' : ''}` : '');
    const perks = seat?.perks.map(id => PERKS[id].name).join(' · ') ?? '';
    setText(this.perk, !seat ? '' : perks || 'NO PERKS');
    setAttr(this.perk, 'title', perks || null);
    setText(this.ping, seat && seat.ping >= 0 ? `${seat.ping} ms` : '');
    setText(this.state, !seat ? 'OPEN SLOT' : seat.host ? 'HOST' : seat.ready ? 'READY' : 'NOT READY');
    this.state.classList.toggle('ready', !!seat && (seat.host || seat.ready));
  }
}

// The Challenge Cards the team plays with: every player's card, each once.
export function teamCardsText(seats: readonly CoopSeat[]): string {
  const names = [...new Set(seats.flatMap(s => s.cards))].filter(id => Object.hasOwn(CARDS, id))
    .map(id => CARDS[id as CardId].name);
  return names.length ? `CHALLENGE CARDS IN PLAY: ${names.join(' · ')}` : 'NO CHALLENGE CARDS IN PLAY';
}

export function howItWorks(doc: Document): HTMLElement {
  const cells = ['PLAYERS', '1', '2', '3', '4', 'ENEMY HP', '1×', '2×', '3×', '4×'];
  return menuDetails(doc, 'How co-op works',
    h(doc, 'div', {class: 'coop-scale', role: 'table', 'aria-label': 'Enemy health by team size'},
      ...cells.map(c => h(doc, /\d|×/.test(c) ? 'b' : 'span', {role: 'cell', text: c}))),
    h(doc, 'p', {text: 'Each contestant brings their own HP, guns, perks and upgrades. A Challenge Card changes the ' +
      'show for the whole team. Shared cash. Each contestant chooses their own sponsor bonuses. Players cannot hurt ' +
      'each other. A downed teammate gets back up when someone stands over them. Everyone still standing must ' +
      'use the same exit.'}),
    h(doc, 'p', {text: 'The host runs the game. Keep the host tab open. Only the host can pause the team. ' +
      'If your connection drops, open the game in the same tab again and rejoin with the same code: your seat ' +
      'is kept. Online play needs an internet connection. Solo play still works offline.'}));
}

export interface ConnectionFields { root: HTMLDetailsElement; read(): CoopConnection; fill(c: CoopConnection): void }

export function connectionFields(doc: Document): ConnectionFields {
  const signal = h(doc, 'input', {spellcheck: 'false', autocomplete: 'off', placeholder: 'wss://0.peerjs.com/peerjs'});
  const relay = h(doc, 'input', {type: 'checkbox', id: 'coopPrivateRelay'});
  const turn = h(doc, 'input', {spellcheck: 'false', autocomplete: 'off', placeholder: 'turns:relay.example.com:443'});
  const user = h(doc, 'input', {autocomplete: 'off'});
  const pass = h(doc, 'input', {type: 'password', autocomplete: 'off'});
  const only = h(doc, 'input', {type: 'checkbox', id: 'coopRelayOnly'});
  const check = (input: HTMLInputElement, text: string) => h(doc, 'label', {class: 'coop-check'}, input, text);
  const root = menuDetails(doc, 'Advanced connection settings',
    h(doc, 'p', {text: 'The default service only helps browsers connect. Some mobile, work, or strict home networks ' +
      'need a TURN relay. Enter your own relay below. Everyone must use the same signaling server. No account or ' +
      'relay is included.'}),
    field(doc, 'coopSignal', 'SIGNALING SERVER', signal),
    check(relay, 'Use the private signaling server to relay game traffic.'),
    h(doc, 'p', {class: 'dlg-small', text: 'This option needs your own private server. It avoids direct-connection ' +
      'and TURN setup. Do not enable it for the default public service.'}),
    h(doc, 'div', {class: 'coop-grid'}, field(doc, 'coopTurn', 'TURN SERVER (OPTIONAL)', turn),
      field(doc, 'coopTurnUser', 'TURN USER', user), field(doc, 'coopTurnPass', 'TURN PASSWORD', pass)),
    check(only, 'Use the TURN relay for all game traffic.'),
    h(doc, 'p', {class: 'dlg-small', text: 'Relay settings stay in this page only. Do not put a long-term service ' +
      'secret in a shared copy. Share the room code only with people you trust.'}));
  root.id = 'coopNetwork';
  return {
    root,
    read: () => ({signal: signal.value.trim(), relay: relay.checked, turn: turn.value.trim(),
      turnUser: user.value.trim(), turnPass: pass.value, turnOnly: only.checked}),
    fill: c => {
      signal.value = c.signal; relay.checked = c.relay; turn.value = c.turn; user.value = c.turnUser;
      pass.value = c.turnPass; only.checked = c.turnOnly;
    },
  };
}

// The status line under the lobby: polite live region, red for a problem.
export function statusLine(doc: Document): {root: HTMLElement; show(text: string, error: boolean): void} {
  const root = h(doc, 'p', {class: 'coop-status', id: 'coopStatus', role: 'status', 'aria-live': 'polite'});
  return {root, show: (text, error) => {
    setText(root, text);
    root.classList.toggle('error', error);
    setAttr(root, 'data-error', error ? 'true' : null);
    setHidden(root, !text);
  }};
}

export const copyButton = (doc: Document, run: () => void): HTMLButtonElement =>
  uiButton(doc, 'COPY', run, {class: 'text-button', id: 'coopCopy', 'aria-label': 'Copy the room code'});
