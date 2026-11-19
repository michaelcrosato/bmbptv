// The DOM HUD, a layer over the canvas: score, HP, weapon, protection, bonuses, the objective and secret lines,
// the boss bar and hint, the context prompt, room fields, the gift choice panel and the touch buttons. Built once;
// each refresh (about 12 a second) writes only the values that changed. Settings become body classes here (touch
// mode, hidden HUD, no scanlines).
import {t, upper} from '../../lang/lang-api.ts';
import {makeSim, type World} from '../../sim/sim-api.ts';
import {h, setAttr, setHidden, setText, uiButton} from '../kit/ui-dom.ts';
import type {HudSlot, UiActions, UiView} from '../ui-api.ts';
import {ArenaViewButton} from './arena-view-button.ts';
import {GiftPanel} from './gift-panel.ts';
import {hudModel, type HudModel} from './model/hud-model.ts';
import './hud-layer.css';

// What the HUD's pause and MAP buttons do: the shell decides (a co-op guest's menus are local, the team plays on).
export interface HudMenus { openMap(): void; pause(): void }

interface Parts {
  score: HTMLElement; hp: HTMLElement; weapon: HTMLElement; protection: HTMLElement;
  bonusSummary: HTMLElement; bonusRows: HTMLElement; objective: HTMLElement; secret: HTMLElement; fields: HTMLElement;
  boss: HTMLElement; bossName: HTMLElement; bossFill: HTMLElement; bossPhase: HTMLElement; bossHint: HTMLElement;
  prompt: HTMLElement; mapButton: HTMLButtonElement; perk: HTMLButtonElement; action: HTMLButtonElement;
  gun: HTMLButtonElement; keys: HTMLElement; view: ArenaViewButton;
}

// Touch players see how the sticks work for their first seconds of play in each run.
const TOUCH_HINT_SECONDS = 6;

export class HudView {
  private readonly doc: Document;
  private readonly root: HTMLElement;
  private readonly view: UiView;
  private readonly actions: UiActions;
  private readonly parts: Parts;
  private readonly gifts: GiftPanel;
  private readonly slots: Record<HudSlot, HTMLElement>;
  private readonly touchHint: HTMLElement;
  private keySig = '';
  private rowsSig = '';
  private fieldsSig = '';

  constructor(doc: Document, root: HTMLElement, actions: UiActions, view: UiView, menus: HudMenus) {
    this.doc = doc;
    this.root = root;
    this.view = view;
    this.actions = actions;
    this.parts = this.build(menus);
    this.gifts = new GiftPanel(doc, root, actions, view);
    this.slots = {
      coopTeam: h(doc, 'div', {id: 'coopTeam', class: 'hud-team', 'aria-label': t('hud.team')}),
      coopRevive: h(doc, 'div', {id: 'coopRevive', class: 'hud-revive'}),
      devBadge: h(doc, 'div', {id: 'devBadge', class: 'hud-dev-badge'}),
    };
    this.touchHint = h(doc, 'p', {class: 'hud-touch-hint', id: 'touchHint', 'aria-hidden': 'true'});
    this.touchHint.hidden = true;
    root.append(this.slots.coopTeam, this.slots.coopRevive, this.slots.devBadge, this.touchHint);
  }

  slot(name: HudSlot): HTMLElement { return this.slots[name]; }

