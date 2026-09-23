// Pins for fixed co-op bugs that one page can reproduce (the multi-player ones are in tests/replay/coop-fixes.spec.js).
import { test, expect } from '@playwright/test';
import { openGame } from '../replay/harness.js';

test('a host uses ICE candidates that arrive while it is still reading the offer (S08-4)', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(async () => {
    const B = window.__bmbp;
    const added = [];
    let finishRemote;
    class FakePC {
      constructor() {
        this.remoteDescription = null;
      }
      setRemoteDescription(d) {
        return new Promise((resolve) => {
          finishRemote = () => {
            this.remoteDescription = d;
            resolve();
          };
        });
      }
      addIceCandidate(c) {
        added.push(c);
        return Promise.resolve();
      }
      createAnswer() {
        return Promise.resolve({ type: 'answer', sdp: 'x' });
      }
      setLocalDescription() {
        return Promise.resolve();
      }
      createDataChannel() {
        return { close() {} };
      }
      close() {}
    }
    window.RTCPeerConnection = FakePC;
    const coop = B.get('coop');
    Object.assign(coop, { role: 'host', closing: false, options: { relay: false, iceServers: [], iceTransportPolicy: 'all' } });
    const offer = B.call('coopSignalMessage', {
      type: 'OFFER',
      src: 'guest1',
      payload: { connectionId: 'dc_1', sdp: { type: 'offer', sdp: 'x' }, metadata: { game: B.get('COOP_BUILD') } },
    });
    await B.call('coopSignalMessage', {
      type: 'CANDIDATE',
      src: 'guest1',
      payload: { connectionId: 'dc_1', candidate: { candidate: 'candidate:1 1 udp 1 10.0.0.1 5000 typ host' } },
    });
    finishRemote();
    try {
      await offer;
    } catch {}
    const link = coop.links.get('guest1');
    const result = { added: added.length, stranded: link?.candidates?.length ?? 0 };
    for (const l of coop.links.values()) clearTimeout(l.timeout);
    coop.links.clear();
    Object.assign(coop, { role: 'solo', options: null });
    return result;
  });
  expect(r).toEqual({ added: 1, stranded: 0 });
});

test('player shots are capped at 600, the limit guests accept (S08-y)', async ({ page }) => {
  await openGame(page);
  const n = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('money', { weapon: 'spread' });
    const bullets = B.get('bullets');
    for (let i = 0; i < 650; i++)
      bullets.push({ owner: 0, x: 300, y: 300, px: 0, py: 0, vx: 0, vy: 0, angle: 0, type: 'spread', t: 100, r: 3, damage: 0, dead: false, hitIds: new Set() });
    B.get('p').fireT = 0;
    B.call('fireSinglePlayer', 0);
    return B.get('bullets').length;
  });
  expect(n).toBe(600);
});

test('a drawing error while drawing a teammate cannot leave their colours and stats swapped in (S08-11)', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('money');
    const p0 = B.get('p');
    const cyan = B.get('C').cyan;
    // A teammate whose position cannot be read makes drawing them throw halfway through.
    const q = new Proxy({ ...p0, pid: 1, x: 200, y: 200 }, {
      get(t, k) {
        if (k === 'x') throw Error('boom');
        return t[k];
      },
    });
    try {
      B.call('coopDrawPlayer', q);
    } catch {}
    return { sameP: B.get('p') === p0, sameColor: B.get('C').cyan === cyan };
  });
  expect(r).toEqual({ sameP: true, sameColor: true });
});

test("turning the host's own announcer off does not cut the guests' announcer (S01-3)", async ({ page }) => {
  await openGame(page);
  const types = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('money');
    const coop = B.get('coop');
    Object.assign(coop, { role: 'host', running: true, events: [] });
    const el = document.getElementById('announcerVolume');
    el.value = '0';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    const out = coop.events.map((e) => e.type);
    Object.assign(coop, { role: 'solo', running: false, events: [] });
    return out;
  });
  expect(types).not.toContain('stopVoice');
});

test('enemies do not spawn from a door a co-op guest is standing in (S04-5)', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('motor');
    const coop = B.get('coop');
    const doors = B.get('doors');
    const host = B.get('p');
    const pattern = B.call('roomDef').pattern || [0, 1, 2, 3];
    const camped = pattern[0];
    Object.assign(host, { pid: 0, connected: true, deadT: 0, x: 480, y: 300 });
    const guest = { ...host, pid: 1, x: doors[camped].x, y: doors[camped].y };
    const saved = { running: coop.running, role: coop.role, players: coop.players, myId: coop.myId };
    Object.assign(coop, { running: true, role: 'host', players: [host, guest], myId: 0 });
    const sides = [];
    for (let i = 0; i < 8; i++) sides.push(B.call('encounterDoor', i));
    Object.assign(coop, saved);
    return { camped, sides, pattern };
  });
  expect(r.pattern.length).toBeGreaterThan(1);
  expect(r.sides).not.toContain(r.camped);
});

test("the host's HUD keeps showing the host's lives when a teammate is hit", async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const B = window.__bmbp;
    B.startRoom('motor');
    const coop = B.get('coop');
    const host = B.get('p');
    Object.assign(host, { pid: 0, connected: true, deadT: 0, lives: 3, invuln: 0, invulnerabilityT: 0, shield: 0 });
    const guest = { ...host, pid: 1, lives: 2, x: host.x + 200 };
    const saved = { running: coop.running, role: coop.role, players: coop.players, myId: coop.myId };
    Object.assign(coop, { running: true, role: 'host', players: [host, guest], myId: 0 });
    B.call('hitPlayer', 25, guest);
    const shown = document.getElementById('compactLives').textContent;
    Object.assign(coop, saved);
    return { shown, guestLives: guest.lives };
  });
  expect(r.guestLives).toBe(1);
  expect(r.shown).toBe('3');
});
