import {describe, expect, it} from 'vitest';
import {makeRoomRegistry, makeSim, newRunWorld, practiceConfig} from '../../../sim/sim-api.ts';
import {DEFAULT_TUNING} from '../../../tuning/tuning-api.ts';
import type {AnyKitDef, CarryPlayer, GridBomb, GridSpec} from '../kit-types.ts';
import {deliverCargo, pickUpItems} from './kit-carry.ts';
import {chainBlast, isLit, lightBomb, tickFuses, UNLIT} from './kit-bombs.ts';
import {cellAt, cellCenter, cellsInDisk, cellWalls, packDigits, unpackDigits, walkCells} from './kit-grid.ts';

const G: GridSpec = {cols: 5, rows: 3, cell: 10, left: 0, top: 0};
const bomb = (id: number, cell: number, fuse = 1, owner = -1, barrel = false): GridBomb =>
  ({id, cell, x: 0, y: 0, r: 5, fuse, owner, barrel, dead: false});

describe('kit grid cells', () => {
  it('maps points to cells and back', () => {
    expect(cellAt(G, 15, 5)).toBe(1);
    expect(cellAt(G, -1, 5)).toBe(-1);
    expect(cellAt(G, 55, 5)).toBe(-1);
    expect(cellCenter(G, 7)).toEqual({x: 25, y: 15});
  });

  it('makes walls of solid cells near an area and finds cells under a disk', () => {
    const cells = [0, 1, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0];
    expect(cellWalls(G, cells, 8, v => v > 0, 0, 0, 12, 12)).toEqual([{x: 15, y: 5, w: 8, h: 8}]);
    expect(cellsInDisk(G, 25, 15, 1).sort((a, b) => a - b)).toEqual([7]);
    expect(cellsInDisk(G, 25, 15, 6).length).toBe(5);
  });

  it('walks a blast arm until the edge or a stop', () => {
    expect(walkCells(G, 0, 1, 0, 9, () => true)).toEqual([1, 2, 3, 4]);
    expect(walkCells(G, 0, 1, 0, 9, i => (i === 2 ? null : true))).toEqual([1]);
    expect(walkCells(G, 0, 1, 0, 9, i => i !== 2)).toEqual([1, 2]);
  });

  it('packs cell values into exact numbers and back', () => {
    const values = Array.from({length: 153}, (_, i) => (i * 7) % 4);
    const packed = packDigits(values, 4, 20);
    expect(packed.length).toBe(8);
    expect(unpackDigits(packed, 4, 20, 153)).toEqual(values);
  });
});

describe('kit fuse bombs', () => {
  it('burns lit fuses only; a barrel waits until something lights it', () => {
    const lit = bomb(1, 0, 1), barrel = bomb(2, 4, 999, -1, true);
    tickFuses([lit, barrel], 0.5);
    expect(lit.fuse).toBeCloseTo(0.5);
    expect(barrel.fuse).toBe(999);
    expect(isLit(barrel)).toBe(false);
    lightBomb(barrel, 0.04, 2);
    expect(barrel.fuse).toBeLessThan(UNLIT);
    expect(barrel.owner).toBe(2);
  });

  it('chains through bombs in reach, breaks the first brick and stops before pillars', () => {
    // row 0: B . b . B   row 1: . # . . .
    const cells = [0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0];
    const first = bomb(1, 0, 0, 3), far = bomb(2, 4, 5), other = bomb(3, 10, 5, -1);
    const chain = chainBlast(G, cells, [first, far, other], first, 5, 1, 2);
    expect(chain.broken).toEqual([{cell: 2, was: 2}]);
    expect(cells[2]).toBe(0);
    expect(far.dead).toBe(false);          // the brick stopped the arm before it
    expect(other.dead).toBe(true);         // straight down the open column
    expect(chain.count).toBe(2);
    expect(chain.owner).toBe(3);
    expect(chain.cells).not.toContain(6);  // the pillar
  });
});

describe('kit carry and deliver', () => {
  it('gives loose items to the first living player in reach, and delivers cargo in the zone', () => {
    const w = newRunWorld(practiceConfig('nowhere', 'P1'), 1), s = makeSim(w, DEFAULT_TUNING, makeRoomRegistry([]));
    const p = w.players[0] as (typeof w.players)[number];
    p.x = 100; p.y = 100;
    p.room = {cd: 0, cargo: 0} satisfies CarryPlayer;
    const items = [{x: 110, y: 100, taken: false}, {x: 300, y: 300, taken: false}];
    const got = pickUpItems(s, items, 25);
    expect(got.map(g => g.item)).toEqual([items[0]]);
    expect(items[0]?.taken).toBe(true);
    (p.room as CarryPlayer).cargo = 2;
    const def = {newPlayer: () => ({cd: 0, cargo: 0})} as unknown as AnyKitDef;
    expect(deliverCargo(s, def, 480, 280, 64)).toEqual([]);
    p.x = 470; p.y = 290;
    expect(deliverCargo(s, def, 480, 280, 64).map(d => d.n)).toEqual([2]);
    expect((p.room as CarryPlayer).cargo).toBe(0);
  });
});
