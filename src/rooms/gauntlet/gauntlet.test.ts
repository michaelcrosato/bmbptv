import {describe, expect, it} from 'vitest';
import type {LineRef} from '../../core/core-api.ts';
import {lineText, upper} from '../../lang/lang-api.ts';
import {atan2, hashValue, NEUTRAL_INPUT, quantizeAim, type InputFrame} from '../../core/core-api.ts';
import {buildTuningTable} from '../../tuning/tuning-api.ts';
import {
  damageEnemy, hitPlayer, makeRoomRegistry, makeSim, newRunWorld, practiceConfig, roomRecord, SIM_TUNING, spawnEnemy,
  step, type Enemy, type Player, type Sim, type StepContext, type World,
} from '../../sim/sim-api.ts';
import {GAUNTLET_ROOM} from './gauntlet-room.ts';
import type {GntEnemy, GntPlayer, GntRoom} from './gauntlet-state.ts';
import {gntBlockedIn, gntWalls} from './keep/gauntlet-keep-api.ts';

// What players read: a line in English (rooms hand their words on as lines), or a room's own text as it is.
const said = (v: LineRef | string | null | undefined): string => (!v ? '' : typeof v === 'string' ? v : lineText(v));

const REG = makeRoomRegistry([GAUNTLET_ROOM]);
const TUNING = [...SIM_TUNING, ...GAUNTLET_ROOM.tuning];
// No drain, traps, Death, supplies or monster AI: scripted tests move things by hand.
const CALM = {'gnt.drain': 0, 'gnt.traps': false, 'gnt.reaper': false, 'spawn.supplies': false, 'sim.freezeAI': true};

const ctx = (over: Record<string, unknown> = {}): StepContext => ({tuning: buildTuningTable(TUNING, over), rooms: REG});
const room = (w: World) => w.room as GntRoom;
const me = (w: World) => w.players[0] as Player;
const hero = (w: World) => me(w).room as GntPlayer;
const sim = (w: World, c: StepContext): Sim => makeSim(w, c.tuning, REG);
const idle = (w: World, c: StepContext, n: number) => { for (let i = 0; i < n; i++) step(w, [NEUTRAL_INPUT], [], c); };
const dev = (s: Sim, id: string) => GAUNTLET_ROOM.devActions.find(a => a.id === id)?.run(s);
const alive = (w: World, type: string) => w.enemies.filter(e => e.type === type && !e.dead);

// Step through the rule card until the class choice's clock is running.
function toChoice(w: World, c: StepContext): void {
  for (let i = 0; i < 1200 && !((room(w)?.choice?.left ?? 10) < 10); i++) step(w, [NEUTRAL_INPUT], [], c);
}

function start(pick: string, over: Record<string, unknown> = {}, seed = 11): {w: World; c: StepContext} {
  const c = ctx(over), w = newRunWorld(practiceConfig('gauntlet', 'P1'), seed);
  toChoice(w, c);
  GAUNTLET_ROOM.choose?.(sim(w, c), me(w), pick);
  for (let i = 0; i < 300 && w.broadcast.lock > 0; i++) idle(w, c, 1); // the rule card's short input grace
  idle(w, c, 1);
  return {w, c};
}

// Aim at the nearest monster (Death excepted), fire, and circle the lower hall.
function bot(w: World): InputFrame {
  const p = me(w);
  let best: Enemy | null = null, bd = Infinity;
  for (const e of w.enemies) {
    const d = (e.x - p.x) * (e.x - p.x) + (e.y - p.y) * (e.y - p.y);
    if (!e.dead && e.type !== 'gDeath' && d < bd) { bd = d; best = e; }
  }
  const tx = 480 + Math.round(Math.sin(w.t * 0.5) * 300), ty = 420 + Math.round(Math.sin(w.t * 0.8) * 40);
  const axis = (v: number) => Math.max(-127, Math.min(127, Math.round(v * 2)));
  return {...NEUTRAL_INPUT, mx: axis(tx - p.x), my: axis(ty - p.y), fire: !!best, room: w.tick % 900 === 0 ? 1 : 0,
    aim: best ? quantizeAim(atan2(best.y - p.y, best.x - p.x)) : 0};
}

