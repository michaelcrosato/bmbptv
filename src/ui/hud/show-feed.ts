// The show's words on screen: the banner (a gold title with a lower-third line under it), captions of what the host
// and announcer say (when the captions setting is on) and short notices. A caption that tells the player what to do
// rather than repeating the words ("Go! ... Then use an open door." under "Go!") also shows while the player cannot
// hear the voice (sound off, or no volume), whatever the captions setting. Banners count game time, so they wait
// while the game is paused; captions and notices count real time, like the voices they belong to.
import type {Settings} from '../../persistence/persistence-api.ts';
import type {SimEvent, World} from '../../sim/sim-api.ts';
import {h, setHidden, setText} from '../kit/ui-dom.ts';
import type {UiView} from '../ui-api.ts';

// A notice or caption belongs to the run it came from (its seed, and game time that does not run backwards; a co-op
// guest's view may step back a little): a restart within its few seconds must not carry it over. Guests get a fresh
// World object every step, so no identity test.
interface RunLine { text: string; until: number; seed: number; t: number; told?: boolean }
const sameRun = (n: RunLine, w: World): boolean => w.seed === n.seed && w.t + 0.5 >= n.t;
const runLine = (text: string, until: number, w: World | null): RunLine => ({text, until, seed: w?.seed ?? 0,
  t: w?.t ?? 0});

// Whether a caption shows: with captions on, or when it tells the player something the voice would, unheard.
export function captionShown(told: boolean, s: Settings): boolean {
  return s.captions || (told && (s.muted || s.volume <= 0 || s.announcerVolume <= 0));
}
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
  private captionLine: RunLine | null = null;
  private noticeLine: RunLine | null = null;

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
    else if (e.k === 'caption') {
      this.captionLine = {...runLine(e.text, now + e.duration * 1000, world), told: !e.spoken};
    }
    else if (e.k === 'voice' && e.caption) this.captionLine = runLine(e.caption, now + captionMs(e.caption), world);
    else if (e.k === 'notice' && (e.pid === undefined || e.pid === this.view.localPid())) {
      this.noticeLine = runLine(e.text, now + NOTICE_MS, world);
    }
  }

  update(world: World | null, now: number): void {
    const playing = !!world && world.config.kind !== 'demo';
    this.updateBanner(playing ? world : null);
    const line = this.captionLine;
    const captions = playing && !!line && captionShown(!!line.told, this.view.settings()) && now < line.until &&
      sameRun(line, world);
    setHidden(this.caption, !captions);
    if (captions && line) setText(this.caption, line.text);
    const notice = playing && !!this.noticeLine && now < this.noticeLine.until && sameRun(this.noticeLine, world);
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
