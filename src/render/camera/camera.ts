// The local camera: the full arena ("all") or a close view that follows the local player ("near"), turned 90 degrees
// in portrait, with smooth 1-second changes (instant with reduced motion or on the title). Device-local: the choice
// is saved on this device per screen shape and never sent online. Also converts between screen and world points.

export const WORLD_W = 960, WORLD_H = 560;
const ARENA_H = 540, TURN_MS = 1000;

export type CameraMode = 'all' | 'near';
export interface CameraChoice { portrait: CameraMode | null; landscape: CameraMode | null }

export interface ViewState {
  w: number; h: number; dpr: number;       // screen size in CSS pixels, backing-store ratio
  scale: number; rotation: number;         // world units to CSS pixels; 0 or PI/2 (portrait)
  cx: number; cy: number;                  // screen point of the world centre
  camX: number; camY: number;              // world point at the screen centre
  portrait: boolean;
  safe: {t: number; r: number; b: number; l: number};
}

interface Pose { scale: number; rotation: number; camX: number; camY: number }

const smoother = (t: number) => t * t * t * (t * (6 * t - 15) + 10);

export class Camera {
  readonly view: ViewState = {w: WORLD_W, h: WORLD_H, dpr: 1, scale: 1, rotation: 0, cx: WORLD_W / 2, cy: WORLD_H / 2,
    camX: WORLD_W / 2, camY: WORLD_H / 2, portrait: false, safe: {t: 0, r: 0, b: 0, l: 0}};
  choice: CameraChoice = {portrait: null, landscape: null};
  private from: Pose | null = null;
  private to: Pose | null = null;
  private turnStart = 0;

  mode(): CameraMode {
    const axis = this.view.portrait ? this.choice.portrait : this.choice.landscape;
    return axis ?? (this.view.portrait ? 'near' : 'all');
  }

  // Flip the current screen shape's choice. Returns the new mode.
  toggle(): CameraMode {
    const next: CameraMode = this.mode() === 'all' ? 'near' : 'all';
    if (this.view.portrait) this.choice.portrait = next; else this.choice.landscape = next;
    return next;
  }

  resize(w: number, h: number, dpr: number, safe: ViewState['safe']): void {
    Object.assign(this.view, {w, h, dpr, safe, portrait: h > w});
  }

  private target(focus: {x: number; y: number} | null): Pose {
    const v = this.view, portrait = v.portrait, all = this.mode() === 'all' || !focus;
    const inset = all ? {t: 0, r: 0, b: 0, l: 0} : v.safe;
    const aw = Math.max(1, v.w - inset.l - inset.r), ah = Math.max(1, v.h - inset.t - inset.b);
    const rotation = portrait && all ? Math.PI / 2 : 0;
    const [ww, wh] = rotation ? [ARENA_H, WORLD_W] : [WORLD_W, ARENA_H];
    const fit = Math.min(aw / ww, ah / wh);
    const scale = all ? fit : Math.max(aw / WORLD_W, ah / WORLD_H, fit * 1.65);
    let camX = WORLD_W / 2, camY = WORLD_H / 2;
    if (!all && focus) {
      const hx = aw / scale / 2, hy = ah / scale / 2;
      camX = hx >= WORLD_W / 2 ? WORLD_W / 2 : Math.max(hx, Math.min(WORLD_W - hx, focus.x));
      camY = hy >= WORLD_H / 2 ? WORLD_H / 2 : Math.max(hy, Math.min(WORLD_H - hy, focus.y));
    }
    return {scale, rotation, camX, camY};
  }

  // Once per frame: move toward the wanted pose. instant: title screen, first layout or reduced motion.
  update(now: number, focus: {x: number; y: number} | null, instant: boolean): void {
    const want = this.target(focus);
    const changed = !this.to || Math.abs(want.rotation - this.to.rotation) > 1e-6 ||
      Math.abs(Math.log(want.scale / this.to.scale)) > 0.05;
    if (instant || !this.to) { this.from = want; this.to = want; this.turnStart = now - TURN_MS; }
    else if (changed) { this.from = this.current(now); this.to = want; this.turnStart = now; }
    else this.to = want;
    this.apply(this.current(now));
  }

  private current(now: number): Pose {
    const a = this.from, b = this.to;
    if (!a || !b) return this.target(null);
    const t = smoother(Math.max(0, Math.min(1, (now - this.turnStart) / TURN_MS)));
    return {scale: Math.exp(Math.log(a.scale) + (Math.log(b.scale) - Math.log(a.scale)) * t),
      rotation: a.rotation + (b.rotation - a.rotation) * t,
      camX: a.camX + (b.camX - a.camX) * t, camY: a.camY + (b.camY - a.camY) * t};
  }

  private apply(pose: Pose): void {
    const v = this.view;
    Object.assign(v, {scale: pose.scale, rotation: pose.rotation, camX: pose.camX, camY: pose.camY});
    const inset = this.mode() === 'all' ? {t: 0, r: 0, b: 0, l: 0} : v.safe;
    const left = inset.l, top = inset.t, aw = v.w - inset.l - inset.r, ah = v.h - inset.t - inset.b;
    const d = this.screenVector(WORLD_W / 2 - pose.camX, WORLD_H / 2 - pose.camY);
    v.cx = left + aw / 2 + d.x * pose.scale;
    v.cy = top + ah / 2 + d.y * pose.scale;
  }

  screenVector(x: number, y: number): {x: number; y: number} {
    const c = Math.cos(this.view.rotation), s = Math.sin(this.view.rotation);
    return {x: c * x - s * y, y: s * x + c * y};
  }
  worldVector(x: number, y: number): {x: number; y: number} {
    const c = Math.cos(this.view.rotation), s = Math.sin(this.view.rotation);
    return {x: c * x + s * y, y: -s * x + c * y};
  }
  worldToScreen(x: number, y: number): {x: number; y: number} {
    const d = this.screenVector(x - WORLD_W / 2, y - WORLD_H / 2);
    return {x: this.view.cx + d.x * this.view.scale, y: this.view.cy + d.y * this.view.scale};
  }
  screenToWorld(x: number, y: number): {x: number; y: number} {
    const d = this.worldVector((x - this.view.cx) / this.view.scale, (y - this.view.cy) / this.view.scale);
    return {x: WORLD_W / 2 + d.x, y: WORLD_H / 2 + d.y};
  }
  // Apply the world transform to a context whose backing store is `dpr` times the CSS size.
  applyTransform(g: CanvasRenderingContext2D): void {
    const v = this.view;
    g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    g.translate(v.cx, v.cy);
    g.rotate(v.rotation);
    g.scale(v.scale, v.scale);
    g.translate(-WORLD_W / 2, -WORLD_H / 2);
  }
  // Draw something upright on screen at world point (x, y), whatever the camera's turn.
  upright(g: CanvasRenderingContext2D, x: number, y: number, paint: () => void): void {
    if (!this.view.rotation) { paint(); return; }
    g.save();
    g.translate(x, y);
    g.rotate(-this.view.rotation);
    g.translate(-x, -y);
    paint();
    g.restore();
  }
}
