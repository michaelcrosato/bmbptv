// Haunted Hotel's rules: every enemy is a spirit that weakens instead of dying. TETHER grabs a weak one; it floats
// along the holder's aim, hits whatever it is swung through, and is captured when held over a ready trap. Nine
// captures wake the Night Porter, who calls wisps from phase 2 and can only be captured once weak in phase 3.
import {lineRef, type LineRef, sin} from '../../../core/core-api.ts';
import {tune, type Enemy, type Player, type RoomMarker, type Sim} from '../../../sim/sim-api.ts';
import {
  kitEnemy, kitPlayer, kitState, liveEnemies, releaseTether, spawnAt, stepCaptures, tetherAction, tetherTarget,
  type AnyKitDef, type CapturePlayer, type KitState, type Trap,
} from '../../kit/kit-api.ts';
import {HAUNTED_FURNITURE, HAUNTED_TEXT, HAUNTED_TRAPS} from '../haunted.data.ts';
import {HAUNTED_KEYS} from './haunted-tuning.ts';

export interface HauntedState extends KitState { traps: Trap[] }

export function newHauntedState(_s: Sim, base: KitState): HauntedState {
  return {...base, traps: HAUNTED_TRAPS.map(t => ({x: t.x, y: t.y, t: 0, used: 0}))};
}

export function newHauntedPlayer(_s: Sim, _p: Player, base: {cd: number}): CapturePlayer {
  return {...base, tether: -1, swing: []};
}

export function hauntedState(s: Sim): HauntedState | null {
  const st = kitState<HauntedState>(s);
  return st && Array.isArray(st.traps) ? st : null;
}

export const hauntedWalls = () => HAUNTED_FURNITURE;

export function hauntedStep(s: Sim, st: HauntedState, def: AnyKitDef): void {
  stepCaptures(s, def, st, st.traps);
}

// TETHER, or RELEASE while holding a spirit.
export function hauntedAction(s: Sim, def: AnyKitDef, p: Player, ready: boolean): number | null {
  return tetherAction(s, def, p, ready, tune(s, HAUNTED_KEYS.tetherCooldown));
}

const holding = (s: Sim, def: AnyKitDef, p: Player) => kitPlayer<CapturePlayer>(s, def, p).tether >= 0;

export function hauntedSpeed(s: Sim, def: AnyKitDef, p: Player): number {
  return holding(s, def, p) ? tune(s, HAUNTED_KEYS.tetherSlow) : 1;
}

export function hauntedLabel(s: Sim, def: AnyKitDef, p: Player): string | null {
  return holding(s, def, p) ? HAUNTED_TEXT.release : null;
}

export function hauntedPrompt(s: Sim, def: AnyKitDef, p: Player): string {
  if (holding(s, def, p)) return HAUNTED_TEXT.promptHeld;
  return tetherTarget(s, p) ? HAUNTED_TEXT.promptWeak : HAUNTED_TEXT.prompt;
}

// Letting go on death, respawn or clear.
export function hauntedReset(s: Sim, def: AnyKitDef, p: Player): void {
  if (holding(s, def, p)) releaseTether(s, def, p);
  kitPlayer<CapturePlayer>(s, def, p).swing = [];
}

// From phase 2 the Porter calls a lobby wisp down from a portrait with every attack.
export function hauntedAttack(s: Sim, e: Enemy): boolean {
  if (e.type !== 'xPorter' || kitEnemy(e).phase < 2) return false;
  if (liveEnemies(s) >= tune(s, HAUNTED_KEYS.porterSummons)) return false;
  spawnAt(s, 'xWisp', sin(kitEnemy(e).age) > 0 ? 780 : 180, 120);
  return false;
}

export function hauntedHint(e: Enemy): LineRef {
  return lineRef(kitEnemy(e).weak > 0 ? 'room.haunted.hint_weak' : 'room.haunted.hint');
}

export function hauntedObjective(s: Sim, st: HauntedState): string {
  return `SPIRITS ${Math.min(tune(s, HAUNTED_KEYS.captures), st.stats.captures ?? 0)}/${tune(s,
    HAUNTED_KEYS.captures)} / WEAKEN → TETHER → TRAP`;
}

// Weak spirits nobody holds, so a player can find them off screen.
export function hauntedMarkers(s: Sim): RoomMarker[] {
  return s.w.enemies.filter(e => !e.dead && kitEnemy(e).weak > 0 && kitEnemy(e).held < 0)
    .map(e => ({x: e.x, y: e.y, label: HAUNTED_TEXT.tether, color: '#d6ffe8'}));
}

export function hauntedFields(st: HauntedState): [string, string][] {
  const ready = st.traps.map(t => (t.t > 0 ? '·' : '●')).join(' ');
  return [['TRAPS', ready], ['BEST SWING', `${st.stats.swingBest ?? 0}`]];
}
