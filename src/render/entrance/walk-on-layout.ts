// The contestant stage's layout (legacy arcadeStageLayout 1586, arcadeStageScreenPosition 1590): a 960 x 560 stage on
// wide screens, a narrow 480-wide one on tall screens. The simulation gives each contestant's progress along the
// L-shaped path (sim contestantPose); this maps it onto whichever stage is showing.

export interface StageLayout {
  w: number; h: number; portrait: boolean;
  boothW: number; booths: readonly number[]; spawnY: number; aisleY: number;
  signW: number; titleY: number; headline: number;   // marquee width, "CONTESTANT STAGE" y, headline text size
}

// Progress along the path: `down` 0..1 from the booth to the aisle, then `across` 0..1 to the door.
export interface StageProgress { down: number; across: number }

const even = (n: number): number => Math.round(n / 2) * 2;

export function stageLayout(viewW: number, viewH: number): StageLayout {
  const portrait = viewH > viewW * 1.1;
  if (!portrait) {
    return {w: 960, h: 560, portrait, boothW: 136, booths: [156, 372, 588, 804], spawnY: 256, aisleY: 410, signW: 550,
      titleY: 140, headline: 4};
  }
  const h = even(Math.max(620, Math.min(1120, viewH / Math.max(1, viewW) * 480))), spawnY = even(h * 0.39);
  // "CONTESTANT STAGE" sits between the marquee's rail and the booth name plates (legacy overlapped short stages).
  return {w: 480, h, portrait, boothW: 84, booths: [76, 184, 292, 400], spawnY, aisleY: even(h * 0.73), signW: 392,
    titleY: Math.max(132, Math.min(162, spawnY - 111)), headline: 2};
}

// Where a contestant stands on this stage: down its booth's lane, then along the aisle until 32 units past the edge.
export function stagePoint(layout: StageLayout, slot: number, at: StageProgress): {x: number; y: number} {
  const x0 = layout.booths[Math.max(0, Math.min(3, Math.floor(slot)))] as number;
  if (at.down < 1) return {x: x0, y: layout.spawnY + at.down * (layout.aisleY - layout.spawnY)};
  return {x: x0 + at.across * (layout.w + 32 - x0), y: layout.aisleY};
}

// Pixels of the screen (device pixels) per stage pixel (two stage units). Big screens get a whole number, so every
// stage pixel is the same size; small ones keep the exact fit rather than losing a large border.
export function stageZoom(deviceW: number, deviceH: number, layout: StageLayout): number {
  const fit = Math.min(deviceW / (layout.w / 2), deviceH / (layout.h / 2));
  return fit >= 4 ? Math.floor(fit) : fit;
}

// The chase lights: every fourth bulb is dark and the dark ones march at six steps a second (still with effects off).
export function bulbLit(t: number, x: number, effects: boolean): boolean {
  return ((effects ? Math.floor(t * 6) : 0) + Math.round(x / 24)) % 4 !== 0;
}
