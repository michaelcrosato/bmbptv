import {describe, expect, it} from 'vitest';
import {exitLabelOffset} from '../arena/door-art.ts';
import {LabelStack} from './label-stack.ts';

describe('item label stack', () => {
  it('drops a label that would print over an earlier one by a line, and leaves labels apart alone', () => {
    const labels = new LabelStack();
    labels.begin(0);
    expect(labels.drop(130, 400, 22, 'SHIELD')).toBe(0);
    expect(labels.drop(132, 408, 22, 'WIPE')).toBe(1);     // 8 lower already: one more unit clears the line
    expect(labels.drop(128, 400, 22, 'SPREAD')).toBe(18);  // under both
    expect(labels.drop(300, 400, 22, 'SHIELD')).toBe(0);   // far to the side
  });

  it('names a pile of one item once, and still stacks the other labels in it', () => {
    const labels = new LabelStack();
    labels.begin(0);
    expect(labels.drop(130, 400, 22, 'ROCKET')).toBe(0);
    expect(labels.drop(134, 404, 22, 'ROCKET')).toBeNull();  // it would print over the first: that one names both
    expect(labels.drop(128, 402, 22, 'SHIELD')).toBe(7);     // under the first ROCKET
    expect(labels.drop(132, 406, 22, 'ROCKET')).toBeNull();  // again on the first ROCKET's line
    expect(labels.drop(130, 460, 22, 'ROCKET')).toBe(0);     // far enough below: its own label
  });

  it('stacks along the screen in the turned portrait view, and starts afresh each frame', () => {
    const labels = new LabelStack();
    labels.begin(Math.PI / 2);                              // turned: world x runs down the screen
    expect(labels.drop(400, 300, 22, 'SHIELD')).toBe(0);
    expect(labels.drop(400, 200, 22, 'WIPE')).toBe(0);      // 100 apart in world y: side by side on screen
    expect(labels.drop(404, 300, 22, 'WIPE')).toBeCloseTo(5); // 4 lower on screen: 5 more clears the line
    labels.begin(Math.PI / 2);
    expect(labels.drop(404, 300, 22, 'WIPE')).toBe(0);
  });

  it("puts an exit's name toward the arena's middle, clear of its ring, on the turned screen too", () => {
    const top = exitLabelOffset(0, -1, 0, 95), right = exitLabelOffset(1, 0, 0, 95);
    expect([top.x + 0, top.y]).toEqual([0, 36]);                // under the top door's ring, as before
    expect([right.x, right.y + 0]).toEqual([-(32 + 47.5), 0]);  // beside a side door's ring, not across it
    const turned = exitLabelOffset(0, -1, Math.PI / 2, 95);     // turned, the top door is at the screen's right
    expect(turned.x).toBeCloseTo(-(32 + 47.5));
    expect(turned.y).toBeCloseTo(0);
  });

  it("drops an item's label below an exit's name it would cover", () => {
    const labels = new LabelStack();
    labels.begin(0);
    labels.reserve(480, 92, 0, 32, 'NEXT: FURNACE');             // the name's top 32 under the ring's centre
    expect(labels.drop(470, 110, 22, 'INVULN')).toBe(92 + 32 + 9 - 132);
  });
});
