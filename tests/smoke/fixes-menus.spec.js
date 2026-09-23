// Pins for fixed menu, HUD and controller bugs.
import { test, expect } from '@playwright/test';
import { openGame } from '../replay/harness.js';

const fakePad = () => ({
  connected: true,
  index: 0,
  axes: [0, 0, 0, 0],
  buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
});

test('touch players are not told to press T, X or R on room rule cards (S04-7)', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    const read = (touchUsed) => {
      B.get('touch').used = touchUsed;
      const out = {};
      for (const id of ['tilt', 'halo', 'robotron']) {
        B.startRoom(id, { skipBriefing: false });
        B.call('arcadeHUD');
        out[id] = document.getElementById('arcadeRuleSteps').innerText;
      }
      return out;
    };
    return { touch: read(true), keys: read(false) };
  });
  for (const t of Object.values(r.touch)) {
    expect(t).not.toMatch(/\bT\b(?! \/)/);
    expect(t).not.toMatch(/\b[XR]:/);
  }
  expect(r.touch.halo).toContain('Tap your gun to swap');
  expect(r.keys.halo).toContain('T / LB: grenade');
});

test('the controller Select button opens the map and keeps it open (S14-x)', async ({ page }) => {
  await openGame(page);
  const modes = await page.evaluate((padShape) => {
    const B = window.__bmbp;
    const pad = padShape;
    navigator.getGamepads = () => [pad];
    B.startRoom('money');
    B.setInput({});
    window.__env.frame();
    pad.buttons[8].pressed = true;
    const out = [];
    for (let i = 0; i < 4; i++) {
      window.__env.frame();
      out.push(B.get('state').mode);
    }
    pad.buttons[8].pressed = false;
    window.__env.frame();
    pad.buttons[8].pressed = true;
    window.__env.frame();
    out.push(B.get('state').mode);
    return out;
  }, fakePad());
  expect(modes).toEqual(['map', 'map', 'map', 'map', 'play']);
});

test('the controller room-action button works from any controller slot (S14-10)', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate((padShape) => {
    const B = window.__bmbp;
    const pad = { ...padShape, index: 1 };
    navigator.getGamepads = () => [null, pad];
    const out = {};
    for (const [room, get] of [
      ['robotron', () => B.get('rLocal').pad],
      ['tilt', () => B.get('tLocal').pad],
      ['gauntlet', () => B.get('gRuntime').potionPad],
    ]) {
      B.startRoom(room);
      B.setInput({});
      pad.buttons[3].pressed = false;
      for (let i = 0; i < 5; i++) window.__env.frame();
      pad.buttons[3].pressed = true;
      window.__env.frame();
      window.__env.frame();
      out[room] = get();
    }
    return out;
  }, fakePad());
  expect(r).toEqual({ robotron: true, tilt: true, gauntlet: true });
});

test("holding the controller's room-action button while walking into a room does not skip its rules card", async ({
  page,
}) => {
  await openGame(page);
  const r = await page.evaluate((padShape) => {
    const B = window.__bmbp;
    const pad = padShape;
    navigator.getGamepads = () => [pad];
    B.startRoom('tilt');
    B.setInput({});
    pad.buttons[3].pressed = true;
    for (let i = 0; i < 3; i++) window.__env.frame();
    B.startRoom('robotron', { skipBriefing: false });
    window.__env.frame();
    const heldThrough = !!B.get('state').roomBriefing;
    pad.buttons[3].pressed = false;
    window.__env.frame();
    pad.buttons[3].pressed = true;
    window.__env.frame();
    return { heldThrough, freshPress: !B.get('state').roomBriefing };
  }, fakePad());
  expect(r).toEqual({ heldThrough: true, freshPress: true });
});

test('How to Play explains the Tactical Roll perk', async ({ page }) => {
  await openGame(page);
  const t = await page.evaluate(() => document.querySelector('#howOverlay .menu-perk-help').textContent);
  expect(t).toContain('H · Tactical Roll');
  expect(t).toContain('Recharges in 3 seconds');
});

test('the circuit map works for a room without a secret (S06-8)', async ({ page }) => {
  const errors = await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('money');
    const cfg = B.get('ROOMS').motor;
    const saved = cfg.secret;
    delete cfg.secret;
    const out = [];
    for (const f of [() => B.call('openMap'), () => B.call('selectMapRoom', 'motor')]) {
      try {
        f();
        out.push('ok');
      } catch (e) {
        out.push(e.message);
      }
    }
    const dots = document.querySelectorAll('#circuitSvg [data-room="motor"] .secret-dot').length;
    cfg.secret = saved;
    return { out, dots };
  });
  expect(r).toEqual({ out: ['ok', 'ok'], dots: 0 });
  expect(errors).toEqual([]);
});

