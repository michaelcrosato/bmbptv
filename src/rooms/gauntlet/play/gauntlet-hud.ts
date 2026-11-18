// What the HUD shows in the keep (objective, POTION button, vitality, keys, the King's bar and markers) and the
// Relic Vault challenge.
import {type LineRef, lineRef} from '../../../core/core-api.ts';
import {roomRecord, tune, type Player, type RoomHud, type RoomMarker, type Sim} from '../../../sim/sim-api.ts';
import {gntHero, gPlayerOf, gRoom, newGntPlayer, type GntEnemy, type GntRoom} from '../gauntlet-state.ts';
import {GNT} from '../gauntlet-tuning.ts';
import {gntKingPhase} from '../foes/gauntlet-foes-api.ts';

const KING_COLOR = '#c8a4ff', GATE_COLOR = '#efce87';
// The context prompt follows the keep's next step: the route, the gate once both keys are in hand (or the seals are
// all broken), the last seals once the gate is open, then the King.
const PROMPT = {seals: 'T / Y: POTION · 4 GENERATORS → 2 KEYS → KING', gate: 'T / Y: POTION · 2 KEYS → GOLD GATE',
  open: 'T / Y: POTION · BREAK THE LAST SEALS → KING', king: 'T / Y: POTION · SHOOT THE KING · DODGE THE MARKS',
  death: 'T / Y: POTION · DEATH IGNORES NORMAL SHOTS'};
const SEAL_GLOW: Readonly<Record<string, string>> = {gGhost: '#a2e6db', gDemon: '#eeaa71', gLobber: '#cea3ef'};

function objective(room: GntRoom, phase: number): string {
  if (room.stage === 'clear') return 'THE KEEP IS CLEAR';
  if (room.stage === 'king') return `THE HOLLOW KING / PHASE ${phase}/3`;
  if (room.destroyed >= 4) return room.gate ? 'THE CROWN AWAKES' : `KEYS ${room.keys}/2 → GOLD GATE`;
  return `SEALS ${room.destroyed}/4 / ${room.gate ? 'GATE OPEN' : `KEYS ${room.keys}/2`}`;
}

// Keys matter only until the gold gate opens.
const keys = (room: GntRoom): [string, string][] => (room.gate ? [] : [['KEYS', `${room.keys}/2`]]);

function prompt(s: Sim, room: GntRoom): string {
  if (s.w.enemies.some(e => e.type === 'gDeath' && !e.dead)) return PROMPT.death;
  if (room.stage === 'king') return PROMPT.king;
  if (room.gate) return PROMPT.open;
  return room.destroyed >= 4 || room.keys >= 2 ? PROMPT.gate : PROMPT.seals;
}

function markers(s: Sim, room: GntRoom): RoomMarker[] {
  const out: RoomMarker[] = [];
  for (const e of s.w.enemies) {
    if (e.dead) continue;
    const kind = (e.room as GntEnemy | null)?.kind ?? '';
    if (e.type === 'gGenerator') out.push({x: e.x, y: e.y, label: 'SEAL', color: SEAL_GLOW[kind] ?? '#b2d784'});
    else if (e.type === 'gWarden') out.push({x: e.x, y: e.y, label: '!', color: KING_COLOR});
  }
  if (!room.gate && room.keys >= 2) out.push({x: 480, y: 300, label: 'GATE', color: GATE_COLOR});
  return out;
}

// Before the keep's first step (the HUD can draw first) there is no room state yet: an empty HUD.
const NO_HUD: RoomHud = {objective: '', action: '', bossHint: '', boss: null, markers: [], fields: [], prompt: ''};

export function gntHud(s: Sim, p: Player): RoomHud {
  const room = gRoom(s) as GntRoom | null;
  if (!room) return NO_HUD;
  const gp = gPlayerOf(p) ?? newGntPlayer('warrior', 120, 0), hero = gntHero(gp.hero);
  const king = s.w.enemies.find(e => e.type === 'gWarden' && !e.dead);
  const phase = king ? gntKingPhase(king) : 1, fighting = s.w.phase === 'combat' && room.stage !== 'clear';
  const resting = king ? king.spawn > 0 || ((king.room as GntEnemy | null)?.pause ?? 0) > 0 : false;
  return {
    objective: objective(room, phase),
    action: fighting ? `POTION ${gp.potions}` : '',
    bossHint: king ? (resting ? 'PHASE CHANGE / WAIT TO ATTACK' : 'SHOOT THE KING / DODGE THE SPELLS') : '',
    boss: king ? {name: 'THE HOLLOW KING', hp: king.hp, max: king.maxHp, phase, phases: 3, color: KING_COLOR} : null,
    markers: markers(s, room),
    fields: [['HERO', hero.name], ['VITALITY', `${Math.ceil(gp.hp)}/${Math.round(gp.hpMax)}`],
      ['POTIONS', `${gp.potions}/${tune(s, GNT.keys.potionCap)}`], ...keys(room)],
    prompt: fighting ? prompt(s, room) : '',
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
