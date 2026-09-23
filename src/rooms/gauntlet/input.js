import { $ } from '../../core/dom.js';
import { G_HEROES } from './data.js';
import { gDev, gGuide, gPractice } from './dev.js';
import { gPotion } from './player.js';
import { gTorch } from './render.js';
import { gChoiceSelect, isGauntlet } from './room.js';
import { dev } from '../../dev/state.js';
import { devStart } from '../../dev/tools.js';
import { keyRoute } from '../../input/keys.js';
import { ROOMS } from '../../sim/rooms.js';
import { world } from '../../sim/state.js';
import { pres } from '../../ui/state.js';
export function gChoicePad() {
  if (world.state.mode !== 'classChoice') {
    if (
      pres.gClassPad.cols ||
      pres.gClassPad.axis ||
      pres.gClassPad.confirm ||
      pres.gClassPad.index ||
      pres.gClassPad.next
    )
      pres.gClassPad = { axis: 0, confirm: false, index: 0, next: 0 };
    return false;
  }
  let pad;
  try {
    pad = Array.from(navigator.getGamepads?.() || []).find(Boolean);
  } catch {
    return true;
  }
  if (!pad) return true;
  const buttons = [...$('gClassOverlay').querySelectorAll('button:not(:disabled)')],
    confirm = !!pad.buttons[0]?.pressed;
  if (!buttons.length) {
    pres.gClassPad.confirm = confirm;
    return true;
  }
  const cols =
    pres.gClassPad.cols ||
    (pres.gClassPad.cols = getComputedStyle($('gClassOverlay').querySelector('.gclass-grid')).gridTemplateColumns.split(
      ' ',
    ).length);
  const x =
      (pad.buttons[15]?.pressed ? 1 : 0) -
      (pad.buttons[14]?.pressed ? 1 : 0) +
      (Math.abs(pad.axes[0] || 0) > 0.65 ? Math.sign(pad.axes[0]) : 0),
    y =
      (pad.buttons[13]?.pressed ? 1 : 0) -
      (pad.buttons[12]?.pressed ? 1 : 0) +
      (Math.abs(pad.axes[1] || 0) > 0.65 ? Math.sign(pad.axes[1]) : 0),
    dir = x ? Math.sign(x) : y ? Math.sign(y) * cols : 0,
    now = performance.now();
  const focused = buttons.indexOf(document.activeElement);
  if (focused >= 0) pres.gClassPad.index = focused;
  if (dir && (dir !== pres.gClassPad.axis || now >= pres.gClassPad.next)) {
    pres.gClassPad.index = (pres.gClassPad.index + dir + buttons.length) % buttons.length;
    buttons[pres.gClassPad.index].focus({ preventScroll: true });
    pres.gClassPad.next = now + 220;
  }
  pres.gClassPad.axis = dir;
  if (confirm && !pres.gClassPad.confirm) gChoiceSelect(buttons[pres.gClassPad.index].dataset.gclass);
  pres.gClassPad.confirm = confirm;
  pres.padPrevious = {
    confirm,
    start: !!pad.buttons[9]?.pressed,
    back: !!pad.buttons[1]?.pressed,
    map: !!pad.buttons[8]?.pressed,
  };
  return true;
}
export function gClassOverlaySetup() {
  const panel = document.createElement('div');
  panel.id = 'gClassOverlay';
  panel.className = 'overlay';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-labelledby', 'gClassHeading');
  panel.tabIndex = -1;
  panel.innerHTML =
    '<div class="modal-card"><div class="card-eyebrow">THE GAUNTLET / CLASS SELECT</div><h2 id="gClassHeading">CHOOSE YOUR CLASS.</h2><div id="gClassTimer" role="timer">AUTO: WARRIOR IN 10.0s</div><div class="gclass-grid">' +
    Object.entries(G_HEROES)
      .map(
        ([id, h]) =>
          '<button id="gClass-' +
          id +
          '" type="button" data-gclass="' +
          id +
          '" style="--hero:' +
          h.color +
          '"><b>' +
          h.name +
          '</b><strong>' +
          h.weapon +
          '</strong><span>' +
          h.desc +
          '</span></button>',
      )
      .join('') +
    '</div><p id="gClassStatus" aria-live="polite">Choose one class. Combat is paused.</p></div>';
  $('screenWrap').append(panel);
  panel.addEventListener('click', (e) => {
    /** @type {HTMLButtonElement | null} */
    const b = /** @type {Element} */ (e.target).closest('[data-gclass]');
    if (b && !b.disabled) gChoiceSelect(/** @type {string} */ (b.dataset.gclass));
  });
  keyRoute((/** @type {KeyboardEvent} */ e) => {
    if (world.state?.mode !== 'classChoice') return;
    if (e.code === 'Tab') {
      const list = /** @type {HTMLButtonElement[]} */ ([...panel.querySelectorAll('button:not(:disabled)')]);
      if (!list.length) {
        e.preventDefault();
        panel.focus();
      } else {
        const i = list.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement));
        if (e.shiftKey && i <= 0) {
          e.preventDefault();
          /** @type {HTMLButtonElement} */ (list.at(-1)).focus();
        } else if (!e.shiftKey && (i < 0 || i === list.length - 1)) {
          e.preventDefault();
          list[0].focus();
        }
      }
    } else if (/^Digit[1-4]$/.test(e.code)) {
      e.preventDefault();
      gChoiceSelect(Object.keys(G_HEROES)[Number(e.code.slice(-1)) - 1]);
    } else if (!['Enter', 'Space'].includes(e.code)) e.preventDefault();
    e.stopImmediatePropagation();
  });
  // Existing room hints reflect the new rules, without adding an intro screen.
  ROOMS.tilt.challenge =
    'Clear three 192-enemy assaults and break all nine targets. Then defeat all three Tilt Engine phases. Steel balls damage the open core.';
  ROOMS.tilt.spawn = '576 attackers in three assaults / 20 per group / 120 active maximum';
  ROOMS.gauntlet.challenge =
    'Choose one of four classes. Destroy four generators, open the gold gate, and defeat the three-phase Hollow King.';
}
export function torchCanvasSetup() {
  gTorch.width = gTorch.height = 192;
  {
    const c = /** @type {CanvasRenderingContext2D} */ (gTorch.getContext('2d')),
      grad = c.createRadialGradient(96, 96, 0, 96, 96, 96);
    grad.addColorStop(0, '#ffcc753b');
    grad.addColorStop(0.28, '#dc9a4924');
    grad.addColorStop(1, '#dc7a2300');
    c.fillStyle = grad;
    c.fillRect(0, 0, 192, 192);
  }
}
export function gSetup() {
  const wrap = $('screenWrap'),
    tryButton = document.createElement('button');
  tryButton.id = 'gntTry';
  tryButton.className = 'secondary';
  tryButton.textContent = 'TRY THE GAUNTLET';
  $('geoPracticeBtn').before(tryButton);
  tryButton.onclick = () => gGuide();
  const guide = document.createElement('div');
  guide.id = 'gntGuide';
  guide.className = 'overlay gnt-guide';
  guide.hidden = true;
  guide.setAttribute('role', 'dialog');
  guide.setAttribute('aria-modal', 'true');
  guide.setAttribute('aria-labelledby', 'gntGuideTitle');
  guide.innerHTML =
    '<div class="gnt-guide-card"><header class="gnt-guide-top"><div><div class="gnt-eyebrow">GAUNTLET / DUNGEON CHAPTER 01</div><h2 id="gntGuideTitle">THE HOLLOW KEEP</h2></div><button class="secondary" id="gntGuideBack">BACK</button></header><p class="gnt-guide-copy">Break the summoning stones. Take the keys. Open the keep.<br>Four heroes. One cursed crown. Choose a hero to start a room test.</p><div class="gnt-guide-heroes">' +
    Object.entries(G_HEROES)
      .map(
        ([id, h]) =>
          '<button class="gnt-hero-choice" data-g-hero="' +
          id +
          '" style="--hero:' +
          h.color +
          '"><b>' +
          h.name +
          '</b><strong>' +
          h.weapon +
          '</strong><span>' +
          h.desc +
          '</span><small>START ROOM TEST</small></button>',
      )
      .join('') +
    '</div><div class="gnt-guide-rules"><p><b>01 / BREAK THE SEALS</b>Four generators create monsters until destroyed. The two lower generators drop keys. Collect all four chests to unlock the Relic Vault.</p><p><b>02 / SURVIVE THE KEEP</b>Hits reduce vitality. Zero vitality costs one life. Food restores vitality, but shots can destroy it. Purple pads teleport you. Spike plates warn before they activate.</p><p><b>03 / BREAK THE CROWN</b>Take two keys to the gold gate. All four seals must be broken before the King wakes. T, gamepad Y, or POTION clears nearby threats.</p></div><p class="gnt-guide-foot">Move and fire with the normal controls. Starting perks are off; earned sponsor stats stay. Special guns keep their normal timers. Death resists normal shots: use a potion or a wipe. An unofficial homage with original dungeon art.</p><p id="gntGuideFoot" class="gnt-guide-foot"></p></div>';
  wrap.append(guide);
  $('gntGuideBack').onclick = () => gGuide(false);
  guide.addEventListener('click', (e) => {
    /** @type {HTMLButtonElement | null} */
    const b = /** @type {Element} */ (e.target).closest('[data-g-hero]');
    if (b && !b.disabled) gPractice(b.dataset.gHero);
  });
  $('devOverlay').addEventListener('click', (/** @type {MouseEvent} */ e) => {
    /** @type {HTMLElement | null} */
    const b = /** @type {Element} */ (e.target).closest('[data-gauntlet]');
    if (b) gDev(/** @type {string} */ (b.dataset.gauntlet));
    /** @type {HTMLElement | null} */
    const k = /** @type {Element} */ (e.target).closest('[data-gnt-start]');
    if (k) {
      dev.values['gnt.startStage'] = k.dataset.gntStart;
      dev.values['test.weapon'] = 'blaster';
      devStart('gauntlet');
    }
  });
  keyRoute((/** @type {KeyboardEvent} */ e) => {
    if (
      e.code === 'KeyT' &&
      !e.repeat &&
      isGauntlet() &&
      world.state.mode === 'play' &&
      !(/** @type {Element} */ (e.target).closest('input,select,textarea'))
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
      gPotion();
    }
  });
}
