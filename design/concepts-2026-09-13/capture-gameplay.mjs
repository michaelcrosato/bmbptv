import { chromium, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { loadGame, run } from '../../tests/helpers/game.mjs';

// Run from the repository root with the existing offline dev server on port 3108.
// Reuses the repository's response-only test hook; never changes shipped HTML.
const output = new URL('./screenshots/', import.meta.url);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
const only = new Set(process.argv.slice(2));
const captures = only.size ? JSON.parse(await readFile(new URL('./capture-manifest.json', import.meta.url), 'utf8')).captures : [];
const errors = [];
const viewport = { width: 1920, height: 1080 };
const source = await readFile(new URL('../../bmbptv.html', import.meta.url));
const sourceSha256 = createHash('sha256').update(source).digest('hex');

async function openGame(size = viewport) {
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: 1, baseURL: 'http://127.0.0.1:3108' });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.route('**/cloud-config.json', route => route.fulfill({ contentType: 'application/json', body: '{"enabled":false}' }));
  await loadGame(page);
  return { page, context };
}

try {
  const inventory = await openGame();
  const rooms = await run(inventory.page, () => {
    const featured = new Set(MENU_THEMES.map(theme => theme.id));
    const main = CIRCUIT_ROUTE.filter(id => !featured.has(id));
    const secrets = main.flatMap(id => ROOMS[id].secret ? [ROOMS[id].secret] : []);
    const themeSecrets = Object.keys(SECRETS).filter(id => !secrets.includes(id));
    return [...main, ...secrets, ...themeSecrets].map(id => ({
      id, name: roomDef(id).name, theme: roomDef(id).theme, kind: roomDef(id).kind || 'combat',
      group: ROOMS[id] ? 'core' : featured.has(SECRETS[id].parent) ? 'theme-linked secret' : 'core secret',
      parent: SECRETS[id]?.parent || null,
    }));
  });
  await inventory.context.close();

  for (const [index, room] of rooms.entries()) {
    if (only.size && !only.has(room.id)) continue;
    const { page, context } = await openGame();
    await page.evaluate(id => window.__gameTest(`devStart(${JSON.stringify(id)});`), room.id);
    const snapshot = await run(page, () => {
      const prizeRoom = ['bonus', 'secretBonus', 'lounge'].includes(roomDef().kind);
      const minimum = prizeRoom ? 150 : circuit.current === 'money' ? 300 : 570;
      let frames = 0;
      for (; frames < minimum + 420; frames++) {
        const t = frames / 60;
        // Standard keyboard/mouse input: circle the center and aim at the nearest enemy.
        const target = { x: W / 2 + Math.sin(t * .6) * W * .2, y: H / 2 + Math.cos(t * .6) * H * .21 };
        keys.clear();
        if (Math.abs(target.x - p.x) > 12) keys.add(target.x > p.x ? 'KeyD' : 'KeyA');
        if (Math.abs(target.y - p.y) > 12) keys.add(target.y > p.y ? 'KeyS' : 'KeyW');
        const enemiesByDistance = enemies.filter(enemy => !enemy.dead && !enemy.claimable)
          .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
        const aim = enemiesByDistance[0] || (boss && !boss.dead ? boss : { x: W / 2, y: H / 2 });
        mouse.active = true; mouse.sx = NaN; mouse.sy = NaN;
        mouse.x = aim.x; mouse.y = aim.y; mouse.down = !prizeRoom;
        clock += STEP; update(STEP); adaptiveLayout();
        const combatVisible = circuit.current !== 'money' || enemies.filter(enemy => !enemy.dead).length >= 5;
        if (frames >= minimum && combatVisible && p.deadT <= 0 && state.lives > 0 && !state.banner && state.freeze <= 0 && state.flash < .03) break;
      }
      clearInputs(); render(); updateHUD(true);
      return {
        room: circuit.current, mode: state.mode, phase: state.phase,
        simulatedSeconds: Number((frames / 60).toFixed(2)), lives: state.lives,
        alive: p.deadT <= 0 && state.lives > 0,
        enemies: enemies.filter(enemy => !enemy.dead).length, pickups: pickups.length,
        weapon: p.weapon, score: state.score, boss: boss ? { phase: boss.phase, hp: boss.hp } : null,
        recordsOff: dev.active, view: cameraMode(), world: { width: W, height: H },
      };
    });
    expect(snapshot.room).toBe(room.id);
    expect(snapshot.mode).toBe('play');
    expect(snapshot.alive, room.name + ' has a living contestant').toBe(true);
    expect(snapshot.recordsOff).toBe(true);
    const file = `${String(index + 2).padStart(2, '0')}-${room.id}.png`;
    await page.screenshot({ path: fileURLToPath(new URL(file, output)) });
    const capture = { ...room, ...snapshot, file: 'screenshots/' + file, viewport };
    const previous = captures.findIndex(item => item.id === room.id);
    if (previous >= 0) captures[previous] = capture;
    else captures.push(capture);
    console.log(`${room.name}: ${snapshot.phase}, ${snapshot.enemies} enemies, ${snapshot.pickups} pickups -> ${file}`);
    await context.close();
  }

  if (!only.size) {
    const phone = await openGame({ width: 390, height: 844 });
    await phone.page.screenshot({ path: fileURLToPath(new URL('29-current-menu-phone.png', output)) });
    await phone.context.close();
  }
  expect(errors).toEqual([]);
  await writeFile(new URL('./capture-manifest.json', import.meta.url), JSON.stringify({
    source: 'bmbptv.html', sourceSha256, date: '2026-09-13', viewport,
    method: 'Repository Playwright helper with seeded random and fixed 1/60-second stepping. Existing devStart selects each room; ordinary keyboard/mouse inputs then drive the actual game simulation. Default dev spread gun, 3 lives, skip introductions. God mode is off; ordinary respawn/pickup protection can appear. No extra enemies, prize insertion, or game source edits. DEV TEST / RECORDS OFF remains visible. Cloud disabled in isolated contexts.',
    scope: 'Nine non-featured core rooms and all eighteen secrets, which use the standard arena renderer. Nine secrets descend from featured themes and are included as additional references.',
    errors, captures,
  }, null, 2));
} finally {
  await browser.close();
}