  private build(menus: HudMenus): Parts {
    const d = this.doc, a = this.actions;
    const text = (cls: string, id: string) => h(d, 'span', {class: cls, id});
    const score = text('hud-score', 'hudScore'), hp = text('hud-lives-n', 'hudHp');
    hp.setAttribute('role', 'img'); // so screen readers use its label ("3 of 5 HP"), not the bare numbers
    const weapon = text('hud-weapon', 'hudWeapon'), protection = text('hud-protection', 'hudProtection');
    const bonusSummary = h(d, 'summary', {id: 'hudBonusSummary', text: upper(t('hud.bonuses', {count: 0}))});
    const bonusRows = h(d, 'div', {class: 'hud-bonus-rows', id: 'hudBonusTotals'});
    const status = h(d, 'section', {class: 'hud-status hud-info', 'aria-label': t('hud.status')}, score,
      h(d, 'span', {class: 'hud-lives'}, h(d, 'i', {class: 'hud-life-icon', 'aria-hidden': 'true'}), hp), weapon,
      protection, h(d, 'details', {class: 'hud-bonuses', id: 'hudBonuses'}, bonusSummary, bonusRows));
    const objective = h(d, 'p', {class: 'hud-objective hud-info', id: 'hudObjective'});
    const secret = h(d, 'p', {class: 'hud-secret hud-info', id: 'hudSecret'});
    const fields = h(d, 'dl', {class: 'hud-fields hud-info', id: 'hudFields'});
    const bossName = h(d, 'span', {class: 'hud-boss-name'}), bossPhase = h(d, 'span', {class: 'hud-boss-phase'});
    const bossFill = h(d, 'i', {class: 'hud-boss-fill'});
    const boss = h(d, 'div', {class: 'hud-boss hud-info', id: 'hudBoss', role: 'img'}, bossName, bossPhase,
      h(d, 'div', {class: 'hud-boss-track'}, bossFill));
    const bossHint = h(d, 'p', {class: 'hud-boss-hint', id: 'bossHint', role: 'status'});
    const prompt = h(d, 'p', {class: 'hud-prompt', id: 'hudPrompt'});
    const pause = uiButton(d, h(d, 'span', {class: 'hud-pause-icon', 'aria-hidden': 'true'}), () => menus.pause(),
      {id: 'touchPause', class: 'hud-btn hud-pause', 'aria-label': t('hud.pause_spoken')});
    const mapButton = uiButton(d, upper(t('hud.map')), () => menus.openMap(), {id: 'openMap',
      class: 'hud-btn hud-map', 'aria-label': t('hud.map_spoken')});
    const view = new ArenaViewButton(d, () => a.toggleCamera()), viewButton = view.el;
    const perk = this.pressButton('touchPulse', 'hud-touch hud-perk', () => a.perkAction());
    const action = this.pressButton('exitVehicle', 'hud-touch hud-action', () => this.act());
    const gun = this.pressButton('touchGun', 'hud-touch hud-gun', () => a.leaveVehicle());
    gun.textContent = upper(t('hud.gun'));
    gun.setAttribute('aria-label', t('hud.gun_spoken'));
    const keys = h(d, 'div', {class: 'hud-keys', id: 'hudRoomKeys'});
    for (const e of [secret, bossHint, prompt, mapButton, perk, action, gun, protection, boss]) e.hidden = true;
    // A mouse click leaves focus on the button, where Space (the perk) would press it again: give focus back to the
    // arena. Keyboard users (a click without a pointer) keep their place.
    for (const b of [viewButton, bonusSummary]) {
      b.addEventListener('click', e => { if (e.detail > 0) d.getElementById('game')?.focus({preventScroll: true}); });
    }
    // One column, so a long line wraps onto a second row and the lines under it move down rather than lie on it.
    const lines = h(d, 'div', {class: 'hud-lines', id: 'hudLines'}, objective, secret, fields);
    this.root.append(status, lines, boss, bossHint, prompt, pause, viewButton, mapButton, perk, action, gun, keys);
    return {score, hp, weapon, protection, bonusSummary, bonusRows, objective, secret, fields, boss, bossName,
      bossFill, bossPhase, bossHint, prompt, mapButton, perk, action, gun, keys, view};
  }

