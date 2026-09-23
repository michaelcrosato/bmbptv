import { $, canvas } from '../../core/dom.js';
import { G_HEROES } from './data.js';
import { gSetHero, gState, isGauntlet } from './gauntlet-1.js';
import { coop } from '../../game/010-core.js';
import { pres, setMode, world } from '../../game/018-state.js';
import { audio } from '../../game/020-audio.js';
import { announce, clearInputs, setOverlay } from '../../game/080-camera-combat-a.js';
import { ROOMS } from '../../game/160-rooms-blueprints-1.js';
import { updateHUD } from '../../game/230-render-hud.js';
import { coopLife, coopLocal } from '../../game/240-coop-base.js';
import { coopBroadcast, coopSend } from '../../game/250-coop-net-1.js';
import { coopSnapshot } from '../../game/260-coop-net-2.js';
import { coopReceiveStateLocal } from '../../game/265-coop-net-b.js';
import { dev, dv } from '../../game/415-dev-tools-b.js';
import { updateArcade } from '../../game/470-arcade-presentation.js';
import { keyRoute } from '../../game/550-menu-input.js';
// A host-owned, bounded entry choice. No combat, cooldown, food or protection timer runs here.
export function gChoicePeople(pl = world.p) {
  return coop.running ? coop.players.filter((q) => q.connected && coopLife(q) > 0) : [pl];
}
export function gChoiceDefault(q) {
  return G_HEROES[q.gHero] ? q.gHero : 'warrior';
}
export function gChoiceBegin() {
  if (!isGauntlet() || gState()?.stage === 'clear' || (dev.active && dv('gnt.skipClassChoice'))) return;
  if (coop.running && coop.role === 'client') return;
  world.state.gClassChoice = {
    active: true,
    token: String(coop.runEpoch) + ':' + ++world.gChoiceSerial + ':' + world.circuit.path.length,
    left: 10,
    chosen: {},
  };
  for (const q of gChoicePeople()) q.gChosen = false;
  setMode('classChoice');
  clearInputs();
  audio.stopVoice();
  setOverlay('gClassOverlay');
  gChoiceUI();
  try {
    pres.gClassPad.confirm = !!Array.from(navigator.getGamepads?.() || []).find(Boolean)?.buttons[0]?.pressed;
  } catch {
    pres.gClassPad.confirm = false;
  }
  pres.gClassPad.index = 0;
  pres.gClassPad.axis = 0;
  $('gClass-warrior')?.focus({ preventScroll: true });
  if (coop.running) {
    coopBroadcast(coopSnapshot());
  }
}
export function gChoiceAccept(q, hero, token) {
  const c = world.state.gClassChoice;
  if (
    !c?.active ||
    !isGauntlet() ||
    token !== c.token ||
    !Object.hasOwn(G_HEROES, hero) ||
    !q ||
    q.connected === false ||
    !gChoicePeople().includes(q) ||
    c.chosen[q.pid ?? 0]
  )
    return false;
  c.chosen[q.pid ?? 0] = hero;
  gSetHero(q, hero, false);
  q.gChosen = true;
  if (gChoicePeople().every((q) => c.chosen[q.pid ?? 0])) gChoiceFinish();
  else {
    gChoiceUI();
    if (coop.running) {
      coopBroadcast(coopSnapshot());
    }
  }
  return true;
}
export function gChoiceFinish() {
  const c = world.state.gClassChoice;
  if (!c?.active) return;
  for (const q of gChoicePeople()) {
    const hero = c.chosen[q.pid ?? 0] || gChoiceDefault(q);
    c.chosen[q.pid ?? 0] = hero;
    gSetHero(q, hero, false);
    q.gChosen = true;
    q.gChoiceLeft = 0;
    q.invuln = Math.max(q.invuln || 0, 2.5);
  }
  c.active = false;
  c.left = 0;
  setMode('play');
  world.state.banner = null;
  clearInputs();
  setOverlay(null);
  $('gClassOverlay')?.classList.add('hidden');
  announce('THE GAUNTLET', 'Destroy the generators. Open the gold gate.', '', 1.8);
  canvas.focus({ preventScroll: true });
  updateHUD(true);
  if (coop.running) {
    coopBroadcast(coopSnapshot());
  }
}
export function gChoiceSelect(hero) {
  if (!world.state.gClassChoice?.active || !Object.hasOwn(G_HEROES, hero)) return;
  if (coop.running && coop.role === 'client') {
    coopSend(coop.hostLink, { t: 'gclass', token: world.state.gClassChoice.token, hero });
    return;
  }
  gChoiceAccept(coop.running ? coopLocal() : world.p, hero, world.state.gClassChoice.token);
}
export function gChoiceUI() {
  const el = $('gClassOverlay');
  if (!el) return;
  const c = world.state?.gClassChoice,
    active = isGauntlet() && c?.active && ['classChoice', 'play'].includes(world.state.mode);
  el.classList.toggle('hidden', !active);
  if (!active) return;
  const q = coop.running ? coopLocal() : world.p,
    chosen = c.chosen[q.pid ?? 0],
    eligible = gChoicePeople(world.p).includes(q),
    n = gChoicePeople(world.p).length,
    ready = gChoicePeople(world.p).filter((q) => c.chosen[q.pid ?? 0]).length;
  $('gClassTimer').textContent =
    (chosen ? 'START IN ' : 'AUTO: ' + G_HEROES[gChoiceDefault(q)].name + ' IN ') +
    Math.max(0, c.left).toFixed(1) +
    's';
  $('gClassStatus').textContent = !eligible
    ? 'WAITING FOR THE TEAM'
    : chosen
      ? G_HEROES[chosen].name + ' SELECTED' + (n > 1 ? ' / ' + ready + '/' + n + ' READY' : '')
      : 'Choose one class. Combat is paused.';
  for (const b of el.querySelectorAll('[data-gclass]')) {
    b.disabled = !!chosen || !eligible;
    b.setAttribute('aria-pressed', String(b.dataset.gclass === chosen));
  }
  $('coopWait').hidden = true;
}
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

