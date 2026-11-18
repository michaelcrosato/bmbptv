// Each themed room and The House in practice, with its first and last practice loadouts and none, played by the bot
// the same way every time and after JSON copies of the World (see determinism.test.ts and determinism-kit.ts).
import {describe, it} from 'vitest';
import {ROOM_SIMS} from '../src/rooms/room-sims.ts';
import {practiceConfig} from '../src/sim/sim-api.ts';
import {check, showCommands} from './determinism-kit.ts';

// Simulated time: a busy machine may take longer, so the guard against hangs is generous (plan 0.4).
const SLOW = {timeout: 60_000};

describe('determinism in the themed rooms', SLOW, () => {
  for (const room of ROOM_SIMS) {
    it(`plays ${room.id} in practice the same way every time, and after JSON copies`, () => {
      const ids = room.practice.map(l => l.id), picks = [...new Set([ids[0] ?? '', ids[ids.length - 1] ?? '', ''])];
      for (const pick of picks) {
        check({name: `${room.id} ${pick}`, config: practiceConfig(room.id, 'P1', 9, 'blaster', pick), seed: 13,
          steps: 3000, commands: showCommands});
      }
    }, 60_000);
  }
  it('keeps -0 out of the World when a Ringfall Elite dodges straight along an axis', () => {
    // Seed 3 with this loadout once left an Elite's dodge direction at -0 (step 1450).
    check({name: 'ringfall dodge', config: practiceConfig('ringfall', 'P1', 9, 'blaster', 'sniper+magnum'), seed: 3,
      steps: 1500, commands: showCommands});
  }, 60_000);
});
