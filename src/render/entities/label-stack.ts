// Item labels ("SHIELD", "WIPE", "SPREAD") that would print over each other, or over an exit's name, when things lie
// close together: each later label drops a line below the earlier ones it would cover, and a label already showing
// there is not printed again (a pile of rockets reads "ROCKET" once). Measured along the screen's axes (the portrait
// view is turned) from the items' resting spots, not their bob, so a stack holds still. Labels are queued and drawn
// after every item tile, so no tile hides one. Reset once per frame.
import {textWidth, type Ctx} from '../sprites/pixel-kit.ts';
import type {Scene} from '../canvas/scene.ts';

const LINE = 9;   // a 1x label's 8 rows and a row of air

// A label to draw: (ax, ay) is the world point its upright frame turns about, (x, y) where it goes in that frame.
interface Queued { ax: number; ay: number; x: number; y: number; text: string; color: string }

export class LabelStack {
  private readonly placed: {l: number; r: number; t: number; text: string}[] = [];
  private readonly queued: Queued[] = [];
  private c = 1;
  private s = 0;

  begin(rot: number): void {
    this.placed.length = 0; this.queued.length = 0; this.c = Math.cos(rot); this.s = Math.sin(rot);
  }

  // Keep a fixed label's place (an exit's name): centred `dx` across and with its top `top` below the world point
  // (x, y), along the screen's axes. Later item labels drop past it.
  reserve(x: number, y: number, dx: number, top: number, text: string): void {
    const half = (textWidth(text, 1) + 1) / 2, sx = this.c * x - this.s * y + dx;
    this.placed.push({l: sx - half, r: sx + half, t: this.s * x + this.c * y + top, text});
  }

  // How far (world units) below its usual spot the 1x label `text`, centred on (x, y) + `below`, has to go; null when
  // it would meet the same label on the way (skip it: that one names this item too).
  drop(x: number, y: number, below: number, text: string): number | null {
    const half = (textWidth(text, 1) + 1) / 2, sx = this.c * x - this.s * y, start = this.s * x + this.c * y + below;
    let top = start;
    for (let pass = 0, moved = true; moved && pass <= this.placed.length; pass++) {
      moved = false;
      for (const b of this.placed) {
        if (sx - half >= b.r || sx + half <= b.l || top >= b.t + LINE || top + LINE <= b.t) continue;
        if (b.text === text) return null;
        top = b.t + LINE; moved = true;
      }
    }
    this.placed.push({l: sx - half, r: sx + half, t: top, text});
    return top - start;
  }

  // Queue a label for flush().
  add(ax: number, ay: number, x: number, y: number, text: string, color: string): void {
    this.queued.push({ax, ay, x, y, text, color});
  }

  // Draw the queued labels, each upright at its item.
  flush(g: Ctx, sc: Scene): void {
    for (const q of this.queued) {
      sc.up(g, q.ax, q.ay); sc.text.draw(g, q.text, q.x, q.y, 1, q.color, 'center'); sc.down(g);
    }
    this.queued.length = 0;
  }
}