export function update(dt) {
  world.simSteps++;
  if (world.state.gClassChoice?.active && isGauntlet() && (coop.running || coop.role !== 'client')) {
    if (!coop.running || coop.role === 'host') {
      setMode('classChoice');
      if (!document.hidden) world.state.gClassChoice.left = Math.max(0, world.state.gClassChoice.left - dt);
      if (
        world.state.gClassChoice.left <= 0.00001 ||
        gChoicePeople().every((q) => world.state.gClassChoice.chosen[q.pid ?? 0])
      )
        gChoiceFinish();
    }
    gChoiceUI();
    return;
  }
  return updateArcade(dt);
}

export function coopReceiveState(msg) {
  const previous = coop.lastSnapshot;
  coopReceiveStateLocal(msg);
  if (coop.lastSnapshot === previous) {
    // WHY: counters are created on first use; adding keys to the coop literal would change every golden replay.
    if (msg.epoch === coop.runEpoch && msg.seq > previous) {
      coop.stats.rejected = (coop.stats.rejected || 0) + 1;
      coop.rejectedAt = performance.now();
    }
    return;
  }
  if (isGauntlet() && world.state.gClassChoice?.active) {
    coop.localMenu = null;
    setMode('classChoice');
    setOverlay('gClassOverlay');
    gChoiceUI();
  } else $('gClassOverlay')?.classList.add('hidden');
}

export function refineSetup() {
  const panel = document.createElement('div');
  panel.id = 'gClassOverlay';
  panel.className = 'overlay hidden';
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
    const b = e.target.closest('[data-gclass]');
    if (b && !b.disabled) gChoiceSelect(b.dataset.gclass);
  });
  keyRoute((e) => {
    if (world.state?.mode !== 'classChoice') return;
    if (e.code === 'Tab') {
      const list = [...panel.querySelectorAll('button:not(:disabled)')];
      if (!list.length) {
        e.preventDefault();
        panel.focus();
      } else {
        const i = list.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) {
          e.preventDefault();
          list.at(-1).focus();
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
