// Visual inspection marks drawn over the arena during a local test: collision circles, enemy ids and health,
// Retribution's blast reach and the prize attraction range. A separate see-through canvas above the game's; the
// game's drawing is untouched.
import type {World} from '../../sim/sim-api.ts';
import type {DevHost} from '../dev-api.ts';

export interface MarkOptions { boxes: boolean; health: boolean; ids: boolean; ranges: boolean; blast: number;
  magnet: number }

export class DevOverlay {
  private readonly canvas: HTMLCanvasElement;
  private readonly host: DevHost;
  private drawn = false;

  constructor(doc: Document, parent: HTMLElement, host: DevHost) {
    this.host = host;
    this.canvas = doc.createElement('canvas');
    this.canvas.className = 'dev-marks';
    this.canvas.setAttribute('aria-hidden', 'true');
    parent.append(this.canvas);
  }

  draw(w: World | null, on: boolean, o: MarkOptions): void {
    const any = o.boxes || o.health || o.ids || o.ranges;
    if (!w || !on || !any) { this.clear(); return; }
    const g = this.prepare();
    if (!g) return;
    this.drawn = true;
    const s = this.host.viewScale(), p = w.players[0];
    const circle = (x: number, y: number, r: number, color: string) => {
      const c = this.host.toScreen(x, y);
      g.strokeStyle = color;
      g.beginPath();
      g.arc(c.x, c.y, Math.max(1, r) * s, 0, Math.PI * 2);
      g.stroke();
    };
    if (o.ranges && p) {
      if (o.blast > 0) circle(p.x, p.y, o.blast, '#9fd8ff');   // only while Retribution is worn and working
      circle(p.x, p.y, o.magnet, '#70edca');
    }
    if (o.boxes) {
      if (p) circle(p.x, p.y, p.r, '#6effbb');
      for (const e of w.enemies) if (!e.dead) circle(e.x, e.y, e.r, '#ff678d');
      if (w.boss && !w.boss.dead) circle(w.boss.x, w.boss.y, w.boss.r, '#ff678d');
      for (const b of w.bullets) circle(b.x, b.y, b.r, '#ffba66');
      for (const shot of w.shots) circle(shot.x, shot.y, shot.r, '#ffba66');
    }
    if (o.health || o.ids) this.labels(g, w, o, s);
  }

  private labels(g: CanvasRenderingContext2D, w: World, o: MarkOptions, s: number): void {
    g.font = '9px monospace';
    g.textAlign = 'center';
    g.lineWidth = 3;
    g.strokeStyle = '#06121c';
    g.fillStyle = '#ffffff';
    for (const e of w.enemies) {
      if (e.dead) continue;
      const text = `${o.ids ? `#${e.id} ` : ''}${o.health ? `${e.hp.toFixed(1)}/${e.maxHp.toFixed(1)}` : ''}`;
      const c = this.host.toScreen(e.x, e.y);
      const y = c.y - (e.r + 8) * s;
      g.strokeText(text, c.x, y);
      g.fillText(text, c.x, y);
    }
    g.lineWidth = 1;
  }

  private prepare(): CanvasRenderingContext2D | null {
    const c = this.canvas, dpr = Math.min(2, this.host.win.devicePixelRatio || 1);
    const w = Math.round(c.clientWidth * dpr), hgt = Math.round(c.clientHeight * dpr);
    if (c.width !== w || c.height !== hgt) { c.width = w; c.height = hgt; }
    const g = c.getContext('2d');
    if (!g) return null;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, c.clientWidth, c.clientHeight);
    g.lineWidth = 1;
    return g;
  }

  private clear(): void {
    if (!this.drawn) return;
    this.drawn = false;
    this.canvas.getContext('2d')?.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }
}
