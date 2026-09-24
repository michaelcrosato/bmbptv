// High Noon's state: six cars (three main cars, three swaying mail cars), the loot riding the mail cars, each
// player's vault in flight, and each enemy's car. Which loot was taken is saved in the room record for a return visit.
import {sin, type Vec} from '../../../core/core-api.ts';
import {roomRecord, tune, type Sim} from '../../../sim/sim-api.ts';
import {
  kitId, kitState, type Box, type CarryItem, type KitEnemy, type KitPlayer, type KitState,
} from '../../kit/kit-api.ts';
import {TRAIN_LAYOUT} from '../train.data.ts';
import {TRAIN_KEYS} from './train-tuning.ts';

export interface Car { id: number; x: number; y: number; w: number; h: number; dx: number }
export interface Loot extends CarryItem { id: number; car: number; kind: 'bag' | 'bond'; offset: number }
export interface Leap { x: number; y: number; tx: number; ty: number; car: number; ox: number; oy: number; t: number }

export interface TrainState extends KitState { cars: Car[]; loot: Loot[] }
export interface TrainPlayer extends KitPlayer { leap: Leap | null; landCar: number }
export interface TrainEnemy extends KitEnemy { car: number; open: number } // riding car; boiler open seconds

export function trainState(s: Sim): TrainState | null {
  const st = kitState<TrainState>(s);
  return st && Array.isArray(st.cars) && Array.isArray(st.loot) ? st : null;
}

export const isMail = (car: Car) => car.id >= 3;

// Where a car stands now: mail cars sway along their track.
export function carX(s: Sim, id: number, time: number): number {
  const base = TRAIN_LAYOUT.baseX + (id % 3) * TRAIN_LAYOUT.gapX;
  return id >= 3 ? base + tune(s, TRAIN_KEYS.sway) * sin(time * tune(s, TRAIN_KEYS.swayRate) + id * 0.8) : base;
}

export function newTrainState(s: Sim, base: KitState, returning: boolean): TrainState {
  const L = TRAIN_LAYOUT, st: TrainState = {...base, cars: [], loot: []};
  for (let id = 0; id < 6; id++) {
    const size = id >= 3 ? L.mail : L.main;
    st.cars.push({id, x: carX(s, id, 0), y: id >= 3 ? L.mailY : L.mainY, w: size.w, h: size.h, dx: 0});
  }
  const taken = returning ? roomRecord(s, 'train').extra.loot ?? 0 : 0;
  for (let car = 3; car < 6; car++) {
    for (const {kind, offset} of L.loot) {
      const i = st.loot.length, c = st.cars[car] as Car;
      const was = (taken & (1 << i)) > 0;
      st.loot.push({id: kitId(st), car, kind, offset, x: c.x + offset, y: c.y + L.lootY, taken: was});
    }
  }
  return st;
}

// The loot taken, as bits, for a return visit.
export function saveLoot(s: Sim, st: TrainState): void {
  roomRecord(s, 'train').extra.loot = st.loot.reduce((m, l, i) => (l.taken ? m | (1 << i) : m), 0);
}

export function carAt(st: TrainState, x: number, y: number, pad = 0): Car | null {
  return st.cars.find(c => Math.abs(x - c.x) <= c.w / 2 - pad && Math.abs(y - c.y) <= c.h / 2 - pad) ?? null;
}

export function onWalkway(p: Vec): boolean {
  const w = TRAIN_LAYOUT.walkway;
  return p.y > w.t && p.y < w.b && p.x > w.l && p.x < w.r;
}

// Crates on every car roof (none on the Engine's car once it is up, none after the clear).
export function crates(st: TrainState, car: Car | null = null): Box[] {
  if (st.stage === 'clear') return [];
  const out: Box[] = [];
  for (const c of car ? [car] : st.cars) {
    if (st.stage === 'boss' && c.id === TRAIN_LAYOUT.engineCar) continue;
    for (const k of TRAIN_LAYOUT.crates) out.push({x: c.x + k.dx, y: c.y + k.dy, w: k.w, h: k.h});
  }
  return out;
}
