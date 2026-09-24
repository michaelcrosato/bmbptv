// Star Drift's state: drifting wrecks (big ones split in two when broken), loose salvage, the Collector's orbiting
// shields, and each player's drift velocity and cargo. Wrecks and shields are props: they block shots and sight.
import {clamp, cos, pushCapped, sin, TAU} from '../../../core/core-api.ts';
import {explodeFx, tune, type Sim} from '../../../sim/sim-api.ts';
import {kitId, kitState, type CarryItem, type CarryPlayer, type KitState, type Prop} from '../../kit/kit-api.ts';
import {DRIFT_COLORS, DRIFT_LAYOUT} from '../drift.data.ts';
import {DRIFT_KEYS} from './drift-tuning.ts';

export interface Rock extends Prop {
  kind: 'rock'; id: number; vx: number; vy: number; hp: number; level: number; owner: number; hitT: number;
  dead: boolean;
}
// wait: seconds before it can be grabbed (cargo spilled by a hit drifts away first).
export interface Salvage extends CarryItem { id: number; vx: number; vy: number; wait: number }
export interface Shield extends Prop { kind: 'shield'; id: number; hp: number; angle: number; dead: boolean }

export interface DriftState extends KitState {
  rocks: Rock[];
  salvage: Salvage[];
  shields: Shield[];
  refillT: number;          // seconds until a new wreck drifts in (when few are left)
  goal: number;             // salvage deliveries that wake the Collector
}
export interface DriftPlayer extends CarryPlayer { vx: number; vy: number }

const L = DRIFT_LAYOUT;

export function driftState(s: Sim): DriftState | null {
  const st = kitState<DriftState>(s);
  return st && Array.isArray(st.rocks) && Array.isArray(st.salvage) ? st : null;
}

// Eight big wrecks around the receiver, each drifting along the ring. A return visit finds the field swept.
export function newDriftState(s: Sim, base: KitState, returning: boolean): DriftState {
  const st: DriftState = {...base, rocks: [], salvage: [], shields: [], refillT: 0, goal: tune(s, DRIFT_KEYS.goal)};
  if (returning) return st;
  const R = L.ring;
  for (let i = 0; i < R.count; i++) {
    const a = i * TAU / R.count;
    addRock(st, R.x + cos(a) * R.rx, R.y + sin(a) * R.ry, sin(a) * R.spin, -cos(a) * R.spin, 2, -1);
  }
  return st;
}

export function addRock(st: DriftState, x: number, y: number, vx: number, vy: number, level: number,
  owner: number): void {
  const size = level > 1 ? L.big : L.small;
  pushCapped(st.rocks, {kind: 'rock', id: kitId(st), x, y, r: size.r, vx, vy, hp: size.hp, level, owner, hitT: 0,
    dead: false}, L.caps.rocks);
}

export function addSalvage(st: DriftState, x: number, y: number, vx: number, vy: number, wait = 0): void {
  pushCapped(st.salvage, {id: kitId(st), x, y, vx, vy, wait, taken: false}, L.caps.salvage);
}

// A wreck breaks: salvage spills out, and a big wreck splits into two small ones that keep its owner.
export function breakRock(s: Sim, st: DriftState, rock: Rock): void {
  if (rock.dead) return;
  rock.dead = true;
  explodeFx(s, rock.x, rock.y, rock.r, DRIFT_COLORS.rock, true);
  addSalvage(st, rock.x, rock.y, rock.vx * 0.5, rock.vy * 0.5);
  if (rock.level > 1) {
    const S = L.small;
    for (const side of [-1, 1]) {
      addRock(st, clamp(rock.x + side * S.offset, S.minX, S.maxX), rock.y, rock.vx + side * S.kickX,
        rock.vy - side * S.kickY, 1, rock.owner);
    }
  }
}

export const liveRocks = (st: DriftState) => st.rocks.filter(r => !r.dead);
export const liveShields = (st: DriftState) => st.shields.filter(q => !q.dead);
