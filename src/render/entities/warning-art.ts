// Floor warnings: hazard marks that close in before they strike, and the aim line of an enemy about to fire
// (legacy drawWarnings 3411-3422). The House draws its own attack tells in its room view, including the gold "!" on
// its 'bossMark' hazards.
import type {World} from '../../sim/sim-api.ts';
import {dashedLine, ellipse, line, ring, type Ctx} from '../sprites/pixel-kit.ts';

const PINK = '#ff678d';

export function drawWarnings(g: Ctx, w: World): void {
  const alpha = g.globalAlpha;
  for (const h of w.hazards) {
    if (h.hit) continue;                 // struck or cleared: gone at the end of the step
    const f = h.max > 0 ? Math.max(0, Math.min(1, 1 - h.t / h.max)) : 1;
    g.globalAlpha = alpha * (0.12 + f * 0.15); ellipse(g, h.x, h.y, h.r, h.r, PINK); g.globalAlpha = alpha;
    ring(g, h.x, h.y, h.r, '#ff819f', 2);
    ring(g, h.x, h.y, Math.max(3, h.r * (1 - f)), '#ffb4ba', 1);
    line(g, h.x - 10, h.y, h.x + 10, h.y, PINK, 2); line(g, h.x, h.y - 10, h.x, h.y + 10, PINK, 2);
  }
  g.globalAlpha = alpha * 0.4;
  for (const e of w.enemies) {
    if (e.dead || e.claimable || e.tell <= 0.02) continue;
    dashedLine(g, e.x, e.y, e.x + Math.cos(e.aim) * 260, e.y + Math.sin(e.aim) * 260, PINK, 2, [6, 7]);
  }
  g.globalAlpha = alpha;
}
