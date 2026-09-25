// The test report: one JSON file describing the test at this moment (settings, room, player, boss, counts, every
// enemy, the diagnostics and a summary of the session recording). It is evidence for a bug report, not a saved game.
import type {DevHost} from '../dev-api.ts';
import {diagSections, type DiagPerf} from './dev-diag.ts';
import type {DevSettings} from '../model/dev-settings.ts';

const MAX_ENEMIES = 400;

export function testReport(host: DevHost, values: DevSettings, perf: DiagPerf, tour: string): unknown {
  const w = host.world(), t = host.tuning(), session = host.session();
  const base = {version: 2, kind: 'bmbp-test-report', build: session?.build ?? '', gameplay: session?.gameplay ?? 0,
    testActive: w?.config.kind === 'dev', settings: values.changed(), tuningHash: t.hash, perf, tour};
  if (!w) return base;
  const p = w.players[0], canvas = host.canvas();
  return {...base,
    viewport: {width: canvas.clientWidth, height: canvas.clientHeight, scale: host.viewScale()},
    config: w.config, seed: w.seed,
    state: {room: w.circuit.current, phase: w.phase, time: w.t, tick: w.tick, score: w.team.score,
      hp: p?.hp ?? 0, perks: p?.perks ?? [], path: w.circuit.path,
      arrival: w.encounter ? {elapsed: w.encounter.t, closed: w.encounter.closed} : null},
    player: p ? {x: p.x, y: p.y, weapon: p.weapon, weaponSeconds: p.weaponT, level: p.weaponLevel, shield: p.shield,
      invulnerabilitySeconds: p.invulnerabilityT, wipes: p.wipes, vehicle: p.vehicle, slots: p.weaponSlots,
      adrenaline: p.adrenaline, hidden: p.hidden} : null,
    boss: w.boss ? {hp: w.boss.hp, maxHp: w.boss.maxHp, phase: w.boss.phase} : null,
    room: w.room,
    counts: {enemies: w.enemies.length, playerShots: w.bullets.length, enemyShots: w.shots.length,
      pickups: w.pickups.length, hazards: w.hazards.length},
    enemies: w.enemies.slice(0, MAX_ENEMIES).map(e => ({id: e.id, type: e.type, x: e.x, y: e.y, hp: e.hp,
      maxHp: e.maxHp, speed: e.speed, radius: e.r, shotTimer: e.shootT})),
    diagnostics: diagSections(w, t, perf, tour),
    session: session ? {steps: session.count, truncated: session.truncated, testFrom: session.testFrom} : null,
  };
}
