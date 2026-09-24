// The screen behind the arena: the studio floor continues as a checker to the edges of very wide or square
// screens (legacy drawSurround 3472). One pattern tile per zoom level, filled in a single call.
import {context2d, makeCanvas, type Ctx} from '../sprites/pixel-kit.ts';

export class StudioSurround {
  private tile = 0;
  private pattern: CanvasPattern | null = null;

  draw(g: Ctx, w: number, h: number, scale: number): void {
    g.fillStyle = '#10212c';
    g.fillRect(0, 0, w, h);
    const tile = Math.max(24, Math.round(32 * scale));
    if (tile !== this.tile || !this.pattern) { this.pattern = this.build(g, tile); this.tile = tile; }
    if (!this.pattern) return;
    g.fillStyle = this.pattern;
    g.fillRect(0, 0, w, h);
  }

  private build(g: Ctx, tile: number): CanvasPattern | null {
    const c = makeCanvas(tile * 2, tile * 2), p = context2d(c);
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        p.fillStyle = (row + col) % 2 ? '#162832' : '#142630';
        p.fillRect(col * tile, row * tile, tile - 1, tile - 1);
        p.fillStyle = '#304750';
        p.fillRect(col * tile + 3, row * tile + 3, 2, 2);
      }
    }
    return g.createPattern(c, 'repeat');
  }
}
