// Scaffolds every kit room shares: its standard tuning, the guide screen, practice loadouts, Dev Mode actions and
// the room flags.
// lines-ok-file: the strings left here are Dev Mode tuning labels and test-action names (developer text).
import {lineRef} from '../../../core/core-api.ts';
import {
  notice, type PracticeLoadout, type RoomArms, type RoomDevAction, type RoomFlags, type RoomGuide, type Sim,
  type WeaponId,
} from '../../../sim/sim-api.ts';
import {defineTuning, type TuningDecl} from '../../../tuning/tuning-api.ts';
import type {AnyKitDef, KitKeys, KitTuningDefaults} from '../kit-types.ts';
import {kitAwaken, kitFinish, kitNextPhase} from '../engine/kit-boss.ts';
import {kitState} from '../engine/kit-state.ts';

export const KIT_FLAGS: RoomFlags = {perksOff: true, ownsCombat: true, fullScreen: false, solo: true};
// Kit rooms fire every shared gun (a contestant's own guns too) but have no room for vehicles.
export const KIT_ARMS: RoomArms = {guns: ['shotgun', 'smg', 'rifle', 'minigun', 'flame', 'spread', 'rocket', 'laser',
  'rapid'], vehicles: []};

const GUNS = {spread: 'SPREAD SHOT', rapid: 'RAPID FIRE', rocket: 'ROCKETS', laser: 'LASER', minigun: 'MINIGUN',
  flame: 'FLAME THROWER', blaster: 'BLASTER'} as const;

// The standard keys under `<id>.` (Dev Mode tab = the room id), plus the shared room.<id>.gun (first supply gun).
export function kitTuning(id: string, group: string, gun: WeaponId,
  d: KitTuningDefaults = {}): {keys: KitKeys; decls: readonly TuningDecl[]} {
  const g = {tab: id, group};
  const own = defineTuning(id, {
    ready: {type: 'num', def: 2.5, min: 0, max: 10, step: 0.1, unit: 's', label: 'Get-ready countdown', ...g},
    waveEvery: {type: 'num', def: d.waveEvery ?? 7.5, min: 1, max: 60, step: 0.5, unit: 's',
      label: 'Time between waves', ...g},
    bossWaveEvery: {type: 'num', def: d.bossWaveEvery ?? 9, min: 1, max: 60, step: 0.5, unit: 's',
      label: 'Time between waves with the boss up', ...g},
    waveSize: {type: 'num', def: d.waveSize ?? 4, min: 1, max: 12, step: 1, unit: 'enemies', label: 'Wave size', ...g},
    bossWaveSize: {type: 'num', def: d.bossWaveSize ?? 2, min: 0, max: 12, step: 1, unit: 'enemies',
      label: 'Wave size with the boss up', ...g},
    cap: {type: 'num', def: d.cap ?? 26, min: 1, max: 80, step: 1, unit: 'enemies', label: 'Maximum enemies', ...g},
    supplyEvery: {type: 'num', def: 10, min: 1, max: 60, step: 0.5, unit: 's', label: 'Time between supplies', ...g},
    phasePause: {type: 'num', def: 1.2, min: 0, max: 5, step: 0.1, unit: 's', label: 'Boss pause at a phase change',
      ...g},
    bossReload: {type: 'num', def: 3.4, min: 1.8, max: 10, step: 0.1, unit: 's',
      label: 'Boss attack time (0.55 s faster each phase)', ...g},
    weakAt: {type: 'num', def: 0.2, min: 0.05, max: 0.9, step: 0.05, unit: '× health', label: 'Ghosts weaken at',
      ...g},
    weakTime: {type: 'num', def: 7, min: 1, max: 30, step: 0.5, unit: 's', label: 'Ghosts stay weak for', ...g},
  });
  const shared = defineTuning(`room.${id}`, {
    gun: {type: 'select', def: gun, options: GUNS, label: 'First weapon supply', tab: 'rooms', group},
  });
  return {keys: {...own.keys, gun: shared.keys.gun}, decls: [...own.decls, ...shared.decls]};
}

// The guide screen from the legacy menu text, in the room's lines (room.<id>.guide.*): its kind, an intro, three
// rules, what the room action does and a notes paragraph.
export function kitGuide(id: string): RoomGuide {
  const line = (part: string) => lineRef(`room.${id}.guide.${part}`);
  return {
    title: lineRef(`room.${id}.name`), subtitle: line('kind'), intro: line('intro'),
    sections: [1, 2, 3].map(n => ({heading: line(`rule_${n}`), lines: [line(`rule_${n}_text`)]})),
    controls: [[lineRef('room.kit.guide.action', {action: lineRef(`room.${id}.action`)}), line('action')],
      [lineRef('room.kit.guide.move'), lineRef('room.kit.guide.move_text')],
      [lineRef('room.kit.guide.notes'), line('notes')]],
    practiceLabel: lineRef('rooms.guide.start'),
  };
}

// Practice: the handgun (the screen adds the 5 HP); the room's gun waits on the floor.
export function kitPractice(gun: WeaponId): readonly PracticeLoadout[] {
  return [{id: 'standard', label: lineRef('room.kit.practice.standard'),
    detail: lineRef('room.kit.practice.detail', {gun: lineRef(`weapon.${gun}.name`)}), health: 5, weapon: 'blaster'}];
}

// Dev Mode: the shared actions these rooms answer differently (clearing keeps the boss, finishing clears through the
// boss, no vehicles), plus summoning the boss and forcing its next phase.
export function kitDevActions(def: AnyKitDef, extra: readonly RoomDevAction[] = []): readonly RoomDevAction[] {
  return [
    {id: 'clearEnemies', label: 'Clear enemies (the boss stays)', run: (s: Sim) => {
      for (const e of s.w.enemies) if (e.type !== def.boss) e.dead = true;
    }},
    {id: 'endArrivals', label: 'End enemy arrivals', run: (s: Sim) => {
      const st = kitState(s);
      if (st) st.spawnStopped = true;
    }},
    {id: 'finishRoom', label: 'Finish the room', run: (s: Sim) => kitFinish(s, def)},
    {id: 'board', label: 'Board a vehicle', run: (s: Sim) =>
      notice(s, lineRef('dev.text', {text: 'These theme rooms use their own movement and room actions.'}))},
    {id: `${def.id}.boss`, label: 'Summon the boss', run: (s: Sim) => {
      const st = kitState(s);
      if (st) st.ready = 0;
      kitAwaken(s, def);
    }},
    {id: `${def.id}.phase`, label: 'Boss: next phase', run: (s: Sim) => kitNextPhase(s, def)},
    ...extra,
  ];
}
