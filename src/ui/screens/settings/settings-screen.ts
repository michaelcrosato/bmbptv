// Settings: sound, display, controls and the controller in four tabs. Every change applies at once and is saved on
// this device. The controls follow the settings while the screen is open, so pressing M here updates the sound button.
import {t, upper} from '../../../lang/lang-api.ts';
import type {ButtonPrompts, Settings} from '../../../persistence/persistence-api.ts';
import {dialogFrame, menuTabs, termList} from '../../kit/dialog-frame.ts';
import {h, setAttr, setText, uiButton} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance, UiActions} from '../../ui-api.ts';
import {helpRows} from '../help/help-screen.ts';
import './settings-screen.css';

type BoolKey = 'effects' | 'glow' | 'showHud' | 'autoFullscreen' | 'crt' | 'touchAuto' | 'captions' | 'vibration' |
  'lightBar' | 'triggerEffects' | 'touchpadGestures';
type UnitKey = 'volume' | 'musicVolume' | 'effectsVolume' | 'vibrationStrength' | 'triggerStrength';
const PROMPTS: readonly ButtonPrompts[] = ['auto', 'playstation', 'xbox'];

let lastTab = 0; // the tab a player last used, for this page

// Rows that change one setting each and follow it while the screen is open.
class SettingRows {
  readonly syncers: ((s: Settings) => void)[] = [];
  private readonly doc: Document;
  private readonly actions: UiActions;
  private readonly settings: () => Settings;

  constructor(doc: Document, actions: UiActions, settings: () => Settings) {
    this.doc = doc;
    this.actions = actions;
    this.settings = settings;
  }

  // Every control ends at the row's right edge (a slider's readout sits before it), so the controls share one
  // column and arrow keys and the pad go straight down it.
  private row(label: string, id: string, ...controls: HTMLElement[]): HTMLElement {
    return h(this.doc, 'div', {class: 'set-row'}, h(this.doc, 'label', {for: id, text: label}), ...controls);
  }

  // A 0-100% slider for a 0..1 setting.
  volume(key: UnitKey, label: string): HTMLElement {
    const id = `set-${key}`, doc = this.doc;
    const input = h(doc, 'input', {type: 'range', id, min: 0, max: 100, step: 1});
    const out = h(doc, 'output', {for: id, 'aria-hidden': 'true'}); // the slider's value text already says it
    input.addEventListener('input', () => this.actions.setSettings({[key]: Number(input.value) / 100}));
    this.syncers.push(s => {
      const n = Math.round(s[key] * 100);
      if (doc.activeElement !== input && input.value !== String(n)) input.value = String(n);
      setText(out, t('settings.percent', {n}));
      setAttr(input, 'aria-valuetext', t('settings.percent_spoken', {n}));
    });
    return this.row(label, id, out, input);
  }

  check(key: BoolKey, label: string, after?: (on: boolean) => void): HTMLElement {
    const id = `set-${key}`;
    const input = h(this.doc, 'input', {type: 'checkbox', id});
    input.addEventListener('change', () => {
      this.actions.setSettings({[key]: input.checked});
      after?.(input.checked);
    });
    this.syncers.push(s => { if (input.checked !== s[key]) input.checked = s[key]; });
    return this.row(label, id, input);
  }

  // A button row: in the control column with the sliders and boxes, so arrows and the pad go down it in order.
  button(label: string, text: string, run: () => void, id: string): {row: HTMLElement; button: HTMLButtonElement} {
    const button = uiButton(this.doc, text, run, {class: 'secondary', id});
    return {row: this.row(label, id, button), button};
  }

  sound(): HTMLElement {
    const {row, button: b} = this.button(t('settings.audio.sound'), upper(t('menu.sound_on')), () => {
      this.actions.unlockAudio();
      this.actions.toggleSound();
    }, 'soundBtn');
    this.syncers.push(s => {
      setText(b, upper(t(s.muted ? 'menu.sound_off' : 'menu.sound_on')));
      setAttr(b, 'aria-pressed', String(!s.muted));
    });
    return row;
  }

