function devSetup() {
  const title = document.createElement('button');
  title.id = 'devTitle';
  title.className = 'secondary dev-launch';
  title.textContent = 'DEV MODE / PLAYTEST TOOLS';
  $('coopOpen').before(title);
  const pause = document.createElement('button');
  pause.id = 'devPause';
  pause.className = 'secondary';
  pause.textContent = 'DEV MODE / PLAYTEST TOOLS';
  $('restartBtn').before(pause);
  const end = document.createElement('button');
  end.id = 'devEnd';
  end.className = 'secondary';
  end.textContent = 'DEV MODE / PLAYTEST TOOLS';
  $('againBtn').after(end);
  const wrap = document.querySelector('.screen-wrap'),
    overlay = document.createElement('div');
  overlay.id = 'devOverlay';
  overlay.className = 'overlay hidden dev-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'devHeading');
  const starts =
    '<div class="dev-custom"><div class="dev-shortcuts"><button data-gnt-start="dungeon">GAUNTLET DUNGEON</button><button data-gnt-start="boss">HOLLOW KING</button><button data-start="geometry">WARS OF GEOMETRY</button><button data-start="house" data-phase="1">BOSS · PHASE 1</button><button data-start="house" data-phase="2">BOSS · PHASE 2</button><button data-start="house" data-phase="3">BOSS · PHASE 3</button><button data-start="vault">PRIZE RUSH</button></div></div>';
  const actions =
    '<section class="dev-custom dev-action-box"><h3>Current test</h3><div class="dev-actions">' +
    [
      ['loadout', 'Apply selected loadout'],
      ['restart', 'Restart current room'],
      ['jump', 'Jump to selected room'],
      ['heal', 'Restore lives + shield'],
      ['refill', 'Refill weapons + abilities'],
      ['invulnerability', 'Grant invulnerability'],
      ['clearProtection', 'Clear timed protection'],
      ['clearAttacks', 'Clear hostile attacks'],
      ['clearEnemies', 'Remove enemies'],
      ['endArrivals', 'End enemy arrivals'],
      ['finishRoom', 'Complete room'],
      ['gift', 'Take first gift'],
      ['unlock', 'Unlock secret door'],
    ]
      .map(([k, v]) => devButton(k, v))
      .join('') +
    '</div><p>Jump keeps your loadout. Restart applies the selected loadout. Complete room keeps the gift and exit sequence.</p></section>';
  const presets =
    '<section class="dev-custom dev-action-box"><h3>Built-in test setups</h3><p>Load a setup, then select Start test. Loading does not start a run.</p><div class="dev-actions"><button data-preset="gauntlet">GAUNTLET DUNGEON</button><button data-preset="geometry">WARS OF GEOMETRY FX</button><button data-preset="boss">BOSS PATTERNS</button><button data-preset="weapon">WEAPON TEST</button><button data-preset="stress">BUSY ARENA</button></div><h3>Save a setup</h3><label class="dev-select-label" for="devPresetName">Preset name</label><input id="devPresetName" maxlength="40" placeholder="For example: Slow green squares"><div class="dev-actions"><button id="devPresetSave">SAVE PRESET</button></div><label class="dev-select-label" for="devPresetList">Saved presets</label><select id="devPresetList"></select><div class="dev-actions"><button id="devPresetLoad">LOAD SELECTED</button><button id="devPresetDelete">DELETE SELECTED</button></div><h3>Move settings between copies</h3><div class="dev-actions"><button id="devExport">EXPORT SETTINGS</button><button id="devImport">IMPORT SETTINGS</button><button id="devReport">EXPORT TEST REPORT</button></div><input id="devImportFile" type="file" accept=".json,application/json" hidden><p>Settings files contain values only. Unknown fields are ignored. Numbers are limited to safe ranges. A test report includes settings, room state, and enemy state. It is not a saved game.</p><details class="dev-danger"><summary>Reset all settings</summary><p>This resets Dev Mode values. It does not remove named presets or player records.</p><button id="devResetAll">RESET DEV SETTINGS</button></details><p id="devStorageNote"></p></section>';
  const body = Object.entries(DEV_TABS)
    .map(([tab]) => {
      let html =
        tab === 'quick'
          ? '<section class="dev-custom dev-action-box"><h3>Play all maps</h3><p>Tour all ' +
            DEV_TOUR_ROUTE.length +
            ' rooms, including secret rooms. Start at The Money Pit and advance after each clear.</p>' +
            devButton('tourStart', 'PLAY ALL ' + DEV_TOUR_ROUTE.length + ' MAPS') +
            '<p id="devTourStatus"></p></section>' +
            starts
          : '';
      if (tab === 'weapons')
        html +=
          '<div class="dev-custom dev-picker"><label for="devWeaponSelect">Weapon</label><select id="devWeaponSelect">' +
          devOptions(devGunChoices, dev.weapon) +
          '</select>' +
          devButton('equip', 'EQUIP') +
          '</div>';
      if (tab === 'enemies')
        html +=
          '<div class="dev-custom dev-picker"><label for="devEnemySelect">Enemy type</label><select id="devEnemySelect">' +
          devOptions(DEV_NAMES, dev.enemy) +
          '</select>' +
          devButton('applyEnemies', 'APPLY VALUES TO LIVE ENEMIES') +
          '</div>';
      if (tab === 'rooms')
        html +=
          '<div class="dev-custom dev-picker"><label for="devRoomSelect">Room to edit</label><select id="devRoomSelect">' +
          devOptions(devRoomChoices, dev.room) +
          '</select>' +
          devButton('roomJump', 'OPEN THIS ROOM') +
          '</div>';
      html += DEV_GROUPS.filter((g) => g.tab === tab)
        .sort((a, b) =>
          tab === 'quick'
            ? ['start', 'tour', 'helpers', 'loadoutAdvanced'].indexOf(a.id) -
              ['start', 'tour', 'helpers', 'loadoutAdvanced'].indexOf(b.id)
            : 0,
        )
        .map(
          (g) =>
            '<details class="dev-group" id="dev-group-' +
            g.id +
            '" ' +
            (!g.advanced ? 'open' : '') +
            '><summary>' +
            escapeHTML(g.title) +
            '</summary><div class="dev-group-body"><p>' +
            escapeHTML(g.note) +
            '</p><div class="dev-fields">' +
            g.fields.map(devFieldHTML).join('') +
            '</div><button class="dev-reset" data-reset="' +
            g.id +
            '">RESET THIS SECTION</button></div></details>',
        )
        .join('');
      if (tab === 'quick') html += actions;
      if (tab === 'gauntlet')
        html +=
          '<section class="dev-custom dev-action-box"><h3>Dungeon controls</h3><div class="dev-actions"><button data-gnt-start="dungeon">START FULL DUNGEON</button><button data-gnt-start="boss">START HOLLOW KING</button>' +
          [
            ['hero', 'Apply hero'],
            ['vitality', 'Restore vitality'],
            ['keys', 'Give 2 keys'],
            ['potions', 'Fill potions'],
            ['food', 'Place food'],
            ['seals', 'Destroy generators'],
            ['king', 'Jump to King'],
            ['killKing', 'Defeat King'],
            ['death', 'Spawn Death'],
            ['burst', 'Dungeon burst'],
          ]
            .map(([key, label]) => '<button data-gauntlet="' + key + '">' + label + '</button>')
            .join('') +
          '</div><p>Remove enemies keeps generators and the King. Complete room keeps the normal gift and exit sequence. The relic treasury unlocks after all four chests are opened.</p></section>';
      if (tab === 'player')
        html +=
          '<div class="dev-custom dev-action-box"><h3>Pickups + vehicles</h3><label for="devPickup">Pickup type</label><select id="devPickup">' +
          devOptions(
            {
              ...devGunChoices,
              shield: 'SHIELD',
              invulnerability: 'INVULNERABILITY / GOLD STAR',
              nuke: 'WIPE',
              heart: 'EXTRA LIFE',
              cash: 'CASH',
              gold: 'GOLD',
              geom: 'GEOM',
              gFood: 'DUNGEON FOOD',
              gPotion: 'MAGIC POTION',
              gKey: 'DUNGEON KEY',
              gChest: 'TREASURE CHEST',
            },
            'shield',
          ) +
          '</select><div class="dev-actions">' +
          devButton('pickup', 'PLACE PICKUP') +
          devButton('collect', 'COLLECT ALL PICKUPS') +
          devButton('invulnerability', 'GRANT INVULNERABILITY') +
          devButton('clearProtection', 'CLEAR TIMED PROTECTION') +
          '</div><label for="devVehicle">Vehicle</label><select id="devVehicle">' +
          devOptions({ jeep: 'JEEP', helicopter: 'HELICOPTER', tank: 'TANK' }, 'jeep') +
          '</select><div class="dev-actions">' +
          devButton('board', 'BOARD VEHICLE') +
          '</div></div>';
      if (tab === 'enemies')
        html +=
          '<div class="dev-custom dev-action-box"><h3>Manual spawn</h3><p>Uses the selected enemy type. Geometry enemies can spawn only in the Geometry room.</p><div class="dev-fields"><label for="devSpawnCount">Count<input id="devSpawnCount" type="number" min="1" max="50" value="1"></label><label for="devSpawnDoor">Door<select id="devSpawnDoor">' +
          devOptions({ '-1': 'All doors', '0': 'North', '1': 'East', '2': 'South', '3': 'West' }, '-1') +
          '</select></label></div><div class="dev-actions">' +
          devButton('spawn', 'SPAWN SELECTED') +
          devButton('clearEnemies', 'REMOVE ALL ENEMIES') +
          '</div></div>';
      if (tab === 'boss')
        html +=
          '<div class="dev-custom dev-actions"><button data-start="house">RESTART BOSS TEST</button>' +
          devButton('phase', 'SET PHASE NOW') +
          devButton('applyBoss', 'APPLY BOSS HEALTH') +
          devButton('finishRoom', 'DEFEAT BOSS') +
          '</div>';
      if (tab === 'effects')
        html +=
          '<div class="dev-custom dev-actions">' +
          devButton('burst', 'NEON BURST') +
          devButton('bigBurst', 'LARGE BURST') +
          devButton('clearEffects', 'CLEAR EFFECTS') +
          '</div><dl id="devReadout" class="dev-readout"></dl>';
      if (tab === 'presets') html += presets;
      return (
        '<section id="dev-panel-' +
        tab +
        '" role="tabpanel" aria-labelledby="dev-tab-' +
        tab +
        '" data-dev-panel="' +
        tab +
        '" ' +
        (tab !== 'quick' ? 'hidden' : '') +
        '>' +
        html +
        '</section>'
      );
    })
    .join('');
  overlay.innerHTML =
    '<div class="dev-shell"><header class="dev-head"><div><div class="dev-eyebrow">BMBP / LOCAL TEST LAB</div><h2 id="devHeading">DEV MODE</h2><p id="devEnabled"></p></div><button id="devClose" aria-label="Close Dev Mode">BACK <span>ESC</span></button></header><div class="dev-note" id="devNetworkNote" hidden></div><div class="dev-layout"><aside class="dev-sidebar"><nav role="tablist" aria-label="Dev Mode sections">' +
    Object.entries(DEV_TABS)
      .map(
        ([k, v], i) =>
          '<button id="dev-tab-' +
          k +
          '" role="tab" aria-selected="' +
          (i === 0) +
          '" aria-controls="dev-panel-' +
          k +
          '" data-dev-tab="' +
          k +
          '" tabindex="' +
          (i === 0 ? 0 : -1) +
          '"><span>' +
          String(i + 1).padStart(2, '0') +
          '</span>' +
          v +
          '</button>',
      )
      .join('') +
    '</nav><div class="dev-sidebar-note"><b id="devChangeCount"></b><p>Saved values do not enable Dev Mode. A normal game uses its original rules.</p><p>F8 · Dev panel<br>F9 · Pause + inspect</p></div></aside><div class="dev-main"><div class="dev-search"><label class="sr-only" for="devSearch">Find a setting</label><input id="devSearch" type="search" placeholder="Find a setting: pull, fire, health…" autocomplete="off"><button id="devClearSearch" aria-label="Clear search">CLEAR</button></div><div id="devBody" class="dev-body"><p id="devSearchNote" hidden></p>' +
    body +
    '</div></div></div><footer class="dev-foot"><div class="dev-status-row"><span id="devStatus" role="status" aria-live="polite"></span><span class="dev-number-note">Number fields apply on Enter or when you leave the field.</span></div><div class="dev-footer-actions"><button id="devStart" class="dev-primary">START TEST</button><button id="devEnable" data-action="enable">ENABLE ON THIS RUN</button><button id="devResume">RESUME TEST</button><button id="devInspect">PAUSE + INSPECT</button><button id="devExit" class="dev-end">END TEST</button></div></footer></div>';
  wrap.append(overlay);
  const badge = document.createElement('button');
  badge.id = 'devBadge';
  badge.hidden = true;
  badge.textContent = 'DEV TEST · RECORDS OFF';
  badge.setAttribute('aria-label', 'Open Dev Mode');
  wrap.append(badge);
  const inspectBar = document.createElement('div');
  inspectBar.id = 'devInspectBar';
  inspectBar.hidden = true;
  inspectBar.innerHTML =
    '<button id="devDiagToggle" aria-controls="devDiagnostics" aria-pressed="false">SHOW STATS</button><button id="devTourNext" hidden>NEXT MAP</button><span id="devTourProgress" hidden></span>';
  wrap.append(inspectBar);
  const diagnostics = document.createElement('aside');
  diagnostics.id = 'devDiagnostics';
  diagnostics.hidden = true;
  diagnostics.tabIndex = 0;
  diagnostics.setAttribute('aria-label', 'Live test diagnostics');
  wrap.append(diagnostics);
  const diagnosticStyle = document.createElement('style');
  diagnosticStyle.textContent = `
 #devInspectBar{position:absolute;z-index:8;top:var(--dev-toolbar-top,max(58px,env(safe-area-inset-top)));left:max(12px,env(safe-area-inset-left));display:flex;flex-wrap:wrap;gap:5px;width:min(310px,calc(100% - 86px));pointer-events:auto}
 #devInspectBar[hidden],#devDiagnostics[hidden],#devInspectBar [hidden]{display:none!important}
 #devInspectBar button{flex:1;min-height:44px;padding:6px 8px;border:1px solid #6dceea;border-radius:7px;background:#071a2ef2;color:#f4faff;box-shadow:0 2px 6px #0008;font:bold 11px/1.2 system-ui,sans-serif;letter-spacing:0;white-space:nowrap}
 #devInspectBar button[aria-pressed=true]{background:#133e54;border-color:#9de8cf}
 #devTourProgress{width:100%;padding:4px 6px;border-radius:4px;background:#071a2ef2;color:#e4f6ff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:10px/1.4 system-ui,sans-serif}
 #devDiagnostics{position:absolute;z-index:8;top:calc(var(--dev-toolbar-bottom,104px) + 8px);left:max(12px,env(safe-area-inset-left));width:320px;max-width:calc(100% - 24px);max-height:min(48%,calc(100% - var(--dev-toolbar-bottom,104px) - 24px));overflow:auto;overscroll-behavior:contain;touch-action:pan-y;padding:10px 12px;border:1px solid #6dceea;border-radius:8px;background:#061323f2;color:#eff8ff;box-shadow:0 4px 16px #0008;font:12px/1.45 Consolas,monospace;letter-spacing:0;text-transform:none;pointer-events:auto}
 #devDiagnostics[data-size=compact]{font-size:10px}#devDiagnostics[data-size=large]{font-size:15px}
 #devDiagnostics[data-position$=right]{left:auto;right:max(12px,env(safe-area-inset-right))}
 #devDiagnostics[data-position^=bottom]{top:auto;bottom:max(116px,env(safe-area-inset-bottom))}
 #screenWrap:has(#hudBonuses[open]) #devDiagnostics[data-position^=bottom]{top:calc(var(--dev-toolbar-bottom,104px) + 8px);bottom:auto}
 @media(min-width:600px) and (max-height:450px){
 #screenWrap:has(#hudBonuses[open]) #devInspectBar{top:max(58px,env(safe-area-inset-top));left:auto;right:calc(66px + env(safe-area-inset-right));width:min(310px,calc(100% - 340px))}
 #screenWrap:has(#hudBonuses[open]) #devDiagnostics{left:auto;right:max(12px,env(safe-area-inset-right))}
 }
 #devDiagnostics section+section{margin-top:10px;border-top:1px solid #5a799766;padding-top:8px}
 #devDiagnostics h3{margin:0 0 5px;color:#9de8cf;font:700 1em/1.3 system-ui,sans-serif;text-transform:none;letter-spacing:0}
 #devDiagnostics dl{margin:0}#devDiagnostics dl div{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;padding:2px 0}#devDiagnostics dt{color:#b9cbdc}#devDiagnostics dd{margin:0;text-align:right;overflow-wrap:anywhere}#devDiagnostics p{margin:0;font:inherit}
 #devInspectBar button:focus-visible,#devDiagnostics:focus-visible{outline:3px solid #ffe76c;outline-offset:2px}
 `;
  document.head.append(diagnosticStyle);
  for (const node of [inspectBar, diagnostics])
    for (const event of [
      'pointerdown',
      'pointerup',
      'mousedown',
      'mouseup',
      'click',
      'touchstart',
      'touchend',
      'wheel',
    ])
      node.addEventListener(event, (e) => e.stopPropagation(), { passive: true });
  $('devDiagToggle').onclick = devToggleDiagnostics;
  $('devTourNext').onclick = devTourNext;
  const dock = document.createElement('section');
  dock.id = 'devDock';
  dock.hidden = true;
  dock.setAttribute('aria-label', 'Paused test controls');
  dock.innerHTML =
    '<strong>PAUSED / INSPECT</strong><span id="devDockStats"></span><div><button id="devStepOne">STEP 1 FRAME</button><button id="devStepSecond">ADVANCE 1 SECOND</button><button id="devDockResume">RESUME</button><button id="devDockMenu">DEV PANEL</button></div>';
  wrap.append(dock);
  for (const el of [title, pause, end, badge]) el.onclick = devOpen;
  $('devClose').onclick = devClose;
  $('devStart').onclick = () => (dev.values['test.mode'] === 'all' ? devStartAll() : devStart());
  $('devResume').onclick = devResume;
  $('devInspect').onclick = devInspect;
  $('devExit').onclick = devExit;
  $('devStepOne').onclick = () => devAdvance(1);
  $('devStepSecond').onclick = () => devAdvance(60);
  $('devDockResume').onclick = devResume;
  $('devDockMenu').onclick = devOpen;
  overlay.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.dataset.devTab) devSelectTab(button.dataset.devTab);
    if (button.dataset.action) devAction(button.dataset.action);
    if (button.dataset.start)
      devStart(button.dataset.start, button.dataset.phase ? Number(button.dataset.phase) : null);
    if (button.dataset.reset) devResetGroup(button.dataset.reset);
    if (button.dataset.preset) devBuiltIn(button.dataset.preset);
  });
  overlay.addEventListener('change', (e) => {
    const key = e.target.dataset.dev;
    if (!key || !Object.hasOwn(DEV_SCHEMA, key)) return;
    const f = DEV_SCHEMA[key],
      raw =
        f.type === 'check'
          ? e.target.checked
          : f.type === 'number'
            ? e.target.value.trim() === ''
              ? NaN
              : Number(e.target.value)
            : e.target.value;
    try {
      dev.values[key] = devNormalize(f, raw, true);
      devApplyLive(key);
      devPersist();
      devSyncUI();
      devStatus(f.label + ' set. ' + (dev.active ? f.when + '.' : 'Start a test to use it.'));
    } catch (error) {
      devSyncUI();
      devStatus(error.message);
    }
  });
  $('devSearch').oninput = (e) => {
    dev.query = e.target.value;
    devFilter();
  };
  $('devClearSearch').onclick = () => {
    dev.query = '';
    $('devSearch').value = '';
    devFilter();
    $('devSearch').focus();
  };
  for (const [id, key] of [
    ['devEnemySelect', 'enemy'],
    ['devWeaponSelect', 'weapon'],
    ['devRoomSelect', 'room'],
  ])
    $(id).onchange = (e) => {
      dev[key] = e.target.value;
      devFilter();
    };
  $('devPresetSave').onclick = devSavePreset;
  $('devPresetLoad').onclick = () => {
    const n = $('devPresetList').value;
    if (Object.hasOwn(dev.presets, n)) devLoadValues(dev.presets[n], n);
    else devStatus('Choose a saved preset first.');
  };
  $('devPresetDelete').onclick = () => {
    const n = $('devPresetList').value;
    if (Object.hasOwn(dev.presets, n)) {
      delete dev.presets[n];
      devPersist();
      devSyncUI();
      devStatus('Deleted preset: ' + n + '.');
    }
  };
  $('devResetAll').onclick = () => devBuiltIn('default');
  $('devExport').onclick = () =>
    devDownload('bmbp-dev-settings.json', { version: 1, kind: 'bmbp-dev-settings', values: dev.values });
  $('devReport').onclick = () => devDownload('bmbp-test-report.json', devSnapshot());
  $('devImport').onclick = () => $('devImportFile').click();
  $('devImportFile').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > 250000) throw new Error('The settings file is too large. Maximum size: 250 KB.');
      const data = JSON.parse(await file.text());
      if (data.version !== 1 || data.kind !== 'bmbp-dev-settings')
        throw new Error('This is not a version 1 Dev Mode settings file.');
      devLoadValues(data.values, 'Imported settings');
    } catch (error) {
      devStatus('Import failed. ' + error.message);
    } finally {
      e.target.value = '';
    }
  };
  window.addEventListener(
    'keydown',
    (e) => {
      const editing = e.target.closest?.('input,select,textarea,[contenteditable=true]');
      if (
        e.code === dev.values['inspect.key'] &&
        !editing &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey &&
        !e.shiftKey &&
        devDiagnosticsVisible()
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) devToggleDiagnostics();
        return;
      }
      if (
        e.target.closest?.('#devInspectBar,#devDiagnostics') &&
        ['Space', 'Enter', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.code)
      ) {
        e.stopImmediatePropagation();
        return;
      }
      if (e.code === 'F8' && !editing) {
        e.preventDefault();
        e.stopImmediatePropagation();
        devOpen();
        return;
      }
      if (e.code === 'F9' && dev.active && !editing) {
        e.preventDefault();
        e.stopImmediatePropagation();
        state.mode === 'devStep' ? devResume() : devInspect();
        return;
      }
      if (state.mode !== 'dev' && state.mode !== 'devStep') return;
      e.stopImmediatePropagation();
      if (e.code === 'Escape') {
        e.preventDefault();
        state.mode === 'dev' ? devClose() : devOpen();
        return;
      }
      if (e.code === 'Enter' && e.target.matches('input[type=number]')) {
        e.preventDefault();
        e.target.blur();
        return;
      }
      if (state.mode === 'devStep' && e.code === 'Period') {
        e.preventDefault();
        devAdvance(1);
        return;
      }
      if (e.code === 'Tab') {
        const targets = 'button,input,select,summary,[tabindex="0"]',
          nodes =
            state.mode === 'dev'
              ? [...overlay.querySelectorAll(targets)]
              : [...dock.querySelectorAll(targets), ...inspectBar.querySelectorAll('button'), diagnostics],
          items = nodes.filter((el) => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length);
        const first = items[0],
          last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
      if (
        e.target.dataset.devTab &&
        ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.code)
      ) {
        e.preventDefault();
        const tabs = Object.keys(DEV_TABS),
          i = tabs.indexOf(dev.tab),
          next =
            e.code === 'Home'
              ? 0
              : e.code === 'End'
                ? tabs.length - 1
                : (i + (['ArrowDown', 'ArrowRight'].includes(e.code) ? 1 : -1) + tabs.length) % tabs.length;
        devSelectTab(tabs[next]);
        $('dev-tab-' + tabs[next]).focus();
      }
    },
    true,
  );
  setInterval(() => {
    if (state.mode === 'dev' || dev.active) {
      devReadouts();
      devUpdateBadge();
    }
    if (state.mode === 'dev')
      $('devStorageNote').textContent = dev.storageOK
        ? 'Settings and presets are stored in this browser.'
        : 'Browser storage is not available. Export settings before you close this page.';
  }, 250);
  devSyncUI();
}
