import { rEMP, rState } from './robotron-1.js';
// ROBOTRON / LAST HUMAN: what the shared game asks of this room (hooks: src/rooms/AGENTS.md).
export const robotronRoom = {
  id: 'robotron',
  action: () => rEMP(),
  actionButton: () => ({ label: 'EMP', aria: 'Use rescue EMP' }),
  actionCount: () => rState()?.emp,
  objective() {
    const r = rState();
    return r
      ? 'WAVE ' +
          r.wave +
          '/5 / SAVED ' +
          r.rescued +
          (r.stage === 'rescue' ? ' / RESCUE ' + Math.ceil(r.breakT || 0) + 's' : '')
      : '';
  },
  markers(targets) {
    for (const q of rState()?.humans || [])
      if (q.status === 'alive') targets.push({ x: q.x, y: q.y, label: 'HUMAN', priority: 2 });
  },
};