  // Button prompts: one press steps Auto, PlayStation, Xbox (a button, so the pad and arrows work it like the rest).
  prompts(): HTMLElement {
    const {row, button: b} = this.button(t('settings.controller.prompts'), '', () => {
      const now = PROMPTS.indexOf(this.settings().buttonPrompts);
      this.actions.setSettings({buttonPrompts: PROMPTS[(now + 1) % PROMPTS.length] as ButtonPrompts});
    }, 'set-buttonPrompts');
    this.syncers.push(s => setText(b, upper(t(`settings.controller.prompts_${s.buttonPrompts}`))));
    return row;
  }
}

// The controller's features: vibration on any pad that rumbles, then a DualSense's extras, which work in 52in1.
function controllerPanel(doc: Document, r: SettingRows, dualsense: () => boolean): HTMLElement {
  const note = h(doc, 'p', {class: 'dlg-small', id: 'setDualsenseNote'});
  r.syncers.push(() => setText(note, t(dualsense() ? 'settings.controller.dualsense_on' :
    'settings.controller.dualsense_off')));
  return h(doc, 'section', {}, r.check('vibration', t('settings.controller.vibration')),
    r.volume('vibrationStrength', t('settings.controller.vibration_strength')), r.prompts(),
    h(doc, 'p', {class: 'dlg-small', text: t('settings.controller.rumble_note')}),
    r.check('lightBar', t('settings.controller.light_bar')),
    r.check('triggerEffects', t('settings.controller.triggers')),
    r.volume('triggerStrength', t('settings.controller.trigger_strength')),
    r.check('touchpadGestures', t('settings.controller.touchpad')), note);
}

function panels(doc: Document, actions: UiActions, r: SettingRows): HTMLElement[] {
  const audio = h(doc, 'section', {}, r.volume('volume', t('settings.audio.master')),
    r.volume('musicVolume', t('settings.audio.music')), r.volume('effectsVolume', t('settings.audio.effects')),
    r.check('captions', t('settings.audio.captions')),
    r.sound(), h(doc, 'p', {class: 'dlg-small', text: t('settings.audio.note')}));
  const display = h(doc, 'section', {}, r.check('effects', t('settings.display.effects')),
    r.check('glow', t('settings.display.glow')), r.check('showHud', t('settings.display.hud')),
    r.check('autoFullscreen', t('settings.display.auto_fullscreen'), on => {
      if (on && !doc.fullscreenElement) actions.toggleFullscreen();
    }),
    r.check('crt', t('settings.display.crt')),
    r.button(t('settings.display.fullscreen'), t('settings.display.toggle_fullscreen'),
      () => actions.toggleFullscreen(), 'fullscreenBtn').row);
  const controls = h(doc, 'section', {}, r.check('touchAuto', t('settings.controls.touch_auto')),
    termList(doc, helpRows('keys'), 'dlg-terms set-keys'),
    h(doc, 'p', {class: 'dlg-small', text: t('settings.controls.touch_note')}));
  return [audio, display, controls];
}

export function settingsScreen(ctx: ScreenCtx): ScreenInstance {
  const {doc, actions, view} = ctx;
  const f = dialogFrame(doc, {id: 'settings', eyebrow: upper(t('settings.eyebrow')), title: upper(t('settings.title')),
    width: 650,
    back: () => ctx.pop(), cls: 'settings-dlg'});
  const rows = new SettingRows(doc, actions, () => view.settings());
  const [audio, display, controls] = panels(doc, actions, rows) as [HTMLElement, HTMLElement, HTMLElement];
  const controller = controllerPanel(doc, rows, () => view.dualsense?.() ?? false);
  const tabs = menuTabs(doc, [{id: 'setAudio', label: t('settings.tab.audio'), panel: audio},
    {id: 'setDisplay', label: t('settings.tab.display'), panel: display},
    {id: 'setControls', label: t('settings.tab.controls'), panel: controls},
    {id: 'setController', label: t('settings.tab.controller'), panel: controller}],
  t('settings.sections'), f.body, i => { lastTab = i; }, lastTab);
  f.header.after(tabs.nav);
  f.body.append(audio, display, controls, controller);
  f.footer.append(h(doc, 'p', {text: t('menu.changes_apply')}),
    uiButton(doc, upper(t('menu.done')), () => ctx.pop(), {class: 'primary', id: 'settingsDone'}));
  const sync = () => { const s = view.settings(); for (const fn of rows.syncers) fn(s); };
  sync();
  return {root: f.root, label: f.label, focus: () => f.backButton, back: () => ctx.pop(), primary: () => ctx.pop(),
    tick: sync};
}
