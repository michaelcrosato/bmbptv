// A themed room's rule card: shown the first time the show enters the room, while the simulation holds play. It
// names the room, gives a title and three numbered steps, and starts by itself when its bar runs out. LET'S GO (or
// Enter, Space, T, pad A) says you are ready; in co-op the card waits for everyone. Enter also skips the walk-on. The
// card's words are lines; screen readers hear the whole card when it appears.
import {lineText, t} from '../../../lang/lang-api.ts';
import {makeSim, roomEntry, roomName, ruleCardFor, type RuleCard, type World} from '../../../sim/sim-api.ts';
import {h, roomIcon, setAttr, setHidden, setText, uiButton} from '../../kit/ui-dom.ts';
import type {UiActions, UiView} from '../../ui-api.ts';
import './rule-card.css';

const PERKS_OFF = 'PERKS OFF · EARNED STATS STAY';
const FOOT = {keys: 'COMBAT PAUSED · ENTER, SPACE, T OR PAD A TO START · STARTS BY ITSELF',
  touch: 'COMBAT PAUSED · TAP LET\'S GO TO START · STARTS BY ITSELF'};

// Room text names the action keys; touch players have a button instead. "T: plant." reads "T / Y: plant." on
// keyboard and pad and "ROOM ACTION: plant." on touch ("T again" likewise); "T / Y: GRENADE" becomes "ROOM ACTION:
// GRENADE" and "T / Y / BOMB: ..." just "BOMB: ..." (the button's own name) on touch; {action} is the key or ROOM
// ACTION. A room's own keys ("X: swap." in Ringfall) are named by their touch buttons on touch ("SWAP WEAPON: swap.").
export function cardText(line: string, touch: boolean, keys: readonly {code: string; label: string}[] = []): string {
  const key = touch ? 'ROOM ACTION' : 'T / Y';
  let out = line.replace(/\bT(?=:| again\b)/g, key).replace(/\{action\}/g, key);
  if (!touch) return out;
  out = out.replace(/\bT \/ Y \/ /g, '').replace(/\bT \/ Y\b/g, 'ROOM ACTION');
  for (const k of keys) {
    const letter = /^Key([A-Z])$/.exec(k.code)?.[1];
    if (letter && letter !== 'T') out = out.replace(new RegExp(`\\b${letter}:`, 'g'), `${k.label}:`);
  }
  return out;
}

// The card read out for screen readers, as on screen (room, title, steps, tip, how to start): every part a full
// sentence, with "T:" and "{action}" read as the room action.
export function cardSpeech(card: RuleCard, room: string, touch: boolean): string {
  const action = t('rule_card.room_action'), word = t('rule_card.room_action_word');
  const sentence = (text: string): string => {
    const out = text.replace(/\bT:/g, action).replace(/\{action\}/g, word).replace(/[{}]/g, '').trim();
    return /[.!?]$/.test(out) ? out : `${out}.`;
  };
  const parts = [room, lineText(card.title), ...card.lines.map(lineText), card.tip ? lineText(card.tip) : '',
    t(touch ? 'rule_card.paused.touch' : 'rule_card.paused.keys')];
  return parts.filter(p => p.trim()).map(sentence).join(' ');
}

export class RuleCardView {
  private readonly doc: Document;
  private readonly say: (text: string) => void;
  private said = '';
  private readonly view: UiView;
  private readonly actions: UiActions;
  private readonly root: HTMLElement;
  private readonly card: HTMLElement;
  private readonly go: HTMLButtonElement;
  private readonly bar: HTMLElement;
  private sig = '';
  private shown = false;

  constructor(doc: Document, actions: UiActions, view: UiView, say: (text: string) => void = () => undefined) {
    this.doc = doc;
    this.say = say;
    this.view = view;
    this.actions = actions;
    this.go = uiButton(doc, 'LET\'S GO!', () => actions.dismissCard(), {class: 'rule-go', id: 'ruleCardGo'});
    this.bar = h(doc, 'i');
    this.card = h(doc, 'div', {class: 'rule-card'});
    this.root = h(doc, 'div', {class: 'rule-screen', id: 'ruleCard', role: 'region',
      'aria-label': 'Room instructions. Combat paused.'}, this.card);
    this.root.hidden = true;
    const stage = doc.getElementById('overlays');
    stage?.before(this.root);
  }

