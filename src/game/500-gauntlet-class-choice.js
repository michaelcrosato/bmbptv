
// A host-owned, bounded entry choice. No combat, cooldown, food or protection timer runs here.
let gChoiceSerial = 0;
function gChoicePeople() {
  return coop.running ? coop.players.filter((q) => q.connected && coopLife(q) > 0) : [p];
}
function gChoiceDefault(q) {
  return G_HEROES[q.gHero] ? q.gHero : 'warrior';
}
function gChoiceBegin() {
  if (!isGauntlet() || gState()?.stage === 'clear' || (dev.active && dv('gnt.skipClassChoice', false))) return;
  if (coop.running && coop.role === 'client') return;
  state.gClassChoice = {
    active: true,
    token: String(coop.runEpoch) + ':' + ++gChoiceSerial + ':' + circuit.path.length,
    left: 10,
    chosen: {},
  };
  for (const q of gChoicePeople()) q.gChosen = false;
  state.mode = 'classChoice';
  clearInputs();
  audio.stopVoice();
  setOverlay('gClassOverlay');
  gChoiceUI();
  try {
    gClassPad.confirm = !!Array.from(navigator.getGamepads?.() || []).find(Boolean)?.buttons[0]?.pressed;
  } catch {
    gClassPad.confirm = false;
  }
  gClassPad.index = 0;
  gClassPad.axis = 0;
  $('gClass-warrior')?.focus({ preventScroll: true });
  if (coop.running) {
    coopSave();
    coopBroadcast(coopSnapshot());
  }
}
function gChoiceAccept(q, hero, token) {
  const c = state.gClassChoice;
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
      coopSave();
      coopBroadcast(coopSnapshot());
    }
  }
  return true;
}
function gChoiceFinish() {
  const c = state.gClassChoice;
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
  state.mode = 'play';
  state.banner = null;
  clearInputs();
  setOverlay(null);
  $('gClassOverlay')?.classList.add('hidden');
  announce('THE GAUNTLET', 'Destroy the generators. Open the gold gate.', '', 1.8);
  canvas.focus({ preventScroll: true });
  updateHUD(true);
  if (coop.running) {
    coopSave();
    coopBroadcast(coopSnapshot());
  }
}
function gChoiceSelect(hero) {
  if (!state.gClassChoice?.active || !Object.hasOwn(G_HEROES, hero)) return;
  if (coop.running && coop.role === 'client') {
    coopSend(coop.hostLink, { t: 'gclass', token: state.gClassChoice.token, hero });
    return;
  }
  gChoiceAccept(coop.running ? coopLocal() : p, hero, state.gClassChoice.token);
}
function gChoiceUI() {
  const el = $('gClassOverlay');
  if (!el) return;
  const c = state?.gClassChoice,
    active = isGauntlet() && c?.active && ['classChoice', 'netwait', 'play'].includes(state.mode);
  el.classList.toggle('hidden', !active);
  if (!active) return;
  const q = coop.running ? coopLocal() : p,
    chosen = c.chosen[q.pid ?? 0],
    eligible = gChoicePeople().includes(q),
    n = gChoicePeople().length,
    ready = gChoicePeople().filter((q) => c.chosen[q.pid ?? 0]).length;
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
let gClassPad = { axis: 0, confirm: false, index: 0, next: 0 };
function gChoicePad() {
  if (state.mode !== 'classChoice') {
    if (gClassPad.cols || gClassPad.axis || gClassPad.confirm || gClassPad.index || gClassPad.next)
      gClassPad = { axis: 0, confirm: false, index: 0, next: 0 };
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
    gClassPad.confirm = confirm;
    return true;
  }
  const cols =
    gClassPad.cols ||
    (gClassPad.cols = getComputedStyle($('gClassOverlay').querySelector('.gclass-grid')).gridTemplateColumns.split(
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
  if (focused >= 0) gClassPad.index = focused;
  if (dir && (dir !== gClassPad.axis || now >= gClassPad.next)) {
    gClassPad.index = (gClassPad.index + dir + buttons.length) % buttons.length;
    buttons[gClassPad.index].focus({ preventScroll: true });
    gClassPad.next = now + 220;
  }
  gClassPad.axis = dir;
  if (confirm && !gClassPad.confirm) gChoiceSelect(buttons[gClassPad.index].dataset.gclass);
  gClassPad.confirm = confirm;
  padPrevious = {
    confirm,
    start: !!pad.buttons[9]?.pressed,
    back: !!pad.buttons[1]?.pressed,
    map: !!pad.buttons[8]?.pressed,
  };
  return true;
}
const refineGStart = gStart;
gStart = function () {
  refineGStart();
  gChoiceBegin();
};
const refineDevStart = devStart;
devStart = function (...args) {
  refineDevStart(...args);
  if (state.gClassChoice?.active) {
    state.mode = 'classChoice';
    setOverlay('gClassOverlay');
    gChoiceUI();
  }
};
const refineUpdate = update;
update = function (dt) {
  if (state.gClassChoice?.active && isGauntlet()) {
    if (!coop.running || coop.role === 'host') {
      state.mode = 'classChoice';
      if (!document.hidden) state.gClassChoice.left = Math.max(0, state.gClassChoice.left - dt);
      if (state.gClassChoice.left <= 0.00001 || gChoicePeople().every((q) => state.gClassChoice.chosen[q.pid ?? 0]))
        gChoiceFinish();
    }
    gChoiceUI();
    return;
  }
  return refineUpdate(dt);
};
const refineCoopMessage = coopMessage;
coopMessage = function (link, msg) {
  if (msg?.t === 'gclass') {
    if (coop.role === 'host' && coop.running && link?.accepted) {
      const q = coop.players.find((q) => q.pid === link.pid && q.connected);
      gChoiceAccept(q, msg.hero, msg.token);
    }
    return;
  }
  return refineCoopMessage(link, msg);
};
const refineCoopReceive = coopReceiveState;
coopReceiveState = function (msg) {
  const previous = coop.lastSnapshot;
  refineCoopReceive(msg);
  if (coop.lastSnapshot === previous) return;
  if (isGauntlet() && state.gClassChoice?.active) {
    coop.localMenu = null;
    state.mode = 'classChoice';
    setOverlay('gClassOverlay');
    gChoiceUI();
  } else $('gClassOverlay')?.classList.add('hidden');
};
const refineHUD = updateHUD;
updateHUD = function (...args) {
  refineHUD(...args);
  gChoiceUI();
  syncBossHint();
};
function refineSetup() {
  const style = document.createElement('style');
  style.textContent = `
 #gClassOverlay{background:#04101add;z-index:25!important}
 #gClassOverlay .modal-card{width:min(680px,100%);text-align:center;padding:20px!important}
 #gClassOverlay h2{font-size:29px!important;margin:4px 0 10px!important}
 #gClassOverlay .card-eyebrow{margin-bottom:8px}
 .gclass-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0}
 .gclass-grid button{min-height:113px;padding:14px 10px;background:#132832;border:1px solid #4e6562;text-align:left;color:#d9e8df;touch-action:manipulation}
 .gclass-grid button:hover,.gclass-grid button:focus-visible,.gclass-grid button[aria-pressed=true]{border-color:var(--hero);background:#1e373d}
 .gclass-grid b{display:block;font:24px var(--display);color:var(--hero);margin:0 0 8px}
 .gclass-grid strong{display:block;font:10px var(--mono);color:var(--hero);margin-bottom:7px}
 .gclass-grid span{display:block;font:10px/1.45 var(--mono)}
 #gClassTimer{font:bold 12px var(--mono);color:var(--cyan);font-variant-numeric:tabular-nums}
 #gClassStatus{font-size:10px!important;min-height:15px;margin:8px 0!important}
 @media(max-height:460px) and (min-width:600px){#gClassOverlay .modal-card{width:100%;padding:12px!important}.gclass-grid{grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:8px 0}.gclass-grid button{min-height:102px;padding:10px 8px}.gclass-grid b{font-size:22px}#gClassOverlay h2{font-size:23px!important;margin:0 0 6px!important}}
 `;
  document.head.append(style);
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
  window.addEventListener(
    'keydown',
    (e) => {
      if (state?.mode !== 'classChoice') return;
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
    },
    true,
  );
  // Existing room hints reflect the new rules, without adding an intro screen.
  ROOMS.tilt.challenge =
    'Clear three 192-enemy assaults and break all nine targets. Then defeat all three Tilt Engine phases. Steel balls damage the open core.';
  ROOMS.tilt.spawn = '576 attackers in three assaults / 20 per group / 120 active maximum';
  ROOMS.gauntlet.challenge =
    'Choose one of four classes. Destroy four generators, open the gold gate, and defeat the three-phase Hollow King.';
}

const MENU_REFRESH_CSS = `/* Menu refresh. These rules do not change the arena or its controls. */
.boss-hint{position:absolute;z-index:5;top:calc(101px + var(--safe-top));left:50%;transform:translateX(-50%);width:max-content;max-width:calc(100% - 32px);margin:0;padding:5px 9px;border:1px solid #bba35f66;border-radius:3px;background:#081821e6;color:#f8e39a;font:700 11px/1.4 var(--mono);text-align:center;pointer-events:none}
.boss-hint.protected{top:calc(117px + var(--safe-top))}.boss-hint[hidden]{display:none}
.coop-perk-choice{margin:16px 0}.coop-seat-perk{display:block;font:9px/1.5 var(--mono);color:#a5d8cb;margin-top:3px}
body.menu-ui{--menu-font:"Segoe UI",system-ui,sans-serif;--menu-border:#35505a;--menu-muted:#a0b6bc;--menu-surface:#10232d;--menu-ink:#e8efdf;--menu-accent:#f4cf61}
.menu-ui .overlay{padding:calc(22px + var(--safe-top)) calc(22px + var(--safe-right)) calc(22px + var(--safe-bottom)) calc(22px + var(--safe-left));background:#041019dc;backdrop-filter:blur(5px)}
.menu-ui #titleOverlay{background:linear-gradient(90deg,#041019aa,#04101977,#041019aa);backdrop-filter:blur(2px)}
.menu-ui .overlay.hidden,.menu-ui .overlay [hidden]{display:none!important}
.menu-ui .overlay :is(button,a,input,select,summary):focus-visible{outline:3px solid #8aefe0!important;outline-offset:3px}
.menu-ui .overlay :is(button,select,input,summary){touch-action:manipulation}
.menu-ui .overlay select,.menu-ui .overlay input:not([type=checkbox]):not([type=range]){min-height:44px;border:1px solid #46636c;background:#081b25;color:#e6efe7;padding:10px 12px;font:14px var(--menu-font);border-radius:3px;max-width:100%}
.menu-ui .overlay select{width:100%}
.menu-ui .overlay .secondary{min-height:44px;padding:11px 16px;font:700 13px/1.4 var(--menu-font)!important;letter-spacing:.35px;background:#192f39;border-color:#405d66;border-radius:3px}
.menu-ui .overlay .primary{border-radius:3px;box-shadow:0 3px 0 #97773d;letter-spacing:.7px;line-height:1.4;transform:none;transition:background .1s}
.menu-ui .overlay .tool{font:700 12px/1.5 var(--menu-font);min-height:44px}
.menu-ui .overlay .text-button{font-size:13px;letter-spacing:.2px;min-height:44px}
.menu-ui .overlay p{font-family:var(--menu-font);font-size:14px;line-height:1.65}
.menu-ui #titleOverlay .title-card{width:1040px!important;max-width:100%;max-height:100%;padding:28px 32px 18px!important;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;text-align:left;transform:none!important;border:1px solid #5b756d;box-shadow:0 0 0 5px #0817209c,0 20px 85px #0006;background:linear-gradient(125deg,#172c35fa,#0c1c27fc 65%);scrollbar-width:thin;scrollbar-color:#526c6d #0b1c25}
.menu-ui #titleOverlay .title-card:before,.menu-ui #titleOverlay .title-card:after{display:none}
.menu-mast{display:flex;align-items:flex-start;justify-content:space-between;gap:20px;margin-bottom:24px}
.menu-brand-line{display:flex;align-items:center;gap:9px;font:bold 12px/1.5 var(--menu-font);letter-spacing:2px;color:#95d9c9}
.menu-brand-line:before{content:'';display:block;width:8px;height:8px;background:var(--yellow);box-shadow:4px 4px 0 #8a6c38}
.menu-ui #titleOverlay h1{font:900 48px/.98 var(--display);letter-spacing:-1px;color:var(--yellow);margin:12px 0 10px;text-shadow:2px 3px 0 #6e522c}
.menu-tagline{color:#adbec0;font:14px/1.6 var(--menu-font);margin:0}
.menu-best{border:1px solid #3a514e;border-top:2px solid #c4ae65;padding:12px 16px;min-width:152px;text-align:right;background:#0d2029;flex-shrink:0}
.menu-best span{display:block;color:#91aaa9;font-size:11px;letter-spacing:1.4px;margin-bottom:7px}
.menu-best b{font:700 19px var(--menu-font);color:var(--yellow);font-variant-numeric:tabular-nums}
.menu-section-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;min-height:24px}
.menu-section-head h2{font:700 12px/1.5 var(--menu-font);color:#bdcdc8;letter-spacing:1.7px;margin:0}
.menu-section-head h2 span{color:#68878a;margin-right:9px}
.menu-ui #titleMap{font-size:12px;min-height:24px;padding:0;line-height:1.5;letter-spacing:.3px;text-decoration:none}
.menu-ui #titleMap:hover{text-decoration:underline;text-underline-offset:4px}
.menu-mode-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.menu-ui #titleOverlay .menu-mode{position:relative;display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;width:100%;min-height:154px;margin:0!important;padding:18px 22px!important;gap:12px;text-align:left;overflow:hidden;border:1px solid #679d92;border-radius:3px;background:linear-gradient(120deg,#203c40,#132d37);color:#dcf4e8;box-shadow:0 3px 0 #08141b;font:14px var(--menu-font);letter-spacing:0;transition:background .15s,transform .15s,border-color .15s}
.menu-ui #titleOverlay .menu-mode:hover{transform:translateY(-2px);border-color:#9cf3d7;background:#23444a}
.menu-ui #titleOverlay .menu-mode--primary{background:linear-gradient(110deg,#f4cf61,#f7d879);color:#17262c;border-color:#ffe9ac;box-shadow:0 3px 0 #a07c3f}
.menu-ui #titleOverlay .menu-mode--primary:hover{background:#ffe395;border-color:#fff2ca}
.menu-mode-top{position:relative;z-index:1;display:block}
.menu-mode-kicker{display:block;font:700 11px/1.4 var(--menu-font);letter-spacing:1.8px;opacity:.8;margin-bottom:9px}
.menu-mode-title{display:block;font:900 28px/1.1 var(--display);letter-spacing:.3px}
.menu-ui #titleOverlay .menu-mode small{display:block;font:14px/1.5 var(--menu-font);letter-spacing:0;margin-top:7px;max-width:90%}
.menu-mode-action{display:flex;align-items:center;gap:10px;font:700 12px/1.4 var(--menu-font);letter-spacing:.7px}
.menu-mode-action svg{width:17px;height:17px}
.menu-mode-art{position:absolute;right:18px;top:23px;opacity:.16;pointer-events:none}
.menu-mode-art svg{width:82px;height:82px;stroke-width:1.1}
.menu-featured{margin-top:25px;padding-top:20px;border-top:1px solid #35505a}
.menu-section-note{color:#91aaa9;font:12px/1.4 var(--menu-font);margin:0}
.menu-theme-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
.menu-ui #titleOverlay .menu-theme{--theme:#92bd85;position:relative;display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;gap:12px;min-height:153px;width:100%;margin:0!important;padding:15px 14px!important;text-align:left;border:1px solid #365059!important;border-top:2px solid var(--theme)!important;border-radius:3px;background:#10242e!important;color:#e5ece4!important;font:14px var(--menu-font)!important;letter-spacing:0!important;transition:background .15s,border-color .15s,transform .15s}
.menu-ui #titleOverlay .menu-theme:hover{background:#1a333d!important;border-color:var(--theme)!important;transform:translateY(-2px);box-shadow:none}
.menu-theme-symbol{display:flex;align-items:center;justify-content:space-between;width:100%;color:var(--theme)}
.menu-theme-symbol svg{width:28px;height:28px;stroke-width:1.5}
.menu-theme-index{font:12px var(--menu-font);opacity:.65}
.menu-theme-name{display:block;font:700 14px/1.3 var(--menu-font);letter-spacing:0}
.menu-theme-kind{display:block;font:12px/1.5 var(--menu-font);color:#9cb6bb;margin-top:5px}
.menu-theme-open{font:700 11px/1.5 var(--menu-font);letter-spacing:.4px;color:var(--theme)}
.menu-utility-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;padding-top:20px;margin-top:21px;border-top:1px solid #35505a}
.menu-ui #titleOverlay .menu-utility{display:flex;align-items:center;gap:10px;text-align:left;min-height:49px;padding:8px 10px;border:1px solid transparent;background:transparent;color:#bdcfd0;font:700 13px/1.3 var(--menu-font)!important;letter-spacing:0!important;margin:0!important;width:100%;border-radius:3px}
.menu-ui #titleOverlay .menu-utility:hover{background:#19323b;border-color:#375861;color:#dcfff1}
.menu-utility svg{width:21px;height:21px;color:#83bfbc}
.menu-utility small{display:block;color:#8ca6ac;font:12px/1.5 var(--menu-font);margin-top:3px}
.menu-title-foot{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:9px;padding-top:8px}
.menu-ui #titleOverlay .menu-title-foot .text-button{color:#8da7a9;font-size:12px;min-height:36px;text-decoration:none;padding:7px 0;margin:0;width:auto;border:0;background:none}
.menu-ui #titleOverlay .menu-title-foot .text-button:hover{color:var(--yellow)}
.menu-ui .policy-links{display:flex;gap:16px;margin:0;font-size:11px;letter-spacing:.4px}
.menu-ui .policy-links a{display:inline-flex;align-items:center;min-height:36px;color:#89a1a7;text-underline-offset:4px}
/* Shared dialog structure: fixed header and actions, one scroll area. */
.menu-ui .overlay .menu-dialog{display:flex;flex-direction:column;min-height:0;max-width:100%;max-height:100%;width:780px;overflow:hidden;padding:0!important;text-align:left;border:1px solid #4c6b70;border-top:2px solid var(--menu-accent);border-radius:4px;background:linear-gradient(125deg,#142933,#0c1e29);box-shadow:0 16px 70px #0007}
.menu-header{display:flex;align-items:flex-start;justify-content:space-between;gap:20px;padding:22px 26px 19px;border-bottom:1px solid #304b56;flex:none;background:#132a34}
.menu-header>div{min-width:0}
.menu-ui .menu-header .card-eyebrow{color:#8dbab4;font:700 11px/1.5 var(--menu-font)!important;letter-spacing:1.5px;margin:0 0 9px!important}
.menu-ui .menu-header h2{color:#f3d477;font:900 32px/1.1 var(--display)!important;letter-spacing:.2px!important;margin:0!important}
.menu-ui .menu-header p{color:#9fb8bd;font:13px/1.6 var(--menu-font)!important;margin:9px 0 0!important;max-width:560px}
.menu-header>button{flex:none;margin:0!important;min-width:74px}
.menu-body{padding:24px 26px;overflow:auto;min-height:0;overscroll-behavior:contain;touch-action:pan-y;scrollbar-width:thin;scrollbar-color:#56787a #0a1d27}
.menu-body>p:first-child{margin-top:0}
.menu-footer{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:17px 26px 20px;border-top:1px solid #304b56;flex:none;background:#10252f}
.menu-footer .primary{width:auto;min-width:200px}
.menu-ui .menu-footer p{color:#9bb4b8;font:13px/1.5 var(--menu-font)!important;margin:0!important}
.menu-footer .secondary{margin:0!important}
.menu-tabs{display:flex;gap:5px;padding:12px 26px 0;flex:none;background:#132a34;border-bottom:1px solid #304b56}
.menu-tabs button{position:relative;min-height:44px;padding:10px 17px;border:0;border-bottom:3px solid transparent;background:transparent;color:#9fb8bd;font:700 13px var(--menu-font);letter-spacing:.3px}
.menu-tabs button[aria-selected=true]{color:#d9eee5;border-bottom-color:var(--yellow);background:#1b343e}
.menu-tabs button:hover{color:#fff}
.menu-ui .menu-body .small-print{font-size:13px!important;line-height:1.65!important;color:#99b1b8!important}
.menu-panel-title{font:700 12px/1.4 var(--menu-font);letter-spacing:1.3px;color:#93b9b9;margin:0 0 15px}
/* Theme guides. */
.menu-ui .theme-dialog{--menu-accent:var(--theme);width:800px!important}
.theme-intro{display:flex;gap:18px;align-items:center;padding:18px;background:#0a1d27;border:1px solid #314c55;margin-bottom:21px}
.theme-intro>svg{width:48px;height:48px;stroke:var(--theme);flex:none;stroke-width:1.3}
.menu-ui .theme-intro p{margin:0!important;color:#c3d4d3;font-size:14px!important;line-height:1.7}
.theme-rule-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.theme-rule{padding:16px;border:1px solid #314b56;background:#112730}
.theme-rule-number{font:700 12px var(--menu-font);color:var(--theme)}
.theme-rule h3{font:700 13px/1.5 var(--menu-font);margin:12px 0 8px;color:#e3ece3}
.menu-ui .theme-rule p{font-size:13px!important;color:#a7bdc2;margin:0!important}
.menu-details{margin-top:20px;border-top:1px solid #35515a;padding-top:4px}
.menu-details summary{min-height:44px;padding:13px 0;cursor:pointer;color:#b6d2ce;font:700 13px/1.5 var(--menu-font)}
.menu-details p{color:#adc3c8;font-size:13px!important;margin:4px 0 12px}
.menu-details summary::marker{color:var(--cyan)}
/* Pause menu and settings. */
.menu-ui #pauseOverlay .menu-dialog{width:760px}
.menu-pause-layout{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:24px}
.menu-action-list{display:flex;flex-direction:column;gap:9px}
.menu-ui .menu-action-list>button{width:100%;margin:0!important;text-align:left;display:flex;align-items:center;justify-content:space-between;padding:13px 16px}
.menu-action-list>button::after{content:'→';opacity:.5}
.menu-run-aside{border:1px solid #34505a;background:#0b202a;padding:18px}
.menu-run-score{font:700 26px var(--menu-font);color:var(--yellow);margin:3px 0 12px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.menu-run-meta{font:13px/1.8 var(--menu-font);color:#b0c8c9}
.menu-ui #pauseOverlay .run-boosts{margin:16px 0 0;padding-top:15px;line-height:1.8;border-color:#34505a}
.menu-ui #pauseOverlay .run-boosts h3{margin:0 0 8px;font-size:12px}
.menu-ui #pauseOverlay .run-boosts p{font-size:13px!important;line-height:1.65!important;margin:8px 0!important;color:#99b1b5}
.menu-pause-more{margin:12px 0 0}
.menu-pause-more button{width:100%;margin:6px 0!important}
.menu-pause-exit{display:flex;gap:8px;flex-wrap:wrap}
.menu-ui #menuSettingsOverlay .menu-dialog{width:650px}
.menu-ui #menuSettingsOverlay .menu-body{height:350px;min-height:0}
.menu-ui #menuSettingsOverlay .settings{display:flex;align-items:center;gap:18px;min-height:61px;padding:9px 0;border-bottom:1px solid #2d4852;margin:0!important;letter-spacing:.15px;font-size:13px!important}
.menu-ui #menuSettingsOverlay label{font:700 13px/1.5 var(--menu-font);color:#bdd0d0}
.menu-ui #menuSettingsOverlay input[type=range]{width:160px;min-width:80px;max-width:40%;accent-color:var(--cyan)}
.menu-ui #menuSettingsOverlay input[type=checkbox]{width:23px;height:23px;accent-color:var(--cyan)}
.menu-ui #menuSettingsOverlay output{min-width:39px;color:var(--yellow);font:13px var(--menu-font);text-align:right;font-variant-numeric:tabular-nums}
.menu-ui #menuSettingsOverlay .pause-tools{margin:17px 0 0;padding:0;border:0;justify-content:flex-start}
.menu-ui #menuSettingsOverlay .touch-setting{display:none}
.menu-ui.touch-mode #menuSettingsOverlay .touch-setting{display:flex}
.menu-settings-note{color:#9fb7bb;font:13px/1.7 var(--menu-font);margin:18px 0 0}
.menu-perk-help{display:grid;gap:12px;list-style:none;padding:0;margin:0}.menu-perk-help b{display:block;color:#dbebe1;font-size:13px}.menu-perk-help li{font:14px/1.6 var(--menu-font)}
.menu-key-table{display:grid;grid-template-columns:108px 1fr;gap:0;font:14px/1.7 var(--menu-font);margin:0}
.menu-key-table dt,.menu-key-table dd{padding:12px 0;border-bottom:1px solid #2d4852;margin:0}
.menu-key-table dt{color:#7fe0ce;font-weight:bold}
.menu-key-table dd{color:#c1d1d0}
.menu-key-table .key{min-width:24px;display:inline-block;margin:1px 0 3px}
.menu-ui #howOverlay .menu-dialog{width:820px}
.menu-ui #howOverlay .how-grid{grid-template-columns:145px 1fr;gap:0;margin:0;font:14px/1.75 var(--menu-font)!important}
.menu-ui #howOverlay .how-grid dt,.menu-ui #howOverlay .how-grid dd{padding:13px 0;border-bottom:1px solid #304b56}
.menu-ui #howOverlay .how-grid dt{font-size:13px;padding-right:16px;color:#80d7c8}
.menu-ui #howOverlay .how-grid dd{color:#c0d1cf}
.menu-ui #howOverlay .how-goal{font-size:14px!important;background:#15332f;border-color:#44665c;padding:14px;margin:0 0 18px}
/* Playtest circuit: one main path, with optional secret clues per level. */
.menu-ui #mapOverlay .menu-dialog{width:1080px}
.menu-ui #mapOverlay .map-head{margin:0;position:static}
.menu-ui .map-layout{grid-template-columns:minmax(0,1fr) 300px;gap:24px}
.menu-ui .map-name{font-size:17px}.menu-ui .compact-map .map-name{font:700 16px var(--menu-font);letter-spacing:0}.menu-ui .compact-map .map-status{font:600 11px var(--menu-font);letter-spacing:0}
.menu-ui .map-key{font-size:11px;gap:12px;margin:14px 0 0}
.menu-ui .map-detail p{font-size:14px;line-height:1.65}.menu-ui .map-secret span{font:13px/1.6 var(--menu-font)}.menu-ui .map-secret strong{font:700 12px/1.6 var(--menu-font)}.menu-ui .map-link:not(.used){stroke:#89a7ad;opacity:.7}.menu-ui .map-detail p.map-spawn{font-size:12px}
.menu-ui .map-instruction,.menu-ui .map-trail{font-size:12px;line-height:1.65}
.menu-map-picker{display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px 16px;align-items:center;margin:0;padding:18px 26px;flex:none;border-bottom:1px solid var(--menu-border)}
.menu-map-picker label{font:700 12px var(--menu-font);color:#a6c4c4;letter-spacing:.7px}
.menu-ui .menu-map-picker p{grid-column:2;margin:0;color:var(--menu-muted);font-size:12px}
.menu-map-exits{border-top:1px solid var(--menu-border);margin-top:20px;padding-top:18px;display:grid;gap:8px}
.menu-map-exits h3{margin:0 0 4px}.menu-ui .menu-map-exits button{display:flex;align-items:center;gap:10px;text-align:left;width:100%;font-size:12px!important;margin:0}
.menu-map-exits button span:first-child{font:700 10px var(--mono);color:#86d8c8;min-width:35px}.menu-map-exits button span:last-child{margin-left:auto}
/* Records: stats first, account setup in its own section. */
.menu-ui #recordsOverlay .menu-dialog{width:960px}
.menu-ui #recordsOverlay .records-head{margin:0}
.menu-ui #recordsOverlay .record-nav{flex:none;display:flex;margin:0;padding:10px 26px 0;gap:6px;flex-wrap:wrap;background:#132a34;border-bottom:1px solid var(--menu-border)}
.menu-ui #recordsOverlay .record-nav button{flex:1;min-height:44px;margin:0;padding:10px 12px;font:700 12px var(--menu-font);letter-spacing:.3px;border:0;border-bottom:3px solid transparent;background:transparent;color:#aec5c8}
.menu-ui #recordsOverlay .record-nav button[aria-pressed=true]{color:#ffe39a;border-bottom-color:var(--yellow);background:#20363c}
.menu-ui #recordsOverlay .record-nav button.menu-needs-attention{box-shadow:inset 0 2px #e7ac83}
.menu-ui #recordsOverlay .record-hero{margin:0 0 22px;gap:12px}.menu-ui #recordsOverlay .record-hero span{font:700 11px var(--menu-font);letter-spacing:.6px}
.menu-record-groups{display:grid;grid-template-columns:1fr 1fr;gap:20px 26px}
.menu-record-groups>section{padding:18px;border:1px solid var(--menu-border);background:#0c222c;min-width:0}
.menu-record-groups .menu-panel-title{margin-bottom:12px;color:#8bd9c8}
.menu-ui #recordsOverlay .record-stat-list{display:block;font:14px/1.6 var(--menu-font);margin:0}
.menu-ui #recordsOverlay .record-stat-list>div{display:flex;justify-content:space-between;gap:14px;padding:7px 0;border-bottom:1px solid #29434c}
.menu-ui #recordsOverlay .record-stat-list dt,.menu-ui #recordsOverlay .record-stat-list dd{font-size:inherit}.menu-ui #recordsOverlay .record-stat-list>div:last-child{border:0}.menu-ui #recordsOverlay .record-stat-list dd{margin:0;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.menu-ui #recordsOverlay .record-account{margin:0;padding:20px;background:#0b202a;border:1px solid var(--menu-border);align-items:center;flex-wrap:wrap}
.menu-ui #recordsOverlay .record-account p{font-size:14px!important;max-width:540px}.menu-ui #recordsOverlay .record-account>div{flex:1 1 100%}
.menu-ui #recordsOverlay .record-profile{margin-top:20px;gap:18px;padding:20px;background:#132c35;border-color:var(--menu-border)}
.menu-ui #recordsOverlay .record-profile label{font:14px/1.6 var(--menu-font)}.menu-ui #recordsOverlay .record-profile input[type=checkbox]{width:22px;height:22px;flex:none}
.menu-ui #recordsOverlay .policy-links{margin-top:12px;justify-content:flex-start}
.menu-ui .menu-record-status{padding-top:13px;padding-bottom:13px}.menu-ui .menu-record-status p{font-size:12px!important}
.menu-ui .record-board-tools{align-items:flex-end;gap:16px}.menu-ui .record-board-tools label{font:700 12px var(--menu-font);color:#a7c4c6}.menu-ui .record-board-tools select{margin-top:8px}
.menu-ui #recordBoardStatus{padding:15px 18px;border-left:3px solid #7ccdbb;background:#112d33;margin:20px 0;font-size:14px}.menu-ui #recordBoardStatus:empty{display:none}
.menu-ui .record-table{font:14px/1.5 var(--menu-font)}.menu-ui .record-table th{font-size:11px;letter-spacing:.6px}.menu-ui .record-table th,.menu-ui .record-table td{padding:13px 10px}
.menu-ui .record-prize h3,.menu-ui .record-achievement h3{font:700 14px/1.4 var(--menu-font)}.menu-ui .record-prize p,.menu-ui .record-achievement p{font-size:13px}.menu-ui .record-prize strong,.menu-ui .record-achievement strong,.menu-ui .prize-tag{font:700 11px/1.5 var(--menu-font)}
/* Co-op: shared identity, distinct host/join choices, then a connected party. */
.menu-ui #coopOverlay .menu-dialog{width:900px}.menu-ui #coopOverlay .coop-top{margin:0}
.menu-coop-name{display:grid;grid-template-columns:180px minmax(0,1fr);gap:8px 18px;align-items:center;margin-bottom:24px}
.menu-ui .menu-coop-name .coop-label{margin:0}.menu-ui .menu-coop-name p{grid-column:2;margin:0}
.menu-coop-options{display:grid;grid-template-columns:1fr 1fr;gap:18px}
.menu-coop-option{display:flex;flex-direction:column;align-items:stretch;padding:22px;border:1px solid var(--menu-border);background:#0c222c;min-width:0}
.menu-coop-option h3{font:900 25px/1.1 var(--display);color:var(--yellow);margin:0 0 8px}
.menu-ui .menu-coop-option>p{margin:0 0 20px;font-size:14px;color:#afc5c7}
.menu-ui #coopOverlay .coop-label{font:700 12px/1.5 var(--menu-font);letter-spacing:.5px;color:#b6cdce}
.menu-ui #coopOverlay #coopRouteMode{min-height:46px;margin-bottom:0;font-size:13px}
.menu-ui #coopOverlay #coopRouteNote{font:13px/1.6 var(--menu-font);color:#a4c7c0;margin:8px 0 18px}
.menu-ui #coopOverlay #coopHost{margin:auto 0 0;width:100%}.menu-ui #coopOverlay .coop-join{display:flex;flex-wrap:wrap;gap:12px}.menu-ui #coopOverlay #coopCode{width:100%;flex:1 1 100%;text-align:center;letter-spacing:3px}.menu-ui #coopOverlay #coopJoin{width:100%;margin:0}
.menu-ui #coopOverlay #coopNetwork{margin-top:10px}.menu-ui #coopOverlay #coopNetwork summary{font:700 13px/1.5 var(--menu-font);min-height:44px;padding:12px 0}
.menu-ui #coopOverlay .coop-scale{max-width:440px;margin:0 0 16px}.menu-ui .menu-coop-rules p{font-size:14px!important}.menu-ui #coopOverlay #coopStatus{font:13px/1.6 var(--menu-font);margin:0;min-height:0}
.menu-coop-room-settings{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin:22px 0 10px;padding-top:20px;border-top:1px solid var(--menu-border)}
.menu-coop-room-settings .coop-perk-choice{margin:0}.menu-ui #coopOverlay .coop-room-code{margin:0 0 20px}.menu-ui #coopOverlay .coop-seats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.menu-ui #coopOverlay .coop-seat{font-family:var(--menu-font);min-width:0}.menu-ui #coopOverlay .coop-seat-perk{font:12px/1.5 var(--menu-font)}
.menu-coop-room-actions{display:flex;gap:12px;align-items:center}.menu-ui #coopOverlay .menu-coop-room-actions>button{flex:1;margin:0;width:auto}
/* Pre-run choices share the same frame, readable cards and fixed timers. */
.menu-ui #perkOverlay .menu-dialog{width:920px;text-align:left}.menu-ui #perkOverlay .perk-grid{gap:14px;margin:0}
.menu-ui #perkOverlay .perk-choice{display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-start;min-height:208px;border-radius:3px;padding:22px 18px;background:#0d232d}
.menu-ui #perkOverlay .perk-choice:hover{background:#1d383d;border-color:var(--yellow)}
.menu-choice-kicker{display:block;font:700 11px/1.5 var(--menu-font);letter-spacing:.7px;color:#8fbbb5;margin:0 0 20px}
.menu-ui #perkOverlay .perk-choice b{font:900 25px/1.15 var(--display);color:var(--yellow);margin-bottom:12px}
.menu-ui #perkOverlay .perk-choice span{font:14px/1.65 var(--menu-font);color:#c0d4cf}.menu-ui #perkOverlay .perk-choice strong{display:none}
.menu-ui #perkOverlay .perk-countdown{margin:0;border:0;background:none;padding:0;font:700 12px/1.5 var(--mono);letter-spacing:0}
.menu-ui #gClassOverlay .menu-dialog{width:820px;padding:0!important;text-align:left}.menu-ui #gClassOverlay .gclass-grid{gap:14px;margin:0;grid-template-columns:repeat(2,minmax(0,1fr))}
.menu-ui #gClassOverlay .gclass-grid button{display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-start;min-height:170px;padding:20px;border-radius:3px;border-color:#3c5a63;border-top:2px solid var(--hero);background:#0d232d;text-align:left}
.menu-ui #gClassOverlay .gclass-grid button:hover{border-color:var(--hero);background:#1b343d}.menu-ui #gClassOverlay .gclass-grid b{font:900 29px/1.1 var(--display);color:var(--hero)}
.menu-ui #gClassOverlay .gclass-grid strong{font:700 13px/1.5 var(--menu-font);margin:7px 0;color:#e2eadf}.menu-ui #gClassOverlay .gclass-grid span{font:14px/1.55 var(--menu-font);color:#b7cdcc}
.menu-ui #gClassOverlay .menu-choice-kicker{margin-bottom:12px}.menu-ui #gClassOverlay #gClassStatus{font:13px/1.6 var(--menu-font)!important;margin:0!important;color:#b3ccca}.menu-ui #gClassTimer{font:700 12px/1.5 var(--mono);flex:none}
/* Results keep the next action separate from the run summary. */
.menu-ui #endOverlay .menu-dialog{width:680px}.menu-ui #endOverlay .menu-header h2{font-size:36px!important}
.menu-result-score{padding:4px 0 22px;text-align:center}.menu-result-score>span{font:700 12px var(--menu-font);letter-spacing:1.5px;color:#9abdb7}
.menu-ui #endOverlay .result-total{font:900 62px/1.2 var(--display);margin:8px 0 0;color:var(--yellow);overflow-wrap:anywhere}
.menu-ui #endOverlay .result-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:0 0 18px}.menu-ui #endOverlay .result-stats>div{padding:16px 8px;background:#0c222c;border:1px solid var(--menu-border)}
.menu-ui #endOverlay .result-stats b{font:700 22px/1.4 var(--mono);color:#d9eee0}.menu-ui #endOverlay .result-stats span{font:700 11px/1.6 var(--menu-font);letter-spacing:.6px}
.menu-ui #endOverlay .result-line{font:12px/1.6 var(--menu-font);margin:0 0 14px;gap:16px}.menu-ui #endOverlay .result-line b{font:700 13px/1.5 var(--menu-font);text-align:right}
.menu-ui #endOverlay #endNote{font:13px/1.6 var(--menu-font);text-align:center;margin:0;color:#b0c7c6}
.menu-ui .menu-result-footer{display:block}.menu-result-actions,.menu-end-links{display:flex;gap:12px}.menu-ui .menu-result-actions>button,.menu-ui .menu-end-links>button{flex:1;width:auto;min-width:0;margin:0!important}
.menu-end-links{margin-top:12px}.menu-ui .menu-end-links button{font-size:12px!important}.menu-result-more{margin-top:18px}.menu-result-more summary{min-height:36px;padding:8px 0}.menu-ui #endOverlay #devEnd{margin:4px 0 0;width:100%}
.menu-ui #endOverlay #coopEndLeave{margin-top:16px;width:100%}
.menu-ui #menuConfirmOverlay .menu-dialog{width:540px;--menu-accent:#e9b184}.menu-ui #menuConfirmOverlay .menu-header h2{font-size:29px!important}
.menu-ui #menuConfirmOverlay .menu-body p{font:14px/1.8 var(--menu-font)!important;color:#becfce;margin:0}.menu-ui #menuConfirmOverlay .menu-footer{justify-content:flex-end}
/* Developer tools: grouped launch presets and one section selector on small screens. */
.menu-ui #devOverlay .dev-shell{border-top:2px solid #dcba78;border-radius:4px;background:#102630;font-family:var(--menu-font)}
.menu-ui #devOverlay .dev-head{background:#132a34}.menu-ui #devOverlay .dev-head h2{font-size:32px;letter-spacing:0}.menu-ui #devOverlay .dev-head p{font-size:12px}
.menu-ui #devOverlay .dev-sidebar{width:220px}.menu-ui #devOverlay .dev-sidebar button{font:600 13px/1.4 var(--menu-font);padding:10px;min-height:42px}.menu-ui #devOverlay .dev-sidebar-note{font:12px/1.6 var(--menu-font);padding:16px 10px 0}
.menu-ui #devOverlay .dev-shell button{font-family:var(--menu-font);font-size:12px;letter-spacing:.2px;min-height:44px}.menu-ui #devOverlay .dev-shell label{font-size:14px}
.menu-ui #devOverlay .dev-shell h3,.menu-ui #devOverlay .dev-group>summary{font:700 14px/1.5 var(--menu-font)}
.menu-ui #devOverlay .dev-field label small{font-size:11px;color:#9bb9be}.menu-ui #devOverlay .dev-help{font:12px/1.6 var(--menu-font);color:#9bb9be}.menu-ui #devOverlay .dev-shell p{font-family:var(--menu-font);font-size:13px;color:#a6c0c3}
.menu-ui #devOverlay .dev-reset{font-size:11px;min-height:36px}.menu-ui #devOverlay .dev-status-row{font-size:12px}.menu-ui #devOverlay .dev-number-note{font-size:11px}
.menu-dev-presets{display:grid;gap:20px;margin-bottom:24px}.menu-ui #devOverlay .menu-dev-presets h3{font:700 11px var(--menu-font);letter-spacing:1px;color:#8bc9bc;margin:0 0 10px}
.menu-dev-preset-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.menu-ui #devOverlay .menu-dev-preset-grid button{padding:12px 10px;text-align:left;border-left:2px solid #72b7a9;background:#142e37;font-size:12px}
.menu-dev-section{display:none;padding:12px 16px;border-bottom:1px solid var(--menu-border);gap:12px;align-items:center}.menu-dev-section label{white-space:nowrap;font:700 11px var(--menu-font)!important;color:#a4c6c4}
@media(min-width:901px) and (max-height:780px){
 .menu-ui #titleOverlay .title-card{padding:22px 28px 12px!important}.menu-mast{margin-bottom:17px}.menu-ui #titleOverlay h1{font-size:43px;margin-top:10px}.menu-ui #titleOverlay .menu-mode{min-height:140px;padding:16px 20px!important}.menu-featured{margin-top:19px;padding-top:16px}.menu-ui #titleOverlay .menu-theme{min-height:143px;padding:13px!important}.menu-utility-grid{margin-top:17px;padding-top:13px}.menu-title-foot{margin-top:5px;padding-top:2px}
}
@media(max-width:900px){.menu-theme-grid{gap:8px}.menu-ui #titleOverlay .title-card{padding:24px!important}.menu-ui #titleOverlay .menu-theme{padding:12px 10px!important}.menu-theme-name{font-size:14px}.menu-utility-grid{gap:5px}.menu-ui #titleOverlay .menu-utility{font-size:12px!important;padding:8px 5px;gap:7px}.menu-ui #titleOverlay h1{font-size:43px}.menu-ui .map-layout{grid-template-columns:minmax(0,1fr) 270px}}
@media(max-width:700px){
 .menu-ui .overlay{padding:calc(12px + var(--safe-top)) calc(12px + var(--safe-right)) calc(12px + var(--safe-bottom)) calc(12px + var(--safe-left))}.menu-ui #titleOverlay .title-card{padding:21px 18px 12px!important}.menu-mast{margin-bottom:22px;gap:12px}.menu-ui #titleOverlay h1{font-size:36px}.menu-brand-line{font-size:11px;letter-spacing:1px}.menu-tagline{font-size:13px}.menu-best{min-width:110px;padding:10px}.menu-best b{font-size:16px}.menu-best span{font-size:11px}.menu-mode-grid{gap:10px}.menu-ui #titleOverlay .menu-mode{min-height:152px;padding:16px!important}.menu-mode-title{font-size:23px}.menu-ui #titleOverlay .menu-mode small{font-size:13px;max-width:100%}.menu-mode-art{right:5px}.menu-mode-art svg{width:52px;height:52px}.menu-mode-kicker{font-size:11px;letter-spacing:1.1px}.menu-featured{margin-top:23px;padding-top:18px}.menu-theme-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.menu-ui #titleOverlay .menu-theme{min-height:139px;padding:13px!important}.menu-theme-name{font-size:14px}.menu-section-head{flex-wrap:wrap;gap:6px}.menu-utility-grid{grid-template-columns:1fr 1fr;gap:5px}.menu-ui #titleOverlay .menu-utility{font-size:13px!important;min-height:48px}.menu-title-foot{margin-top:8px}
 .menu-header{padding:18px 20px 16px;gap:12px}.menu-ui .menu-header h2{font-size:28px!important}.menu-body{padding:20px}.menu-footer{padding:16px 20px 18px;gap:12px}.menu-tabs{padding:8px 15px 0;overflow-x:auto}.menu-tabs button{padding:10px 13px;font-size:12px;white-space:nowrap}.menu-ui .map-layout{grid-template-columns:1fr}.menu-ui .map-detail{border-top:1px solid #35525b;padding-top:15px}.menu-ui .map-head{position:static}.menu-ui #coopOverlay .coop-grid{grid-template-columns:1fr;gap:23px}.menu-ui #coopOverlay .coop-info{padding:0;border:0}.menu-ui #coopOverlay .coop-info>p{display:none}.menu-ui #coopOverlay .coop-scale{margin-top:12px}.theme-rule-grid{gap:9px}.theme-rule{padding:12px}.menu-ui .theme-rule p{font-size:13px!important}.menu-ui #perkOverlay .perk-choice{min-height:110px}.menu-ui #perkOverlay .perk-choice b{font-size:23px;margin-bottom:8px}.menu-ui #perkOverlay .perk-grid{grid-template-columns:1fr}
}
@media(max-width:480px){
 .menu-mast{display:block;margin-bottom:19px}.menu-ui #titleOverlay h1{font-size:34px;margin:12px 0 9px}.menu-best{display:none}.menu-title-foot{flex-wrap:wrap}.menu-ui #titleOverlay .menu-mode{min-height:160px;padding:14px 12px!important}.menu-mode-title{font-size:21px}.menu-ui #titleOverlay .menu-mode small{font-size:13px}.menu-mode-kicker{font-size:11px;letter-spacing:.6px}.menu-mode-action{font-size:11px;gap:5px}.menu-mode-art{display:none}.menu-section-head h2{font-size:11px;letter-spacing:1.2px}.menu-section-note{font-size:11px}.menu-theme-grid{grid-template-columns:1fr 1fr}.menu-ui #titleOverlay .menu-theme{min-height:127px;padding:12px!important;gap:9px}.menu-theme-symbol svg{width:24px;height:24px}.menu-theme-grid .menu-theme:last-child{grid-column:1/-1;display:grid!important;grid-template-columns:30px 1fr auto;align-items:center;min-height:69px!important}.menu-theme-grid .menu-theme:last-child .menu-theme-index{display:none}.menu-theme-grid .menu-theme:last-child .menu-theme-kind{margin-top:3px}.menu-featured{margin-top:21px;padding-top:17px}.menu-utility-grid{margin-top:17px;padding-top:13px}.menu-ui #titleOverlay .menu-utility{font-size:12px!important}.menu-utility small{font-size:11px}.menu-title-foot .policy-links{gap:13px}.menu-ui .menu-header h2{font-size:25px!important}.menu-header{padding:17px 17px 15px}.menu-header>button{min-width:64px;padding:9px 11px!important}.menu-header .card-eyebrow{font-size:11px!important}.menu-body{padding:17px}.menu-footer{padding:14px 17px 17px;flex-wrap:wrap}.menu-footer .primary{flex:1;min-width:160px}.menu-footer p{flex-basis:100%}.theme-rule-grid{grid-template-columns:1fr}.theme-rule{padding:13px 15px}.theme-rule h3{display:inline;margin-left:10px}.menu-ui .theme-rule p{margin-top:7px!important}.theme-intro{padding:13px;gap:12px;margin-bottom:16px}.theme-intro>svg{width:34px;height:34px}.menu-ui .theme-intro p{font-size:13px!important}.menu-pause-layout{grid-template-columns:1fr;gap:18px}.menu-run-aside{padding:15px}.menu-run-score{font-size:24px}.menu-pause-exit{width:100%}.menu-pause-exit button{flex:1}.menu-ui #menuSettingsOverlay .menu-body{height:310px;min-height:0}.menu-ui #menuSettingsOverlay .settings{gap:10px}.menu-ui #menuSettingsOverlay label{font-size:12px}.menu-ui #menuSettingsOverlay input[type=range]{width:102px}.menu-ui .overlay select,.menu-ui .overlay input:not([type=checkbox]):not([type=range]){font-size:16px}.menu-ui #howOverlay .how-grid{grid-template-columns:105px 1fr;font-size:13px!important}.menu-ui #howOverlay .how-grid dt{font-size:12px}.menu-key-table{grid-template-columns:82px 1fr;font-size:13px}.menu-ui #recordsOverlay .record-account{padding:12px}.menu-ui #recordsOverlay .record-hero{grid-template-columns:1fr 1fr}.menu-ui #menuConfirmOverlay .menu-footer{flex-wrap:nowrap}.menu-ui #menuConfirmOverlay .primary{min-width:0}.menu-ui #menuConfirmOverlay .menu-header h2{font-size:25px!important}
}
@media(max-height:500px) and (min-width:701px){.menu-ui .overlay{padding:10px 16px}.menu-header{padding:13px 20px}.menu-ui .menu-header h2{font-size:25px!important}.menu-ui .menu-header .card-eyebrow{margin-bottom:5px!important}.menu-body{padding:18px 20px}.menu-footer{padding:12px 20px 15px}.menu-ui #perkOverlay .perk-grid{grid-template-columns:repeat(3,1fr)}.menu-ui #perkOverlay .perk-choice{min-height:137px;padding:14px}.menu-ui #perkOverlay .perk-choice span{font-size:13px}.menu-ui #menuSettingsOverlay .menu-body{min-height:0}.menu-ui #menuSettingsOverlay .settings{min-height:53px}.menu-ui #titleOverlay .title-card{padding:20px 24px 12px!important}}
@media(prefers-reduced-motion:reduce){.menu-ui #titleOverlay button{transition:none!important;transform:none!important}}
/* Keep navigation controls compact inside the old modal base styles. */
.menu-ui .menu-header>button{width:auto!important;flex:0 0 auto}
.menu-ui .menu-header>div{flex:1 1 auto}
.menu-ui .menu-footer .secondary{width:auto}
.menu-ui .menu-pause-exit{flex-wrap:nowrap}
.menu-ui .menu-pause-exit>.secondary{width:auto;flex:0 1 auto}
.menu-ui #titleOverlay .menu-mode-top{width:100%}
@media(min-width:701px){.menu-ui #titleOverlay .menu-mode small{max-width:calc(100% - 66px)}}
@media(max-width:480px){.menu-ui .menu-pause-exit>.secondary{flex:1}}
@media(max-width:760px){
 .menu-ui #devOverlay .dev-sidebar{display:none}.menu-ui #devOverlay .menu-dev-section{display:flex}.menu-ui #devOverlay .dev-layout{flex-direction:column}.menu-ui #devOverlay .dev-footer-actions button{white-space:normal;line-height:1.35}.menu-ui #devOverlay .dev-status-row{max-height:none;overflow:visible}
}
@media(max-width:700px){
 .menu-map-picker{grid-template-columns:1fr;gap:8px;padding:14px 20px}.menu-ui .map-detail{grid-row:1;border-top:0;padding-top:0}.menu-ui .menu-map-picker p{grid-column:1}.menu-coop-name{grid-template-columns:1fr;gap:8px}.menu-ui .menu-coop-name p{grid-column:1}.menu-coop-options{gap:14px}.menu-coop-option{padding:18px}.menu-ui #recordsOverlay .record-nav{padding:8px 16px 0;gap:4px}.menu-ui #recordsOverlay .record-nav button{padding:10px;font-size:11px}.menu-record-groups{gap:14px}.menu-record-groups>section{padding:14px}.menu-ui #coopOverlay .coop-seats{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(max-width:480px){
 .menu-ui #titleOverlay .menu-mode small{font-size:13px}.menu-ui #titleOverlay .menu-mode{min-height:185px}.menu-theme-kind{font-size:12px}.menu-theme-open{font-size:11px}
 .menu-ui .menu-header .card-eyebrow{font-size:10px!important;letter-spacing:.8px}.menu-ui .menu-header p{font-size:13px!important}.menu-ui .menu-footer p{font-size:12px!important}
 .menu-ui #recordsOverlay .record-nav{display:grid;grid-template-columns:repeat(6,minmax(0,1fr))}.menu-ui #recordsOverlay .record-nav button{grid-column:span 2;padding:9px 3px;font-size:11px}.menu-ui #recordsOverlay .record-nav button:nth-last-child(-n+2){grid-column:span 3}.menu-record-groups{grid-template-columns:1fr}.menu-ui #recordsOverlay .record-hero{gap:10px}.menu-ui .record-board-tools{align-items:stretch;flex-direction:column}.menu-ui .record-board-tools button{align-self:flex-end}
 .menu-coop-options,.menu-coop-room-settings{grid-template-columns:1fr}.menu-coop-option{padding:18px}.menu-coop-room-settings{gap:18px}.menu-coop-room-actions{flex-wrap:wrap}.menu-ui #coopOverlay #coopRouteMode{font-size:14px}
 .menu-ui #perkOverlay .perk-choice{min-height:140px;padding:17px}.menu-ui #perkOverlay .perk-choice span{font-size:14px}.menu-choice-kicker{margin-bottom:10px}
 .menu-ui #gClassOverlay .gclass-grid{gap:10px}.menu-ui #gClassOverlay .gclass-grid button{padding:14px 11px;min-height:200px}.menu-ui #gClassOverlay .gclass-grid b{font-size:25px}.menu-ui #gClassOverlay .gclass-grid span{font-size:13px}.menu-ui #gClassOverlay .menu-choice-kicker{font-size:10px;letter-spacing:0}
 .menu-ui #endOverlay .menu-header h2{font-size:30px!important}.menu-ui #endOverlay .result-total{font-size:53px}.menu-ui #endOverlay .result-stats{gap:8px}.menu-ui #endOverlay .result-stats b{font-size:20px}.menu-ui #endOverlay .result-stats span{font-size:10px;letter-spacing:0}.menu-result-actions{flex-direction:column}.menu-ui #endOverlay .result-line{flex-wrap:wrap;gap:6px}
 .menu-dev-preset-grid{grid-template-columns:1fr 1fr}.menu-ui #devOverlay .dev-group-body{padding:15px}.menu-ui #devOverlay .dev-body{padding:14px}.menu-ui #devOverlay .dev-shell button{font-size:12px}
}
@media(max-height:500px) and (min-width:600px){
 .menu-ui .overlay{padding:8px 12px}.menu-header{padding:12px 18px}.menu-ui .menu-header h2{font-size:25px!important}.menu-ui .menu-header .card-eyebrow{margin-bottom:5px!important}.menu-body{padding:16px 18px}.menu-footer{padding:12px 18px;gap:12px}.menu-ui .menu-header p{margin-top:5px!important}.menu-ui .menu-footer p{font-size:12px!important}
 .menu-ui #gClassOverlay .gclass-grid{grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.menu-ui #gClassOverlay .gclass-grid button{padding:12px;min-height:170px}.menu-ui #gClassOverlay .gclass-grid b{font-size:24px}.menu-ui #gClassOverlay .gclass-grid span{font-size:13px}
 .menu-ui .menu-map-picker{padding:10px 18px;grid-template-columns:auto minmax(0,1fr)}.menu-ui .menu-map-picker p{grid-column:2;font-size:11px}
 .menu-ui #endOverlay .menu-body{display:grid;grid-template-columns:1fr 1fr;column-gap:20px;align-items:start}.menu-ui #endOverlay .result-total{font-size:46px}.menu-ui #endOverlay .result-stats{gap:8px;margin:0}.menu-ui #endOverlay .result-stats>div{padding:10px 5px}.menu-ui #endOverlay .result-stats b{font-size:18px}.menu-ui #endOverlay .result-line,.menu-ui #endOverlay #endNote,.menu-ui #endOverlay .menu-result-more{grid-column:1/-1}
 .menu-ui #devOverlay .menu-dev-section{padding:6px 12px}.menu-ui #devOverlay .dev-head{padding:8px 14px}.menu-ui #devOverlay .dev-head h2{font-size:24px}.menu-ui #devOverlay .dev-head p{font-size:11px}.menu-ui #devOverlay .dev-number-note{display:none}
}

`;
