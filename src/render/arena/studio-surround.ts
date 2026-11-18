// The screen around the arena: the studio audience, row on row of silhouettes under the stage lights, out to every
// edge of a wide, square or tall screen (52in1 runs games at any window shape, with no fixed box and no bars: plan
// 4.2). Dim and quiet so the arena stays the picture; one pattern tile per zoom level, filled in a single call, then
// a few soft spotlight beams.
import {context2d, makeCanvas, type Ctx} from '../sprites/pixel-kit.ts';

// Seat colours: dark shirts, a few in the show's pink and gold, and skin tones for the heads.
const SHIRTS = ['#1b2f3b', '#22384a', '#2a2440', '#3a2238', '#1f3a33', '#3d3320', '#4a1f3c', '#2c3f52'];
const HEADS = ['#3a2a24', '#5a4032', '#7a5a44', '#2c2420', '#6a4a3a'];
const COLS = 8, ROWS = 3;

// A small fixed sequence (not the simulation's streams): the same crowd every frame.
const pick = <T>(list: readonly T[], i: number): T => list[(i * 2654435761 >>> 0) % list.length] as T;

export class StudioSurround {
  private tile = 0;
  private pattern: CanvasPattern | null = null;

  draw(g: Ctx, w: number, h: number, scale: number): void {
    g.fillStyle = '#0d1a24';
    g.fillRect(0, 0, w, h);
    const tile = Math.max(5, Math.round(6 * scale));     // one audience member is tile wide
    if (tile !== this.tile || !this.pattern) { this.pattern = this.build(g, tile); this.tile = tile; }
    if (this.pattern) {
      g.fillStyle = this.pattern;
      g.fillRect(0, 0, w, h);
    }
    this.beams(g, w, h);
  }

  // Rows of spectators: shoulders, a head, now and then a lit face or a phone held up.
  private build(g: Ctx, tile: number): CanvasPattern | null {
    const rowH = tile * 2, c = makeCanvas(tile * COLS, rowH * ROWS), p = context2d(c);
    p.fillStyle = '#0d1a24';
    p.fillRect(0, 0, c.width, c.height);
    for (let row = 0; row < ROWS; row++) {
      p.fillStyle = row % 2 ? '#132430' : '#10202b';      // the bench
      p.fillRect(0, row * rowH + rowH - Math.max(2, tile / 3), c.width, Math.max(2, tile / 3));
      for (let col = 0; col < COLS; col++) {
        const i = row * COLS + col + 1, x = col * tile + (row % 2 ? tile / 2 : 0), y = row * rowH;
        p.fillStyle = pick(SHIRTS, i);
        p.fillRect(x + tile * 0.12, y + tile * 1.0, tile * 0.76, tile * 0.75);
        p.fillStyle = pick(HEADS, i * 7);
        p.fillRect(x + tile * 0.3, y + tile * 0.45, tile * 0.4, tile * 0.5);
        if (i % 11 === 0) {   // a phone held up
          p.fillStyle = '#c9e4ff';
          p.fillRect(x + tile * 0.62, y + tile * 0.3, tile * 0.18, tile * 0.28);
        }
      }
    }
    return g.createPattern(c, 'repeat');
  }

  // Soft stage lights falling across the crowd: faint wedges, widening toward the floor.
  private beams(g: Ctx, w: number, h: number): void {
    g.save();
    for (const [cx, tint] of [[0.12, '255,210,120'], [0.5, '237,41,152'], [0.88, '120,190,255']] as const) {
      g.fillStyle = `rgba(${tint},0.07)`;
      g.beginPath();
      g.moveTo(w * cx - w * 0.03, 0);
      g.lineTo(w * cx + w * 0.03, 0);
      g.lineTo(w * cx + w * 0.16, h);
      g.lineTo(w * cx - w * 0.16, h);
      g.closePath();
      g.fill();
    }
    g.restore();
  }
}