  visible(): boolean { return this.shown; }

  update(world: World | null, covered: boolean): void {
    const hold = world?.broadcast.briefing ?? null;
    const show = !!world && !!hold && !covered && this.view.mode() === 'play';
    if (show !== this.shown) {
      // Focus on LET'S GO would fall to the page when the card goes: give it back to the arena.
      const hadFocus = !show && this.root.contains(this.doc.activeElement);
      this.shown = show;
      setHidden(this.root, !show);
      if (hadFocus) this.doc.getElementById('game')?.focus({preventScroll: true});
    }
    if (!show || !world || !hold) { this.sig = ''; this.said = ''; return; }
    const touch = this.view.touch();
    const sig = `${hold.room}:${touch}`;
    if (sig !== this.sig) {
      this.sig = sig;
      this.build(world, hold.room, touch);
      this.go.focus({preventScroll: true});
    }
    const ready = hold.ready.includes(this.view.localPid());
    setText(this.go, ready ? 'WAITING FOR TEAM' : 'LET\'S GO!');
    setAttr(this.go, 'aria-disabled', ready ? 'true' : null); // stays focusable: focus never drops to the page
    const left = Math.max(0, Math.min(1, 1 - hold.t / Math.max(0.001, hold.duration)));
    const t = `scaleX(${Math.round(left * 1000) / 1000})`;
    if (this.bar.style.transform !== t) this.bar.style.transform = t;
  }

  private build(world: World, id: string, touch: boolean): void {
    const d = this.doc, rooms = this.view.rooms;
    const s = makeSim(world, this.view.tuning(), rooms);
    const entry = roomEntry(s, id), room = rooms.get(id), name = lineText(roomName(entry));
    const card: RuleCard = ruleCardFor(rooms, id) ?? {title: roomName(entry), lines: [], tip: null};
    const iconId = room ? id : entry.parent ?? id;
    const perksOff = (room ?? rooms.get(entry.parent ?? ''))?.flags.perksOff ?? false;
    const keys = (room ?? rooms.get(entry.parent ?? ''))?.keys ?? [];
    const steps = card.lines.slice(0, 3).map((line, i) => h(d, 'div', {class: 'rule-step'},
      h(d, 'b', {text: String(i + 1).padStart(2, '0')}), h(d, 'span', {text: cardText(lineText(line), touch, keys)})));
    const tip = card.tip ? h(d, 'p', {class: 'rule-tip', text: cardText(lineText(card.tip), touch, keys)}) : null;
    const parts: (Element | null)[] = [roomIcon(d, iconId), h(d, 'p', {class: 'rule-room', text: name}),
      h(d, 'h2', {class: 'rule-title', text: lineText(card.title)}), h(d, 'div', {class: 'rule-steps'}, ...steps), tip,
      perksOff ? h(d, 'p', {class: 'rule-perks', text: PERKS_OFF}) : null, this.go,
      h(d, 'p', {class: 'rule-foot', text: touch ? FOOT.touch : FOOT.keys}), h(d, 'div', {class: 'rule-progress'},
        this.bar)];
    this.card.replaceChildren(...parts.filter((n): n is Element => n !== null));
    if (this.said !== id) { this.said = id; this.say(cardSpeech(card, name, touch)); }
  }

  // Keys while no screen is open: the card's (Tab keeps focus on LET'S GO; Enter is ready) and Enter to skip the
  // walk-on. Space and T reach the game as its action and room keys, which also count as ready.
  key(e: KeyboardEvent): void {
    const w = this.view.world(), hold = w?.broadcast.briefing ?? w?.broadcast.entrance ?? null;
    if (!hold || this.view.mode() !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Tab' && this.shown) { e.preventDefault(); e.stopPropagation(); this.go.focus(); return; }
    if (e.code !== 'Enter' && e.code !== 'NumpadEnter') return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) this.actions.dismissCard();
  }
}
