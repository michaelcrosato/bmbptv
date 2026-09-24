// Dev Mode buttons for the Robotron room. Anything that skips or bends the rules marks the run as not clean, so a
// Dev shortcut can never earn the secret.
import {clamp} from '../../../core/core-api.ts';
import {livingPlayers, rebuildGrid, tune, type Player, type RoomDevAction, type Sim} from '../../../sim/sim-api.ts';
import {robAddHuman, robSpawn} from './robotron-arena.ts';
import {robEMP} from '../robots/robotron-combat.ts';
import {robConvert, robRescue} from './robotron-humans.ts';
import {ROB_HUMAN_BOX} from '../robotron.data.ts';
import {newRobotronState, robState, type RobotronState} from './robotron-state.ts';
import {ROB_KEYS} from '../robotron-tuning.ts';
import {robCloseWave, robFinish, robStartWave, ROB_WAVE_COUNT} from './robotron-waves.ts';

type DevRun = (s: Sim, r: RobotronState, p: Player) => void;

// Run an action on the room with its first living player (or the first player), then rebuild the enemy grid.
function inRoom(run: DevRun, dirty = true): (s: Sim) => void {
  return s => {
    const r = robState(s), p = livingPlayers(s)[0] ?? s.w.players[0];
    if (!r || !p) return;
    if (dirty) r.clean = false;
    run(s, r, p);
    rebuildGrid(s);
  };
}

// A fresh room at wave n (the Dev Mode wave buttons).
function restartAt(n: number): DevRun {
  return (s, r) => {
    const fresh = newRobotronState(Math.min(tune(s, ROB_KEYS.empCap), tune(s, ROB_KEYS.startEMP)));
    fresh.clean = n === 1;
    Object.assign(r, fresh);
    robStartWave(s, r, n);
  };
}

const nextWave: DevRun = (s, r) => {
  robCloseWave(r);
  if (r.wave >= ROB_WAVE_COUNT) robFinish(s, r); else robStartWave(s, r, r.wave + 1);
};

const convertOne: DevRun = (s, r) => {
  const h = r.humans.find(x => x.status === 'alive');
  if (!h) return;
  const brain = s.w.enemies.find(e => e.type === 'rBrain' && !e.dead) ?? robSpawn(s, r, 'rBrain', null, 1.2);
  if (brain) robConvert(s, r, h, brain);
};

export const ROB_DEV_ACTIONS: readonly RoomDevAction[] = [
  {id: 'rob-wave1', label: 'START ROOM', run: inRoom(restartAt(1), false)},
  {id: 'rob-wave3', label: 'BRAIN WAVE', run: inRoom(restartAt(3))},
  {id: 'rob-wave4', label: 'TANK WAVE', run: inRoom(restartAt(4))},
  {id: 'rob-wave5', label: 'FINAL WAVE', run: inRoom(restartAt(5))},
  {id: 'rob-emp', label: 'FILL EMP', run: inRoom((s, r) => { r.emp = tune(s, ROB_KEYS.empCap); r.empCD = 0; }, false)},
  {id: 'rob-pulse', label: 'USE EMP', run: inRoom((s, _r, p) => { robEMP(s, p); }, false)},
  {id: 'rob-human', label: 'ADD HUMAN', run: inRoom((s, r, p) => {
    robAddHuman(s, r, {x: clamp(p.x + 55, ROB_HUMAN_BOX.l, ROB_HUMAN_BOX.r), y: p.y});
  })},
  {id: 'rob-save', label: 'RESCUE ALL', run: inRoom((s, r, p) => {
    for (const h of r.humans) if (h.status === 'alive') robRescue(s, r, h, p);
  })},
  {id: 'rob-convert', label: 'CONVERT HUMAN', run: inRoom(convertOne)},
  {id: 'rob-hulk', label: 'ADD HULK', run: inRoom((s, r, p) => {
    robSpawn(s, r, 'rHulk', {x: clamp(p.x + 100, 120, 840), y: p.y}, 1.2);
  })},
  {id: 'rob-clearWave', label: 'CLEAR ROBOTS', run: inRoom(s => { s.w.enemies.length = 0; s.w.shots.length = 0; })},
  {id: 'rob-next', label: 'NEXT WAVE', run: inRoom(nextWave)},
  {id: 'rob-restartWave', label: 'RESTART WAVE', run: inRoom((s, r) => robStartWave(s, r, r.wave))},
  // Shared Dev actions this room does its own way (same ids replace them here).
  {id: 'clearEnemies', label: 'CLEAR ENEMIES', run: inRoom(s => { s.w.enemies.length = 0; })},
  {id: 'endArrivals', label: 'STOP FACTORIES', run: inRoom((_s, r) => { r.spawnStopped = true; })},
  {id: 'finishRoom', label: 'COMPLETE ROOM', run: inRoom((s, r) => robFinish(s, r))},
];
