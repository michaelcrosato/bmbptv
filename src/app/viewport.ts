// The screen: measures the visual viewport (including phone notches), caps the canvas backing store near 2
// megapixels, and tells the renderer. Runs once per animation frame at most, after resizes and rotations.

export interface Insets { t: number; r: number; b: number; l: number }
export type ResizeHandler = (w: number, h: number, dpr: number, safe: Insets) => void;

export class Viewport {
  private pending = 0;
  private readonly win: Window;
  private readonly doc: Document;
  private readonly onResize: ResizeHandler;

  constructor(win: Window, doc: Document, onResize: ResizeHandler) {
    this.win = win;
    this.doc = doc;
    this.onResize = onResize;
  }

  start(): void {
    const schedule = () => this.schedule();
    this.win.addEventListener('resize', schedule);
    this.win.visualViewport?.addEventListener('resize', schedule);
    this.win.addEventListener('orientationchange', () => { schedule(); this.win.setTimeout(schedule, 150); });
    this.doc.addEventListener('fullscreenchange', schedule);
    this.sync();
  }

  schedule(): void {
    if (this.pending) return;
    this.pending = this.win.requestAnimationFrame(() => { this.pending = 0; this.sync(); });
  }

  sync(): void {
    const vv = this.win.visualViewport;
    const w = Math.max(1, Math.round(vv?.width ?? this.win.innerWidth));
    const h = Math.max(1, Math.round(vv?.height ?? this.win.innerHeight));
    const root = this.doc.documentElement.style;
    root.setProperty('--app-w', `${w}px`);
    root.setProperty('--app-h', `${h}px`);
    const dpr = Math.min(this.win.devicePixelRatio || 1, 2, Math.sqrt(2_000_000 / (w * h)));
    this.onResize(w, h, dpr, this.safeInsets());
  }

  private safeInsets(): {t: number; r: number; b: number; l: number} {
    const probe = this.doc.getElementById('safeProbe');
    if (!probe) return {t: 0, r: 0, b: 0, l: 0};
    const cs = this.win.getComputedStyle(probe), px = (v: string) => parseFloat(v) || 0;
    return {t: px(cs.paddingTop), r: px(cs.paddingRight), b: px(cs.paddingBottom), l: px(cs.paddingLeft)};
  }
}
