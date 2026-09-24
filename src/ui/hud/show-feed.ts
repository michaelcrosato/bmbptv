// The show's words on screen: the banner (a big gold title with a lower-third line under it), captions of what the
// host and announcer say (when the captions setting is on) and short notices. Banners count game time, so they wait
// while the game is paused; captions and notices count real time, like the voices they belong to.
import type {SimEvent, World} from '../../sim/sim-api.ts';
import {h, setHidden, setText} from '../kit/ui-dom.ts';
import type {UiView} from '../ui-api.ts';

interface Timed { text: string; until: number }
type FeedEvent = Extract<SimEvent, {k: 'banner' | 'caption' | 'notice' | 'voice'}>;

const NOTICE_MS = 3200, FADE = 0.25;
// How long a voice line's caption stays: long enough to read, at least 2.5 seconds.
export const captionMs = (text: string): number => Math.max(2500, Math.min(8000, text.split(/\s+/).length * 380));

export class ShowFeed {
  private readonly view: UiView;
  private readonly banner: HTMLElement;
  private readonly bannerText: HTMLElement;
  private readonly bannerSub: HTMLElement;
  private readonly caption: HTMLElement;
  private readonly notice: HTMLElement;
  private eventBanner: {text: string; sub: string; until: number; world: World | null} | null = null;
  private captionLine: Timed | null = null;
  private noticeLine: Timed | null = null;

  constructor(doc: Document, parent: HTMLElement, view: UiView) {
    this.view = view;
    this.bannerText = h(doc, 'strong', {class: 'hud-banner-text'});
    this.bannerSub = h(doc, 'span', {class: 'hud-banner-sub'});
    this.banner = h(doc, 'div', {class: 'hud-banner', id: 'hudBanner', 'aria-hidden': 'true'}, this.bannerText,
      this.bannerSub);
    this.caption = h(doc, 'p', {class: 'hud-caption', id: 'hudCaption', 'aria-hidden': 'true'});
    this.notice = h(doc, 'p', {class: 'hud-notice', id: 'hudNotice', 'aria-hidden': 'true'});
    for (const e of [this.banner, this.caption, this.notice]) e.hidden = true;
    parent.append(this.banner, this.caption, this.notice);
  }

  onEvent(e: FeedEvent, world: World | null): void {
    const now = performance.now();
    if (e.k === 'banner') this.eventBanner = {text: e.text, sub: e.sub, until: (world?.t ?? 0) + e.duration, world};
    else if (e.k === 'caption') this.captionLine = {text: e.text, until: now + e.duration * 1000};
    else if (e.k === 'voice' && e.caption) this.captionLine = {text: e.caption, until: now + captionMs(e.caption)};
    else if (e.k === 'notice' && (e.pid === undefined || e.pid === this.view.localPid())) {
      this.noticeLine = {text: e.text, until: now + NOTICE_MS};
    }
  }

  update(world: World | null, now: number): void {
    const playing = !!world && world.config.kind !== 'demo';
    this.updateBanner(playing ? world : null);
    const captions = playing && this.view.settings().captions && !!this.captionLine && now < this.captionLine.until;
    setHidden(this.caption, !captions);
    if (captions && this.captionLine) setText(this.caption, this.captionLine.text);
    const notice = playing && !!this.noticeLine && now < this.noticeLine.until;
    setHidden(this.notice, !notice);
    if (notice && this.noticeLine) setText(this.notice, this.noticeLine.text);
  }

  // The World's own banner when there is one (it pauses with the game and reaches co-op guests), else the latest
  // banner event until its time is up.
  private updateBanner(world: World | null): void {
    let text = '', sub = '', left = 0;
    const b = world?.broadcast.banner;
    if (world && b && b.t > 0) { text = b.text; sub = b.sub; left = b.t; }
    else if (world && this.eventBanner?.world === world && world.t < this.eventBanner.until) {
      ({text, sub} = this.eventBanner);
      left = this.eventBanner.until - world.t;
    }
    setHidden(this.banner, !text);
    if (!text) return;
    setText(this.bannerText, text);
    setText(this.bannerSub, sub);
    setHidden(this.bannerSub, !sub);
    const opacity = String(Math.round(Math.min(1, left / FADE) * 100) / 100);
    if (this.banner.style.opacity !== opacity) this.banner.style.opacity = opacity;
  }
}
