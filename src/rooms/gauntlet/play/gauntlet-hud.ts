// What the HUD shows in the keep (objective, POTION button, vitality, keys, the King's bar and markers) and the
// Relic Vault challenge.
import {type LineRef, lineRef} from '../../../core/core-api.ts';
import {roomRecord, tune, type Player, type RoomHud, type RoomMarker, type Sim} from '../../../sim/sim-api.ts';
import {gPlayerOf, gRoom, isGntHero, newGntPlayer, type GntEnemy, type GntRoom} from '../gauntlet-state.ts';
import {GNT} from '../gauntlet-tuning.ts';
import {gntKingPhase} from '../foes/gauntlet-foes-api.ts';

const KING_COLOR = '#c8a4ff', GATE_COLOR = '#efce87';
const SEAL_GLOW: Readonly<Record<string, string>> = {gGhost: '#a2e6db', gDemon: '#eeaa71', gLobber: '#cea3ef'};

function objective(room: GntRoom, phase: number): LineRef {
  const O = (part: string, values?: LineRef['values']) => lineRef(`room.gauntlet.objective.${part}`, values);
  if (room.stage === 'clear') return O('clear');
  if (room.stage === 'king') return O('king', {phase});
  if (room.destroyed >= 4) return room.gate ? O('crown') : O('gate', {keys: room.keys});
  return room.gate ? O('seals_open', {seals: room.destroyed}) : O('seals', {seals: room.destroyed, keys: room.keys});
}

// Keys matter only until the gold gate opens.
const keys = (room: GntRoom): [LineRef, LineRef][] => (room.gate ? []
  : [[lineRef('room.gauntlet.field.keys'), lineRef('rooms.hud.of', {n: room.keys, max: 2})]]);

// The context prompt follows the keep's next step: the route, the gate once both keys are in hand (or the seals are
// all broken), the last seals once the gate is open, then the King.
function prompt(s: Sim, room: GntRoom): LineRef {
  const P = (part: string) => lineRef(`room.gauntlet.prompt.${part}`);
  if (s.w.enemies.some(e => e.type === 'gDeath' && !e.dead)) return P('death');
  if (room.stage === 'king') return P('king');
  if (room.gate) return P('open');
  return room.destroyed >= 4 || room.keys >= 2 ? P('gate') : P('seals');
}

function markers(s: Sim, room: GntRoom): RoomMarker[] {
  const out: RoomMarker[] = [];
  for (const e of s.w.enemies) {
    if (e.dead) continue;
    const kind = (e.room as GntEnemy | null)?.kind ?? '';
    if (e.type === 'gGenerator') {
      out.push({x: e.x, y: e.y, label: lineRef('room.gauntlet.marker.seal'), color: SEAL_GLOW[kind] ?? '#b2d784'});
    } else if (e.type === 'gWarden') {
      out.push({x: e.x, y: e.y, label: lineRef('rooms.hud.symbols', {symbols: '!'}), color: KING_COLOR});
    }
  }
  if (!room.gate && room.keys >= 2) {
    out.push({x: 480, y: 300, label: lineRef('room.gauntlet.marker.gate'), color: GATE_COLOR});
  }
  return out;
}

// Before the keep's first step (the HUD can draw first) there is no room state yet: an empty HUD.
const NO_HUD: RoomHud = {objective: null, action: null, bossHint: null, boss: null, markers: [], fields: [],
  prompt: null};

export function gntHud(s: Sim, p: Player): RoomHud {
  const room = gRoom(s) as GntRoom | null;
  if (!room) return NO_HUD;
  const gp = gPlayerOf(p) ?? newGntPlayer('warrior', 120, 0), hero = isGntHero(gp.hero) ? gp.hero : 'warrior';
  const king = s.w.enemies.find(e => e.type === 'gWarden' && !e.dead);
  const phase = king ? gntKingPhase(king) : 1, fighting = s.w.phase === 'combat' && room.stage !== 'clear';
  const resting = king ? king.spawn > 0 || ((king.room as GntEnemy | null)?.pause ?? 0) > 0 : false;
  return {
    objective: objective(room, phase),
    action: fighting ? lineRef('room.gauntlet.action', {n: gp.potions}) : null,
    bossHint: king ? lineRef(resting ? 'room.gauntlet.hint_break' : 'room.gauntlet.hint_king') : null,
    boss: king ? {name: lineRef('room.gauntlet.boss_name'), hp: king.hp, max: king.maxHp, phase, phases: 3,
      color: KING_COLOR} : null,
    markers: markers(s, room),
    fields: [[lineRef('room.gauntlet.field.hero'), lineRef(`room.gauntlet.hero.${hero}.name`)],
      [lineRef('room.gauntlet.field.vitality'),
        lineRef('rooms.hud.of', {n: Math.ceil(gp.hp), max: Math.round(gp.hpMax)})],
      [lineRef('room.gauntlet.field.potions'), lineRef('rooms.hud.of', {n: gp.potions,
        max: tune(s, GNT.keys.potionCap)})], ...keys(room)],
    prompt: fighting ? prompt(s, room) : null,
  };
}

// The Relic Vault: beat the King within 150 s with all four chests, no hits, HP lost, wipes or continues, no
// potion used and no food destroyed.
export function gntSecretMet(s: Sim): boolean {
  const rec = roomRecord(s), x = rec.extra;
  return rec.deaths === 0 && rec.wipes === 0 && rec.continues === 0 && rec.damageHits <= 0 && rec.time <= 150 &&
    x.gChests === 4 && x.gBossDead === 1 && x.gFoodLost === 0 && x.gPotionsUsed === 0;
}

export function gntSecretProgress(s: Sim): LineRef {
  const room = gRoom(s) as GntRoom | null, chests = room?.chests ?? roomRecord(s).extra.gChests ?? 0;
  return lineRef('room.gauntlet.secret_progress', {chests});
}