test('the title screen spotlight moves on by one per visit (S14-1)', async ({ page }) => {
  await openGame(page);
  const d = await page.evaluate(() => {
    const B = window.__bmbp;
    const s0 = B.get('menuUI').spot;
    B.call('setOverlay', null);
    B.call('setOverlay', 'titleOverlay');
    return B.get('menuUI').spot - s0;
  });
  expect(d).toBe(1);
});

test('a Tilt boss start does not say "break the target banks" (S13-4)', async ({ page }) => {
  await openGame(page);
  const s = await page.evaluate(() => {
    const B = window.__bmbp;
    B.get('dev').values['tilt.startStage'] = 'boss';
    B.call('devStart', 'tilt');
    return { stage: B.get('state').tilt.stage, caption: B.get('state').caption };
  });
  expect(s.stage).toBe('boss');
  expect(s.caption).not.toBe('Break the target banks.');
});

test('Robotron shows the wave 1 hint instead of overwriting it (S13-missed)', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('robotron');
    return { hint: B.get('R_WAVES')[0].hint, caption: B.get('state').caption };
  });
  expect(r.caption).toBe(r.hint);
});

test('Tilt hints appear on screen, then the normal prompt returns', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('tilt');
    B.setInput({});
    for (let i = 0; i < 6; i++) window.__env.frame();
    const first = document.getElementById('arcadePrompt').innerText;
    B.call('tNotice', 'MOVE CLOSER TO A STEEL BALL', 2);
    for (let i = 0; i < 6; i++) window.__env.frame();
    const notice = document.getElementById('arcadePrompt').innerText;
    for (let i = 0; i < 150; i++) window.__env.frame();
    const after = document.getElementById('arcadePrompt').innerText;
    return { first, notice, after };
  });
  expect(r.first).toBe('SHOOT STEEL BALLS / T / Y: CATCH + LAUNCH');
  expect(r.notice).toBe('MOVE CLOSER TO A STEEL BALL');
  expect(r.after).toContain('CATCH BALL');
});

test('after a crash the pause card says how to recover, and the next pause is normal again (S07-missed)', async ({
  page,
}) => {
  const errors = await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('money');
    // Make drawing the frame throw: the canvas refuses to save its state.
    const ctx = B.get('ctx');
    ctx.save = () => {
      throw new Error('test crash');
    };
    window.__env.frame();
    delete ctx.save;
    const note = document.getElementById('pauseNote');
    const crashed = { mode: B.get('state').mode, note: note.innerText, visible: note.checkVisibility() };
    B.call('resumeGame');
    B.call('pauseGame');
    return { crashed, heading: document.getElementById('pauseHeading').innerText };
  });
  expect(r.crashed).toEqual({ mode: 'pause', note: 'Restart the show to try again.', visible: true });
  expect(r.heading).toBe('BROADCAST PAUSED');
  expect(errors.some((e) => e.includes('Game loop error'))).toBe(true);
});

test('room banners show their subtitle line and their full length', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('motor');
    const banner = { ...B.get('state').banner };
    B.setInput({});
    window.__env.frame();
    const withSub = B.snapshot().parts.canvas;
    B.get('state').banner.sub = '';
    B.call('render');
    const without = B.snapshot().parts.canvas;
    return { max: banner.max, sub: banner.sub, drawn: withSub !== without };
  });
  expect(r.max).toBe(3);
  expect(r.sub).toMatch(/^SECRET: /);
  expect(r.drawn).toBe(true);
});

test('every banner subtitle and secret clue can be drawn with the pixel font', async ({ page }) => {
  await openGame(page);
  const missing = await page.evaluate(() => {
    const B = window.__bmbp;
    const font = B.get('FONT');
    const texts = [
      ...Object.values(B.get('ROOMS')).map((r) => 'SECRET: ' + String(r.clue || '')),
      ...Object.values(B.get('SECRETS')).map((r) => 'SECRET ROOM / ' + String(r.spawn || '')),
    ];
    return [...new Set(texts.flatMap((t) => [...t.toUpperCase()].filter((ch) => ch !== ' ' && !font[ch])))];
  });
  expect(missing).toEqual([]);
});

test('every room guide opens from Featured Maps without an error', async ({ page }) => {
  const errors = await openGame(page);
  const opened = await page.evaluate(() => {
    const B = window.__bmbp;
    document.getElementById('showEnter').click();
    const out = [];
    for (const t of B.get('MENU_THEMES')) {
      document.getElementById('menuFeaturedTitle').click();
      document.getElementById(t.button).click();
      out.push(B.get('state').mode === t.overlay && !document.getElementById(t.overlay).hidden);
      document.getElementById(t.close).click();
      document.getElementById('menuFeaturedBack').click();
    }
    return out;
  });
  expect(opened.every(Boolean)).toBe(true);
  expect(errors).toEqual([]);
});
