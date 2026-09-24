// The stretchy neon grid under the arena (presentation only). Nodes sit on springs; shots, bursts, ships and black
// holes push them around. It now spans the whole walled floor, so it moves wherever the action is.
// Legacy: resetGeometry 496-502, geoImpulse 509-512, the springs in updateGeometryVisual 706-711, drawGeoGrid 719-731.
import {exp} from '../../../core/core-api.ts';
import {GEO_ART} from '../geometry.data.ts';

// The rail rectangle inside the walls (a player's body fits inside it anywhere it can stand).
export const GEO_FIELD = {x: 3, y: 13, w: 954, h: 534} as const;
const COLS = 41, ROWS = 23, STEP = 1 / 60;

export class GeoGrid {
  readonly bx = new Float32Array(COLS * ROWS);
  readonly by = new Float32Array(COLS * ROWS);
  readonly x = new Float32Array(COLS * ROWS);
  readonly y = new Float32Array(COLS * ROWS);
  readonly vx = new Float32Array(COLS * ROWS);
  readonly vy = new Float32Array(COLS * ROWS);
  private acc = 0;
  private flat = true;

  constructor() {
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      this.bx[i] = GEO_FIELD.x + c * GEO_FIELD.w / (COLS - 1);
      this.by[i] = GEO_FIELD.y + r * GEO_FIELD.h / (ROWS - 1);
    }
  }

  reset(): void { this.x.fill(0); this.y.fill(0); this.vx.fill(0); this.vy.fill(0); this.acc = 0; this.flat = true; }

  // Push nodes away from (px, py) with a linear falloff; a negative strength pulls them in. Edges never move.
  impulse(px: number, py: number, strength: number, radius: number): void {
    const cw = GEO_FIELD.w / (COLS - 1), rh = GEO_FIELD.h / (ROWS - 1);
    const c0 = Math.max(1, Math.floor((px - radius - GEO_FIELD.x) / cw)), c1 = Math.min(COLS - 2,
      Math.ceil((px + radius - GEO_FIELD.x) / cw));
    const r0 = Math.max(1, Math.floor((py - radius - GEO_FIELD.y) / rh)), r1 = Math.min(ROWS - 2,
      Math.ceil((py + radius - GEO_FIELD.y) / rh));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const i = r * COLS + c, dx = (this.bx[i] as number) - px, dy = (this.by[i] as number) - py;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d <= 1 || d >= radius) continue;
      const f = (1 - d / radius) * strength / d;
      this.vx[i] = (this.vx[i] as number) + dx * f;
      this.vy[i] = (this.vy[i] as number) + dy * f;
      this.flat = false;
    }
  }

  // Springs toward rest and toward neighbours, in fixed 1/60 s steps. With effects off the grid stays flat.
  step(dt: number, moving: boolean): void {
    if (!moving) { if (!this.flat) this.reset(); return; }
    this.acc = Math.min(this.acc + dt, STEP * 4);
    const damp = exp(-4.5 * STEP);
    while (this.acc >= STEP) { this.acc -= STEP; this.spring(damp); }
  }

  private spring(damp: number): void {
    const {x, y, vx, vy} = this;
    for (let r = 1; r < ROWS - 1; r++) for (let c = 1; c < COLS - 1; c++) {
      const i = r * COLS + c, qx = x[i] as number, qy = y[i] as number;
      const nx = (x[i - 1] as number) + (x[i + 1] as number) + (x[i - COLS] as number) + (x[i + COLS] as number);
      const ny = (y[i - 1] as number) + (y[i + 1] as number) + (y[i - COLS] as number) + (y[i + COLS] as number);
      vx[i] = (vx[i] as number) + (-28 * qx + 12 * (nx - 4 * qx)) * STEP;
      vy[i] = (vy[i] as number) + (-28 * qy + 12 * (ny - 4 * qy)) * STEP;
    }
    for (let r = 1; r < ROWS - 1; r++) for (let c = 1; c < COLS - 1; c++) {
      const i = r * COLS + c;
      vx[i] = clamp280((vx[i] as number) * damp); vy[i] = clamp280((vy[i] as number) * damp);
      x[i] = clamp30((x[i] as number) + (vx[i] as number) * STEP);
      y[i] = clamp30((y[i] as number) + (vy[i] as number) * STEP);
    }
  }

  draw(g: CanvasRenderingContext2D): void {
    g.save();
    g.beginPath(); g.rect(GEO_FIELD.x, GEO_FIELD.y, GEO_FIELD.w, GEO_FIELD.h); g.clip();
    this.lines(g, 1, GEO_ART.gridLine, 0.7, 0.5);
    this.lines(g, 4, GEO_ART.gridMajor, 0.65, 0.24);
    g.restore();
  }

  private lines(g: CanvasRenderingContext2D, every: number, color: string, width: number, alpha: number): void {
    const at = (i: number): [number, number] => [(this.bx[i] as number) + (this.x[i] as number),
      (this.by[i] as number) + (this.y[i] as number)];
    g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = width;
    g.beginPath();
    for (let r = 0; r < ROWS; r += every) for (let c = 0; c < COLS; c++) {
      const [px, py] = at(r * COLS + c);
      if (c) g.lineTo(px, py); else g.moveTo(px, py);
    }
    for (let c = 0; c < COLS; c += every) for (let r = 0; r < ROWS; r++) {
      const [px, py] = at(r * COLS + c);
      if (r) g.lineTo(px, py); else g.moveTo(px, py);
    }
    g.stroke();
    g.globalAlpha = 1;
  }
}

const clamp280 = (v: number) => (v < -280 ? -280 : v > 280 ? 280 : v);
const clamp30 = (v: number) => (v < -30 ? -30 : v > 30 ? 30 : v);
