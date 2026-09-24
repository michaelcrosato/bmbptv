// Settings: sound, display and controls in three tabs. Every change applies at once and is saved on this device.
// The controls follow the settings while the screen is open, so pressing M here updates the sound button.
import type {Settings} from '../../../persistence/persistence-api.ts';
import {dialogFrame, menuTabs, termList} from '../../kit/dialog-frame.ts';
import {h, setAttr, setText, uiButton} from '../../kit/ui-dom.ts';
import type {ScreenCtx, ScreenInstance, UiActions} from '../../ui-api.ts';
import {KEY_TABLE} from '../help/help-text.data.ts';
import './settings-screen.css';

type BoolKey = 'effects' | 'glow' | 'showHud' | 'autoFullscreen' | 'crt' | 'touchAuto' | 'captions';
type VolumeKey = 'volume' | 'musicVolume' | 'announcerVolume';

let lastTab = 0; // the tab a player last used, for this page
const NOTES = {
  sound: 'Press M at any time to mute or unmute. These levels are saved on this device.',
  touch: 'On touch screens, drag on the left to move. Drag on the right to aim and fire.',
};

// Rows that change one setting each and follow it while the screen is open.
class SettingRows {
  readonly syncers: ((s: Settings) => void)[] = [];
  private readonly doc: Document;
  private readonly actions: UiActions;

  constructor(doc: Document, actions: UiActions) {
    this.doc = doc;
    this.actions = actions;
  }

  // Every control ends at the row's right edge (a slider's readout sits before it), so the controls share one
  // column and arrow keys and the pad go straight down it.
  private row(label: string, id: string, ...controls: HTMLElement[]): HTMLElement {
    return h(this.doc, 'div', {class: 'set-row'}, h(this.doc, 'label', {for: id, text: label}), ...controls);
  }

  volume(key: VolumeKey, label: string): HTMLElement {
    const id = `set-${key}`, doc = this.doc;
    const input = h(doc, 'input', {type: 'range', id, min: 0, max: 100, step: 1});
    const out = h(doc, 'output', {for: id, 'aria-hidden': 'true'}); // the slider's value text already says it
    input.addEventListener('input', () => this.actions.setSettings({[key]: Number(input.value) / 100}));
    this.syncers.push(s => {
      const n = Math.round(s[key] * 100);
      if (doc.activeElement !== input && input.value !== String(n)) input.value = String(n);
      setText(out, `${n}%`);
      setAttr(input, 'aria-valuetext', `${n} percent`);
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
    const {row, button: b} = this.button('Sound', 'SOUND ON', () => {
      this.actions.unlockAudio();
      this.actions.toggleSound();
    }, 'soundBtn');
    this.syncers.push(s => {
      setText(b, s.muted ? 'SOUND OFF' : 'SOUND ON');
      setAttr(b, 'aria-pressed', String(!s.muted));
    });
    return row;
  }
}

function panels(doc: Document, actions: UiActions, r: SettingRows): HTMLElement[] {
  const audio = h(doc, 'section', {}, r.volume('volume', 'Master volume'), r.volume('musicVolume', 'Music volume'),
    r.volume('announcerVolume', 'Announcer volume'),
    r.check('captions', 'On-screen captions for the host and announcer'),
    r.sound(), h(doc, 'p', {class: 'dlg-small', text: NOTES.sound}));
  const display = h(doc, 'section', {}, r.check('effects', 'Screen shake + flash'), r.check('glow', 'Neon room glow'),
    r.check('showHud', 'Show score + lives'),
    r.check('autoFullscreen', 'Full screen on start', on => {
      if (on && !doc.fullscreenElement) actions.toggleFullscreen();
    }),
    r.check('crt', 'Scan lines'),
    r.button('Full screen', 'Toggle full screen', () => actions.toggleFullscreen(), 'fullscreenBtn').row);
  const controls = h(doc, 'section', {}, r.check('touchAuto', 'Touch auto-fire + aim assist'),
    termList(doc, KEY_TABLE, 'dlg-terms set-keys'), h(doc, 'p', {class: 'dlg-small', text: NOTES.touch}));
  return [audio, display, controls];
}

export function settingsScreen(ctx: ScreenCtx): ScreenInstance {
  const {doc, actions, view} = ctx;
  const f = dialogFrame(doc, {id: 'settings', eyebrow: 'GAME OPTIONS', title: 'SETTINGS', width: 650,
    back: () => ctx.pop(), cls: 'settings-dlg'});
  const rows = new SettingRows(doc, actions);
  const [audio, display, controls] = panels(doc, actions, rows) as [HTMLElement, HTMLElement, HTMLElement];
  const tabs = menuTabs(doc, [{id: 'setAudio', label: 'Audio', panel: audio},
    {id: 'setDisplay', label: 'Display', panel: display}, {id: 'setControls', label: 'Controls', panel: controls}],
  'Settings sections', f.body, i => { lastTab = i; }, lastTab);
  f.header.after(tabs.nav);
  f.body.append(audio, display, controls);
  f.footer.append(h(doc, 'p', {text: 'Changes apply at once.'}),
    uiButton(doc, 'DONE', () => ctx.pop(), {class: 'primary', id: 'settingsDone'}));
  const sync = () => { const s = view.settings(); for (const fn of rows.syncers) fn(s); };
  sync();
  return {root: f.root, label: f.label, focus: () => f.backButton, back: () => ctx.pop(), primary: () => ctx.pop(),
    tick: sync};
}
