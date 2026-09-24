// Entering the keep: the generators, their guards, the floor items and the heroes' start, then the 10-second class
// choice that holds the whole step (combat, timers and drain wait) until everyone has picked or time runs out.
import {
  announce, emit, setPhase, sound, tune, type Player, type RoomChoice, type Sim,
} from '../../../sim/sim-api.ts';
import {GNT_CHOICE, GNT_HERO_IDS, GNT_HEROES, GNT_SOURCES, GNT_START, GNT_TEXT} from '../gauntlet.data.ts';
import {gEnemy, gntHero, gPlayer, gPlayerOf, gRoom, isGntHero, type GntChoice} from '../gauntlet-state.ts';
import {GNT, GNT_HERO_KEYS} from '../gauntlet-tuning.ts';
import {gntSkipToBoss} from '../foes/gauntlet-foes-api.ts';
import {gntDrop, gntSpawn} from '../keep/gauntlet-keep-api.ts';
import {gntSetHero} from './gauntlet-heroes.ts';

const eligible = (p: Player) => p.connected && p.lives > 0;

// Play starts after the class choice: a King start (practice or Dev) names the King, not the generators.
function combatBegins(s: Sim): void {
  const text = gRoom(s).stage === 'king' ? GNT_TEXT.king : GNT_TEXT.start;
  announce(s, text[0], text[1], 'wave', 3, text[2]);
  sound(s, 'go');
}

function placeKeep(s: Sim): void {
  GNT_SOURCES.forEach((src, i) => {
    const gen = gntSpawn(s, 'gGenerator', src.x, src.y);
    if (!gen) return;
    Object.assign(gEnemy(gen), {kind: src.type, key: src.key, source: i});
    gen.shootT = 1.8 + i * 0.45;
  });
  for (const [x, y] of GNT_START.food) gntDrop(s, 'gFood', x, y);
  for (const [x, y] of GNT_START.chests) gntDrop(s, 'gChest', x, y);
  for (const [x, y] of GNT_START.potions) gntDrop(s, 'gPotion', x, y);
  gntDrop(s, 'invulnerability', GNT_START.star[0], GNT_START.star[1]);
  gntDrop(s, GNT_START.gun.type, GNT_START.gun.x, GNT_START.gun.y, GNT_START.gun.ttl);
  const {x, y, gap} = GNT_START.players, players = s.w.players.filter(p => p.connected);
  players.forEach((p, i) => {
    p.x = x + (i - (players.length - 1) / 2) * gap;
    p.y = y;
    p.invuln = Math.max(p.invuln, 2.5);
  });
  for (const src of GNT_SOURCES) for (const dx of [-40, 40]) gntSpawn(s, src.guard, src.x + dx, src.y + 44);
}

export function gntEnter(s: Sim, returning: boolean): void {
  // A cleared keep reopens as it was left (the circuit opens the exits and welcomes the team back).
  if (returning) return;
  const t = s.w.team;
  setPhase(s, 'combat');
  s.w.encounter = null;
  Object.assign(t, {giftChosen: false, chain: 0, chainT: 0, mult: 1});
  placeKeep(s);
  if (s.w.config.loadout === 'king' || tune(s, GNT.keys.startStage) === 'boss') gntSkipToBoss(s);
  if (s.w.config.kind === 'dev' && tune(s, GNT.keys.skipClassChoice)) { combatBegins(s); return; }
  const room = gRoom(s), total = GNT_CHOICE.seconds;
  room.choice = {active: true, left: total, total, chosen: ['', '', '', '']};
  for (const p of s.w.players) if (eligible(p)) gPlayer(p).chosen = false;
  emit(s, {k: 'voiceStop'});
  emit(s, {k: 'run', what: 'classChoice', room: 'gauntlet'});
}

const allChosen = (s: Sim, c: GntChoice) => s.w.players.every(p => !eligible(p) || c.chosen[p.pid]);

function finish(s: Sim, c: GntChoice): void {
  for (const p of s.w.players) {
    if (!eligible(p)) continue;
    const gp = gPlayer(p), hero = c.chosen[p.pid] || gp.hero;
    c.chosen[p.pid] = hero;
    gntSetHero(s, p, hero, false);
    p.invuln = Math.max(p.invuln, 2.5);
  }
  c.active = false;
  c.left = 0;
  combatBegins(s);
}

// Holds the step while the class choice is open. The clock only moves when the game steps, so pausing pauses it.
export function gntHoldStep(s: Sim): boolean {
  const c = gRoom(s)?.choice;
  if (!c?.active) return false;
  c.left = Math.max(0, c.left - s.dt);
  if (c.left <= 0.00001 || allChosen(s, c)) finish(s, c);
  return true;
}

// A player's pick (the {c: 'choice'} command). Unknown classes, late or repeated picks are ignored.
export function gntChoose(s: Sim, p: Player, id: string): void {
  const c = gRoom(s)?.choice;
  if (!c?.active || !isGntHero(id) || !eligible(p) || c.chosen[p.pid]) return;
  c.chosen[p.pid] = id;
  gntSetHero(s, p, id, false);
  sound(s, 'power', p.pid);
  if (allChosen(s, c)) finish(s, c);
}

function stats(s: Sim, id: typeof GNT_HERO_IDS[number]): [string, number][] {
  const h = GNT_HEROES[id], keys = GNT_HERO_KEYS[id], rate = 1 / tune(s, keys.interval);
  const dps = rate * tune(s, keys.damage) * h.spread.length;
  return [['VITALITY', h.hp / 120], ['SPEED', h.speed / 1.16], ['FIRE RATE', rate / 6.25], ['POWER', dps / 12.5]];
}

// What the class choice screen shows this player now, or null when it is closed. The room's rule card comes first:
// its hold freezes the choice clock, so a screen on top of the card would hide it and show a stalled countdown.
export function gntChoiceView(s: Sim, p: Player): RoomChoice | null {
  const c = gRoom(s)?.choice;
  if (!c?.active || s.w.broadcast.briefing) return null;
  const scale = tune(s, GNT.keys.vitalityScale), mine = c.chosen[p.pid] ?? '';
  const n = s.w.players.filter(eligible).length, ready = s.w.players.filter(q => eligible(q) && c.chosen[q.pid]).length;
  const fallback = gntHero(gPlayerOf(p)?.hero ?? 'warrior').name;
  const picked = mine ? `${gntHero(mine).name} SELECTED${n > 1 ? ` / ${ready}/${n} READY` : ''}` : '';
  const status = !eligible(p) ? 'WAITING FOR THE TEAM' : picked || 'Choose one class. Combat is paused.';
  return {
    eyebrow: GNT_CHOICE.eyebrow, title: GNT_CHOICE.title, left: c.left, total: c.total, chosen: mine,
    timer: `${mine ? 'START IN' : `AUTO: ${fallback} IN`} ${c.left.toFixed(1)}s`, status,
    options: GNT_HERO_IDS.map((id, i) => {
      const h = GNT_HEROES[id];
      return {id, name: h.name, detail: h.weapon, color: h.color, key: String(i + 1), stats: stats(s, id),
        text: `${h.desc} ${Math.round(h.hp * scale)} vitality.`};
    }),
  };
}
