// The Vault's floor: 230 separate prize spots. The mix of cash, gold, merchandise and five mystery gifts is fixed;
// the order is shuffled from the run seed on its own stream, the gifts always sit on their five spots, and each
// merchandise spot draws a prize by its odds (the car is rare, but possible).
import {VAULT_LAYOUT} from '../../content/content-api.ts';
import {pickPrize} from '../pickups/pickups.ts';
import type {Sim} from '../sim-types.ts';
import {randInt} from '../world/sim-context.ts';

export interface PrizeSpot { type: string; x: number; y: number }

function baseTypes(): string[] {
  const L = VAULT_LAYOUT, out: string[] = [];
  for (let g = 0; g < L.groups; g++) {
    for (let row = 0; row < L.rows; row++) {
      for (let col = 0; col < L.cols; col++) {
        const k = col + row;
        out.push(k % L.merchEvery === 0 ? 'merch' : k % L.goldEvery === 0 ? 'gold' : 'cash');
      }
    }
    out.push('gift');
  }
  return out;
}

function swap(list: string[], i: number, j: number): void {
  const a = list[i] as string;
  list[i] = list[j] as string;
  list[j] = a;
}

export function vaultLayout(s: Sim): PrizeSpot[] {
  const L = VAULT_LAYOUT, spots: readonly number[] = L.giftSpots, types = baseTypes();
  for (let i = types.length - 1; i > 0; i--) swap(types, i, randInt(s, 'vault', 0, i));
  for (let i = 0; i < types.length; i++) {
    if (types[i] !== 'gift' || spots.includes(i)) continue;
    const dest = spots.find(k => types[k] !== 'gift');
    if (dest !== undefined) swap(types, i, dest);
  }
  return types.map((type, i) => {
    const row = Math.floor(i / L.gridCols), col = i % L.gridCols;
    return {type: type === 'merch' ? pickPrize(s, 'vault') : type, x: L.x0 + (col + (row % 2) * 0.5) * L.xSpan,
      y: L.y0 + row * L.ySpan};
  });
}