function play(seed: number, steps: number): World {
  const c = ctx(), w = newRunWorld(practiceConfig('gauntlet', 'P1'), seed);
  for (let i = 0; i < steps; i++) step(w, [bot(w)], [], c);
  return w;
}

describe('the Hollow Keep', () => {
  it('opens with four seals, eight guards and the class choice holding the step', () => {
    const c = ctx(), w = newRunWorld(practiceConfig('gauntlet', 'P1'), 3);
    toChoice(w, c);
    expect(alive(w, 'gGenerator')).toHaveLength(4);
    expect(w.enemies.filter(e => e.type !== 'gGenerator')).toHaveLength(8);
    expect(w.pickups.filter(i => i.type === 'gChest')).toHaveLength(4);
    const view = GAUNTLET_ROOM.choice?.(sim(w, c), me(w));
    expect(view?.options.map(o => o.id)).toEqual(['warrior', 'valkyrie', 'wizard', 'elf']);
    expect(said(view?.timer)).toBe('AUTO: WARRIOR IN 10s'); // tenths of a second, as numbers in the language
    const t = w.t, left = room(w).choice?.left ?? 0, spots = w.enemies.map(e => `${e.x},${e.y}`).join();
    idle(w, c, 60);
    expect(w.t).toBe(t);
    expect(w.enemies.map(e => `${e.x},${e.y}`).join()).toBe(spots);
    expect(left - (room(w).choice?.left ?? 0)).toBeCloseTo(1, 5);
  });

  it('shows the rule card first: the choice screen stays shut while the card holds its clock', () => {
    const c = ctx(), w = newRunWorld(practiceConfig('gauntlet', 'P1'), 3);
    idle(w, c, 2);
    expect(w.broadcast.briefing?.room).toBe('gauntlet');
    expect(room(w).choice?.active).toBe(true);
    expect(GAUNTLET_ROOM.choice?.(sim(w, c), me(w))).toBeNull();
    toChoice(w, c);
    expect(w.broadcast.briefing).toBeNull();
    expect(said(GAUNTLET_ROOM.choice?.(sim(w, c), me(w))?.title)).toBe('CHOOSE YOUR CLASS');
  });

  it('picks warrior when time runs out, or the class a player chooses', () => {
    const c = ctx(), w = newRunWorld(practiceConfig('gauntlet', 'P1'), 3);
    toChoice(w, c);
    idle(w, c, 620);
    expect(room(w).choice?.active).toBe(false);
    expect(hero(w)).toMatchObject({hero: 'warrior', hpMax: 120, chosen: true});
    const b = start('elf');
    GAUNTLET_ROOM.choose?.(sim(b.w, b.c), me(b.w), 'wizard');
    expect(hero(b.w)).toMatchObject({hero: 'elf', hpMax: 90});
    expect(GAUNTLET_ROOM.playerSpeed?.(sim(b.w, b.c), me(b.w))).toBeCloseTo(1.16);
  });

  it('plays: generators summon, hero shots kill, and the run is deterministic', () => {
    const w = play(21, 3600);
    expect(w.team.kills).toBeGreaterThan(5);
    expect(w.nextId).toBeGreaterThan(60);
    expect(w.enemies.some(e => e.type === 'gGenerator' && e.hp < e.maxHp) || room(w).destroyed > 0).toBe(true);
    expect(hashValue(play(21, 1500))).toBe(hashValue(play(21, 1500)));
  });

  it('keeps playing identically after a JSON round trip', () => {
    const a = play(8, 1300), b = JSON.parse(JSON.stringify(a)) as World, c1 = ctx(), c2 = ctx();
    for (let i = 0; i < 400; i++) { step(a, [bot(a)], [], c1); step(b, [bot(b)], [], c2); }
    expect(hashValue(b)).toBe(hashValue(a));
  });

  it('takes hits from vitality first; at zero vitality a life goes', () => {
    const {w, c} = start('warrior', CALM), s = sim(w, c), p = me(w);
    p.invuln = 0;
    hitPlayer(s, p, 25);
    expect(hero(w).hp).toBe(95);
    expect(p.hp).toBe(5);
    p.invuln = 0;
    hero(w).hp = 10;
    hitPlayer(s, p, 25);
    expect(p.hp).toBe(4);
    expect(hero(w).hp).toBe(120);
  });

  it('lets only a potion (or a wipe) touch Death, even as it arrives', () => {
    const {w, c} = start('warrior', CALM), s = sim(w, c), p = me(w);
    dev(s, 'gauntlet.death');
    const death = alive(w, 'gDeath')[0] as Enemy;
    death.spawn = 0;
    damageEnemy(s, death, 5, {kind: 'normal'});
    expect(death.hp).toBe(death.maxHp);
    Object.assign(death, {x: p.x + 100, y: p.y, spawn: 0.8});
    GAUNTLET_ROOM.action?.(s, p);
    expect(death.dead).toBe(true);
    expect(room(w).potionsUsed).toBe(1);
    expect(hero(w).potions).toBe(0);
  });

  it('sends Death once two seals break, and waits a full gap after it falls', () => {
    const {w, c} = start('warrior', {...CALM, 'gnt.reaper': true}), s = sim(w, c);
    Object.assign(room(w), {destroyed: 2, reaperT: 0.01});
    idle(w, c, 2);
    expect(alive(w, 'gDeath')).toHaveLength(1);
    idle(w, c, 60);
    expect(room(w).reaperT).toBe(36); // no countdown while Death walks, so no chain of arrivals
    const death = alive(w, 'gDeath')[0] as Enemy;
    death.spawn = 0;
    damageEnemy(s, death, 1e5, {kind: 'magic'});
    idle(w, c, 60);
    expect(alive(w, 'gDeath')).toHaveLength(0);
    expect(room(w).reaperT).toBeCloseTo(35, 5);
  });

  it('lets a ghost that touches a protected hero vanish without paying out', () => {
    const {w, c} = start('warrior', {...CALM, 'sim.freezeAI': false, 'gnt.generators': false});
    const s = sim(w, c), p = me(w);
    dev(s, 'clearEnemies');
    const ghost = spawnEnemy(s, 'gGhost', 2, {x: p.x + 6, y: p.y, facing: 0}) as Enemy, score = w.team.score;
    p.invuln = 5;
    idle(w, c, 2);
    expect(ghost.dead).toBe(true);
    expect(w.team.score).toBe(score);
  });

  it('lets shots destroy food, which counts against the secret', () => {
    const {w, c} = start('elf', CALM);
    dev(sim(w, c), 'gauntlet.food');
    for (let i = 0; i < 20; i++) step(w, [{...NEUTRAL_INPUT, fire: true, aim: 0}], [], c);
    expect(room(w).foodLost).toBe(1);
  });

  it('hits a player once per spike activation', () => {
    const {w, c} = start('warrior', {...CALM, 'gnt.traps': true}), p = me(w);
    Object.assign(p, {x: 480, y: 348, invuln: 0});
    room(w).time = 1.32;
    idle(w, c, 1);
    expect(hero(w).hp).toBe(92);
    for (let i = 0; i < 45; i++) { p.invuln = 0; idle(w, c, 1); }
    expect(hero(w).hp).toBe(92);
  });

  it('teleports once per visit to a pad', () => {
    const {w, c} = start('warrior', CALM), p = me(w);
    Object.assign(p, {x: 112, y: 128});
    idle(w, c, 1);
    expect([p.x, p.y]).toEqual([848, 432]);
    idle(w, c, 200);
    expect([p.x, p.y]).toEqual([848, 432]);
    p.x = 800;
    idle(w, c, 1);
    p.x = 848;
    idle(w, c, 1);
    expect([p.x, p.y]).toEqual([112, 128]);
  });

  it('walks monsters around walls to reach a hero', () => {
    const {w, c} = start('warrior', {'gnt.drain': 0, 'gnt.traps': false, 'gnt.reaper': false, 'spawn.supplies': false,
      'gnt.generators': false, 'enemy.fire': false, 'player.god': true});
    const s = sim(w, c), p = me(w);
    dev(s, 'clearEnemies');
    Object.assign(p, {x: 170, y: 330});
    const grunt = spawnEnemy(s, 'gGrunt', 2, {x: 170, y: 240, facing: 0}) as Enemy;
    let closest = Infinity;
    for (let i = 0; i < 400; i++) {
      step(w, [NEUTRAL_INPUT], [], c);
      closest = Math.min(closest, Math.sqrt((grunt.x - p.x) * (grunt.x - p.x) + (grunt.y - p.y) * (grunt.y - p.y)));
    }
    expect(closest).toBeLessThan(grunt.r + p.r + 4);
  });

  it('wins: seals, keys, the gold gate, three phases of the King, then the clear', () => {
    const {w, c} = start('valkyrie', {...CALM, 'sim.freezeAI': false, 'gnt.generators': false, 'enemy.fire': false,
      'gnt.kingAdds': false, 'gnt.kingCharge': false, 'player.god': true});
    const s = sim(w, c), p = me(w);
    dev(s, 'clearEnemies');
    dev(s, 'gauntlet.seals');
    expect(room(w).destroyed).toBe(4);
    Object.assign(p, {x: 480, y: 330});
    idle(w, c, 1);
    expect(room(w).gate).toBe(false);
    for (const key of w.pickups.filter(i => i.type === 'gKey')) {
      Object.assign(p, {x: key.x, y: key.y});
      idle(w, c, 2);
    }
    expect(room(w).keys).toBe(2);
    Object.assign(p, {x: 480, y: 330});
    idle(w, c, 1);
    expect(room(w)).toMatchObject({gate: true, keys: 0, stage: 'king', flanks: true});
    // The King wakes at once: his banner is the one shown.
    expect(said(w.broadcast.banner?.text)).toBe('THE HOLLOW KING');
    const king = alive(w, 'gWarden')[0] as Enemy, ge = king.room as GntEnemy;
    for (const phase of [2, 3]) {
      idle(w, c, 150);
      damageEnemy(s, king, 5000, {owner: 0});
      expect(king.hp).toBeCloseTo(king.maxHp * (4 - phase) / 3, 5); // one hit never skips a phase
      idle(w, c, 1);
      expect(ge.phase).toBe(phase);
    }
    idle(w, c, 150);
    damageEnemy(s, king, 5000, {owner: 0});
    expect(king.dead).toBe(true);
    expect(room(w).stage).toBe('clear');
    expect(roomRecord(s).extra.gBossDead).toBe(1);
    idle(w, c, 120);
    expect(w.phase).toBe('intermission');
    expect(roomRecord(s).cleared).toBe(true);
  });

  it('opens real side routes when the King wakes, too narrow for the King himself', () => {
    const over = {...CALM, 'sim.freezeAI': false, 'gnt.generators': false, 'enemy.fire': false, 'player.god': true};
    const chase = (flanks: boolean): number => {
      const {w, c} = start('warrior', over), s = sim(w, c), p = me(w);
      dev(s, 'clearEnemies');
      room(w).flanks = flanks;                    // the gold gate stays shut: only the side gates can let it out
      Object.assign(p, {x: 300, y: 300});
      const grunt = spawnEnemy(s, 'gGrunt', 2, {x: 420, y: 208, facing: 0}) as Enemy;
      let closest = Infinity;
      for (let i = 0; i < 500; i++) {
        step(w, [NEUTRAL_INPUT], [], c);
        closest = Math.min(closest, Math.sqrt((grunt.x - p.x) * (grunt.x - p.x) + (grunt.y - p.y) * (grunt.y - p.y)));
      }
      return closest;
    };
    expect(chase(true)).toBeLessThan(30);
    expect(chase(false)).toBeGreaterThan(60);
    const {w, c} = start('warrior', {...CALM, 'gnt.startStage': 'boss'}), s = sim(w, c);
    const king = alive(w, 'gWarden')[0] as Enemy;
    Object.assign(king, {x: 420, y: 208});
    for (let i = 0; i < 80; i++) GAUNTLET_ROOM.moveEnemy?.(s, king, -4, 0);
    for (let i = 0; i < 80; i++) GAUNTLET_ROOM.moveEnemy?.(s, king, 0, 4);
    // The King stays inside the keep: he does not even step into the side gate (368 + his radius 27).
    expect(king.x).toBeGreaterThanOrEqual(395);
    expect(king.y).toBeLessThan(272);
  });

  it('keeps the King out of the side gates (he would wedge himself) but lets him out of the gold gate', () => {
    const {w, c} = start('warrior', {...CALM, 'sim.freezeAI': false, 'enemy.fire': false, 'player.god': true,
      'gnt.startStage': 'boss'});
    const king = alive(w, 'gWarden')[0] as Enemy;
    let wedged = 0;
    for (let i = 0; i < 900; i++) {
      Object.assign(me(w), {x: 850, y: 208 + (i % 120 < 60 ? 0 : 40)}); // east of the keep, level with the gate
      step(w, [NEUTRAL_INPUT], [], c);
      if (king.x > 566 && king.x < 700 && king.y > 150 && king.y < 245) wedged++;
    }
    expect(wedged).toBe(0);
    let closest = Infinity;                       // but he walks out through the gold gate after a hero outside
    for (let i = 0; i < 1800; i++) {
      Object.assign(me(w), {x: 120, y: 440});
      step(w, [NEUTRAL_INPUT], [], c);
      closest = Math.min(closest, Math.sqrt((king.x - 120) * (king.x - 120) + (king.y - 440) * (king.y - 440)));
    }
    expect(closest).toBeLessThan(130);
  });

  it('rolls the gold star once per kill (the shared roll), not twice', () => {
    const {w, c} = start('warrior', {...CALM, 'pickup.invulnerabilityDrop': 1, 'gnt.foodDrop': 0,
      'gnt.potionDrop': 0});
    const s = sim(w, c), stars = () => w.pickups.filter(i => i.type === 'invulnerability' && !i.collected).length;
    const before = stars(), grunt = spawnEnemy(s, 'gGrunt', 2, {x: 700, y: 440, facing: 0}) as Enemy;
    damageEnemy(s, grunt, 50, {owner: 0});
    expect(grunt.dead).toBe(true);
    expect(stars()).toBe(before + 1);
  });

  it('never leaves a room-clear prize inside a wall', () => {
    const {w, c} = start('warrior', {...CALM, 'gnt.startStage': 'boss'}), s = sim(w, c), p = me(w);
    Object.assign(p, {x: 268, y: 322});           // between the pillars, beside the divider wall
    dev(s, 'gauntlet.killKing');
    idle(w, c, 120);
    expect(w.phase).toBe('intermission');
    const walls = gntWalls(s), items = w.pickups.filter(i => !i.collected);
    expect(items.length).toBeGreaterThan(3);
    expect(items.filter(i => gntBlockedIn(walls, i.x, i.y, 12))).toEqual([]);
  });

  it('starts at the Hollow King from the King practice loadout and names him when play begins', () => {
    const c = ctx(CALM), w = newRunWorld(practiceConfig('gauntlet', 'P1', 5, 'blaster', 'king'), 5);
    toChoice(w, c);
    expect(room(w)).toMatchObject({stage: 'king', destroyed: 4, gate: true, chests: 0});
    expect(alive(w, 'gWarden')).toHaveLength(1);
    const ev = step(w, [NEUTRAL_INPUT], [{c: 'choice', pid: 0, id: 'elf'}], c);
    expect(ev.flatMap(e => (e.k === 'banner' ? [said(e.text)] : []))).toContain('THE HOLLOW KING');
    expect(hero(w).hero).toBe('elf');
  });

  it('writes its guide for the screen, which numbers the sections and adds the arrow', () => {
    const g = GAUNTLET_ROOM.guide;
    expect(g?.sections.every(sec => !/^\d/.test(said(sec.heading)))).toBe(true);
    expect(said(g?.practiceLabel)).not.toContain('→');
    expect(said(g?.subtitle)).not.toContain('FEATURED THEME MAP');
    expect(GAUNTLET_ROOM.practice.map(l => l.id)).toEqual(['standard', 'king']);
    expect(GAUNTLET_ROOM.practice.every(l => !/lives/i.test(said(l.detail)))).toBe(true); // the screen adds the lives
  });

  it('takes the pick the choice screen sends as a command', () => {
    const c = ctx(CALM), w = newRunWorld(practiceConfig('gauntlet', 'P1'), 5);
    toChoice(w, c);
    step(w, [NEUTRAL_INPUT], [{c: 'choice', pid: 0, id: 'wizard'}], c);
    expect(room(w).choice?.active).toBe(false);
    expect(hero(w)).toMatchObject({hero: 'wizard', hpMax: 90, chosen: true});
  });

  it('keeps the picked class when the team comes back from the Relic Vault', () => {
    const {w, c} = start('elf', CALM), s = sim(w, c);
    const again = GAUNTLET_ROOM.initPlayer?.(s, me(w)) as GntPlayer;
    expect(again).toMatchObject({hero: 'elf', hpMax: 90, hp: 90});
  });

  it('judges the Relic Vault on chests, food, potions and a clean fight', () => {
    const {w, c} = start('wizard', CALM), s = sim(w, c), rec = roomRecord(s);
    Object.assign(rec, {deaths: 0, wipes: 0, continues: 0, damageHits: 0, time: 140});
    Object.assign(rec.extra, {gChests: 4, gBossDead: 1, gFoodLost: 0, gPotionsUsed: 0});
    expect(GAUNTLET_ROOM.secretMet?.(s)).toBe(true);
    rec.extra.gFoodLost = 1;
    expect(GAUNTLET_ROOM.secretMet?.(s)).toBe(false);
    expect(said(GAUNTLET_ROOM.secretProgress?.(s))).toBe('0/4 CHESTS / PROTECT FOOD / NO POTIONS');
  });

  it('shows the objective, potions and vitality on the HUD', () => {
    const {w, c} = start('warrior', CALM), hud = GAUNTLET_ROOM.hud?.(sim(w, c), me(w));
    expect(said(hud?.objective)).toBe('SEALS 0/4 / KEYS 0/2');
    expect(said(hud?.action)).toBe('POTION 1');
    expect(hud?.fields.map(([k, v]) => [said(k), said(v)])).toContainEqual(['VITALITY', '120/120']);
    expect(hud?.markers.filter(m => m.label.id === 'room.gauntlet.marker.seal')).toHaveLength(4);
    // The HUD shows the prompt in capitals; T names the room action on a keyboard.
    expect(upper(said(hud?.prompt))).toBe('T: POTION · 4 GENERATORS → 2 KEYS → KING');
    const prompt = () => upper(said(GAUNTLET_ROOM.hud?.(sim(w, c), me(w)).prompt));
    room(w).keys = 2;                             // both keys in hand: the gate is next, seals or not
    expect(prompt()).toContain('2 KEYS → GOLD GATE');
    Object.assign(room(w), {keys: 0, gate: true}); // gate open, seals left
    expect(prompt()).toContain('BREAK THE LAST SEALS');
    const king = start('warrior', {...CALM, 'gnt.startStage': 'boss'});
    const kingHud = GAUNTLET_ROOM.hud?.(sim(king.w, king.c), me(king.w));
    expect(upper(said(kingHud?.prompt))).toContain('SHOOT THE KING');
    expect(kingHud?.fields.map(f => said(f[0]))).not.toContain('KEYS'); // the gold gate is already open
    const fresh = newRunWorld(practiceConfig('gauntlet', 'P1'), 3); // the HUD can draw before the first step
    expect(GAUNTLET_ROOM.hud?.(sim(fresh, ctx()), me(fresh)).objective).toBeNull();
  });

  it('can start at the King (Dev Mode), with no chests left', () => {
    const {w} = start('warrior', {...CALM, 'gnt.startStage': 'boss'});
    expect(room(w).stage).toBe('king');
    expect(alive(w, 'gWarden')).toHaveLength(1);
    expect(w.pickups.some(i => i.type === 'gChest')).toBe(false);
  });
});