  // Touch buttons act on press (pointerdown), like the sticks; a keyboard click also works.
  private pressButton(id: string, cls: string, run: () => void): HTMLButtonElement {
    const b = h(this.doc, 'button', {type: 'button', id, class: cls});
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!b.disabled) run(); });
    b.addEventListener('click', e => { if (e.detail === 0 && !b.disabled) run(); });
    return b;
  }

  private act(): void {
    if (this.parts.action.dataset.exit === 'true') this.actions.leaveVehicle(); else this.actions.roomAction();
  }

  update(world: World | null): void {
    const settings = this.view.settings(), body = this.doc.body.classList;
    body.toggle('touch-mode', this.view.touch());
    body.toggle('hide-hud', !settings.showHud);
    body.toggle('no-crt', !settings.crt);
    body.toggle('no-effects', !settings.effects);
    const p = world?.players[this.view.localPid()];
    const run = !!world && !!p && world.config.kind !== 'demo';
    setHidden(this.root, !run);
    body.toggle('show-entrance', run && !!world?.broadcast.entrance);
    if (!world || !p || !run) return;
    const s = makeSim(world, this.view.tuning(), this.view.rooms);
    const m = hudModel(s, p);
    body.toggle('perks-off', !m.perk && !!s.room?.flags.perksOff);
    this.write(m, world);
    this.gifts.update(m.gifts);
  }

  private write(m: HudModel, world: World): void {
    const P = this.parts;
    setText(P.score, m.score);
    setText(P.hp, m.hp);
    setAttr(P.hp, 'aria-label', m.hpLabel);
    setText(P.weapon, m.weapon);
    setAttr(P.weapon, 'style', `color: ${m.weaponColor}`); // compared as written (style.color reads back as rgb)
    setText(P.protection, m.protection);
    setHidden(P.protection, !m.protection);
    setAttr(P.protection, 'data-kind', m.protectionKind || null);
    setText(P.bonusSummary, m.bonusSummary);
    this.writeRows(m.bonusRows);
    setText(P.objective, m.objective);
    setText(P.secret, m.secret);
    setHidden(P.secret, !m.secret);
    this.writeFields(m.fields);
    this.writeBoss(m);
    const held = !!(world.broadcast.briefing || world.broadcast.entrance);
    setText(P.prompt, m.prompt); // its {key:…} tags name the keys or buttons of the device in use
    setHidden(P.prompt, !m.prompt || held);
    setHidden(P.mapButton, !world.circuit.portals?.length);
    this.writeButtons(m);
    P.view.show(this.view.camera?.() ?? 'all');
    const hint = this.view.touch() && !held && !m.gifts && world.t < TOUCH_HINT_SECONDS; // never over the gifts
    setHidden(this.touchHint, !hint);
    if (hint) setText(this.touchHint, upper(t(this.view.settings().touchAuto ? 'hud.touch_hint.auto' :
      'hud.touch_hint.manual')));
  }

  private writeRows(rows: [string, string][]): void {
    const sig = rows.map(r => r.join(':')).join('|');
    if (sig === this.rowsSig) return;
    this.rowsSig = sig;
    this.parts.bonusRows.replaceChildren(...rows.map(([k, v]) =>
      h(this.doc, 'div', {class: 'hud-bonus-row'}, h(this.doc, 'span', {text: k}), h(this.doc, 'strong', {text: v}))));
  }

  private writeFields(fields: [string, string][]): void {
    const sig = fields.map(r => r.join(':')).join('|');
    if (sig === this.fieldsSig) return;
    this.fieldsSig = sig;
    this.parts.fields.replaceChildren(...fields.flatMap(([k, v]) =>
      [h(this.doc, 'dt', {text: k}), h(this.doc, 'dd', {text: v})]));
  }

  private writeBoss(m: HudModel): void {
    const P = this.parts, b = m.boss;
    setHidden(P.boss, !b);
    if (b) {
      setText(P.bossName, b.name);
      setText(P.bossPhase, b.phase);
      const width = `${Math.round(b.fill * 1000) / 10}%`;
      if (P.bossFill.style.width !== width) P.bossFill.style.width = width;
      if (P.boss.style.getPropertyValue('--boss') !== b.color) P.boss.style.setProperty('--boss', b.color);
      setAttr(P.boss, 'aria-label', t('hud.boss_spoken', {boss: b.name, percent: Math.ceil(b.fill * 100),
        phase: b.phase}));
    }
    setText(P.bossHint, m.bossHint);
    setHidden(P.bossHint, !m.bossHint);
  }

  private writeButtons(m: HudModel): void {
    const P = this.parts;
    setHidden(P.perk, !m.perk);
    if (m.perk) {
      setText(P.perk, m.perk.label);
      setAttr(P.perk, 'aria-label', m.perk.aria);
      if (P.perk.disabled === m.perk.enabled) P.perk.disabled = !m.perk.enabled;
    }
    setHidden(P.gun, !m.gun);
    setHidden(P.action, !m.action);
    if (m.action) {
      setText(P.action, m.action.label);
      setAttr(P.action, 'aria-label', m.action.aria);
      setAttr(P.action, 'data-exit', String(m.action.exit));
      const off = m.out;
      if (P.action.disabled !== off) P.action.disabled = off;
    }
    this.writeKeys(m.keys);
  }

  private writeKeys(keys: HudModel['keys']): void {
    const sig = keys.map(k => `${k.bit}:${k.label}`).join('|');
    if (sig === this.keySig) return;
    this.keySig = sig;
    this.parts.keys.replaceChildren(...keys.map(k =>
      this.pressButton(`roomKey${k.bit}`, 'hud-touch hud-key', () => this.actions.roomKey(k.bit))));
    keys.forEach((k, i) => {
      const b = this.parts.keys.children[i] as HTMLButtonElement;
      b.textContent = k.label;
      b.setAttribute('aria-label', t('hud.room_key_spoken', {key: k.label}));
    });
  }
}
