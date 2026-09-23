import { T_TARGETS } from './data.js';
import { tMagnet, tState } from './tilt-1.js';
import { world } from '../../game/018-state.js';
// TILT / THE MILLION-DOLLAR MACHINE: what the shared game asks of this room (hooks: src/rooms/AGENTS.md).
export const tiltRoom = {
  id: 'tilt',
  action: () => tMagnet(),
  actionButton() {
    const t = tState();
    const label = t?.balls.some((b) => b.held === (world.p.pid ?? 0))
      ? 'LAUNCH'
      : t?.lockT > 0
        ? 'COOL ' + Math.ceil(t.lockT) + 's'
        : 'MAGNET';
    const aria =
      label === 'LAUNCH'
        ? 'Launch the held steel ball'
        : label === 'MAGNET'
          ? 'Catch a nearby steel ball'
          : 'Magnet cooling. ' + Math.ceil(tState()?.lockT || 0) + ' seconds.';
    return { label, aria };
  },
  // During an assault the target count wins over the shared gift/exit lines.
  urgentObjective() {
    const t = tState(),
      a = t?.assault;
    if (t?.stage !== 'banks' || !a) return undefined;
    const targets = 'TARGETS ' + t.targets.filter(Boolean).length + '/9';
    return a.done
      ? targets
      : 'ASSAULT ' +
          a.wave +
          '/3 / ' +
          (a.left + world.enemies.filter((e) => !e.dead && e.type !== 'tEngine').length) +
          ' LEFT / ' +
          targets;
  },
  objective() {
    const t = tState();
    return !t
      ? ''
      : t.stage === 'banks'
        ? 'TARGETS ' + t.targets.filter(Boolean).length + '/9'
        : t.stage === 'multiball'
          ? 'MULTIBALL ' + Math.ceil(t.multiT) + 's'
          : t.stage === 'boss'
            ? 'TILT ENGINE'
            : '';
  },
  markers(targets) {
    for (const b of tState()?.balls || []) if (b.held < 0) targets.push({ x: b.x, y: b.y, label: 'BALL', priority: 1 });
    if (tState()?.stage === 'banks')
      for (let i = 0; i < T_TARGETS.length; i++)
        if (!tState().targets[i]) targets.push({ x: T_TARGETS[i].x, y: T_TARGETS[i].y, label: 'TARGET', priority: 2 });
  },
};
