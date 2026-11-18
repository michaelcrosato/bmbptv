// The music director: what plays, and when and how it changes. It takes the scene (song, tint, intensity), whether
// the show is on air and whether sound is muted. A new song lands on the bar line (or beat) of the one playing while
// that one fades; off air it keeps the song's place; and its scheduler (a look ahead every 25 ms on the AudioContext
// clock) runs only on air, idling while the context is suspended or the page hidden.
import type {MusicScene, MusicSting} from '../audio-api.ts';
import {MIX} from '../sound-recipes.data.ts';
import {changeTime, nextLine, songDistance} from './music-clock.ts';
import {MusicDeck, type DeckKit} from './music-deck.ts';
import {MUSIC_MIX, ROOM_TINTS} from './music-mix.data.ts';
import {MusicRig} from './music-rig.ts';
import {chooseMusic, DEFAULT_CHOICE, sameSong, songKey, stingShift, type MusicChoice} from './music-scene.ts';
import {compileSong, type Score} from './music-score.ts';
import {MUSIC_SONGS, MUSIC_STINGS} from './music-songs.data.ts';
import {MusicSynth} from './music-synth.ts';
import {VoiceBank} from './music-voices.ts';

export interface MusicTicker { start(tick: () => void): void; stop(): void }

class IntervalTicker implements MusicTicker {
  private id: ReturnType<typeof setInterval> | null = null;
  start(tick: () => void): void { this.id ??= setInterval(tick, MUSIC_MIX.tickMs); }
  stop(): void { if (this.id !== null) clearInterval(this.id); this.id = null; }
}

interface Going { deck: MusicDeck; until: number }

const pageHidden = (): boolean => (globalThis as {document?: {hidden?: boolean}}).document?.hidden === true;

export class MusicDirector {
  private readonly ctx: BaseAudioContext;
  private readonly kit: DeckKit;
  private readonly rig: MusicRig;
  private readonly ticker: MusicTicker;
  private readonly scores = new Map<string, Score>();
  private readonly stingAt: Partial<Record<MusicSting, number>> = {};
  private choice: MusicChoice = DEFAULT_CHOICE;
  private main: MusicDeck | null = null;  // the song playing, or waiting at its place while off air
  private leaving: Going[] = [];           // songs fading out under the next
  private stings: Going[] = [];
  private onAir = false;
  private quiet = false;
  private kept = 0;                        // seconds into the song, while off air

  constructor(ctx: BaseAudioContext, out: AudioNode, noise: AudioBuffer, ticker: MusicTicker = new IntervalTicker()) {
    this.ctx = ctx;
    this.ticker = ticker;
    this.rig = new MusicRig(ctx, out);
    this.kit = {ctx, synth: new MusicSynth(ctx, noise), bank: new VoiceBank(MUSIC_MIX.maxVoices),
      input: this.rig.input, echo: this.rig.echo};
  }

  private now(): number { return this.ctx.currentTime; }

  // The same song again only moves the intensity; another one takes over at the next bar line or beat.
  setScene(scene: MusicScene): void {
    const next = chooseMusic(scene), now = this.now();
    if (sameSong(next, this.choice) && (this.main || next.track === 'silent')) {
      this.choice = next;
      this.main?.setIntensity(next.intensity, now);
      return;
    }
    this.choice = next;
    this.change(now);
  }

  private change(now: number): void {
    const old = this.main;
    this.main = null;
    this.kept = 0;
    if (this.choice.track === 'silent') { if (old) this.retire(old, now, MUSIC_MIX.silentFade); return; }
    const deck = new MusicDeck(this.kit, this.score(this.choice), this.choice.intensity), soon = this.soon(now);
    this.main = deck;
    if (!this.onAir) { old?.dispose(now); return; }
    const at = old ? Math.max(soon, changeTime(old.startTime(), soon, old.step, MUSIC_MIX.changeWait)) : soon;
    if (old) this.retire(old, at, MUSIC_MIX.changeFade);
    this.begin(deck, at, 0);
  }

  private soon(now: number): number { return now + MUSIC_MIX.startDelay; }

  private begin(deck: MusicDeck, at: number, seconds: number): void {
    deck.place(at, seconds);
    this.rig.setTempo(deck.score.bpm, at);
  }

  private retire(deck: MusicDeck, at: number, fade: number): void {
    if (!this.onAir) { deck.dispose(this.now()); return; }
    deck.fadeOut(at, fade);
    this.leaving.push({deck, until: at + fade + 1});
  }

  // On air the music plays from where it was; off air it stops at once and keeps its place.
  setOnAir(on: boolean): void {
    if (on === this.onAir) return;
    const now = this.now();
    if (on) {
      this.onAir = true;
      if (this.main) this.begin(this.main, this.soon(now), this.kept);
      else this.change(now);                // the first time on air: the scene chosen so far, or the show
      this.ticker.start(() => this.tick());
      return;
    }
    this.kept = this.main?.seconds(now) ?? 0;
    this.onAir = false;
    this.main?.halt(now);
    for (const g of [...this.leaving, ...this.stings]) g.deck.dispose(now);
    this.leaving = [];
    this.stings = [];
    this.ticker.stop();
  }

  // Muted (or the music turned right down): the songs move on without making a sound.
  setQuiet(quiet: boolean): void { this.quiet = quiet; }

  time(): number {
    if (!this.main) return 0;
    return this.onAir ? this.main.seconds(this.now()) : this.kept;
  }

  seek(seconds: number): void {
    const s = Number.isFinite(seconds) ? Math.max(0, seconds) : 0, m = this.main;
    if (!m) return;
    if (!this.onAir) { this.kept = s; return; }
    const now = this.now();
    this.kit.bank.cutOwner(m, now);
    this.begin(m, this.soon(now), s);
  }

  // A co-op guest jumps to the host's place when they drift more than 2 s apart (around the loop).
  follow(hostSeconds: number): void {
    const m = this.main;
    if (!m || !Number.isFinite(hostSeconds)) return;
    const intro = m.score.intro * m.step, loop = m.score.loop * m.step;
    if (songDistance(this.time(), hostSeconds, intro, loop) > MIX.musicFollow) this.seek(hostSeconds);
  }

  // A sting on the music's next 8th, in its key, with the song ducked under it.
  sting(name: MusicSting): void {
    const song = Object.hasOwn(MUSIC_STINGS, name) ? MUSIC_STINGS[name] : undefined;
    const now = this.now(), last = this.stingAt[name];
    if (!song || !this.onAir || this.quiet || (last !== undefined && now - last < MUSIC_MIX.stingGap)) return;
    this.stingAt[name] = now;
    const m = this.main, shift = m ? stingShift(m.score.tonic) : 0, key = `sting:${name}:${shift}`;
    let score = this.scores.get(key);
    if (!score) this.scores.set(key, score = compileSong(song, {transpose: shift, tempo: 1}));
    const deck = new MusicDeck(this.kit, score, 2), soon = this.soon(now);
    const at = m && m.startTime() <= soon ? nextLine(m.startTime(), soon, m.step * MUSIC_MIX.stingGrid) : soon;
    deck.place(at, 0);
    m?.duck(at, deck.length());
    this.stings.push({deck, until: at + deck.length() + 2});
  }

  // Schedule everything due before the look-ahead horizon, and let go of songs and stings that are done.
  pump(now: number): void {
    const horizon = now + MUSIC_MIX.lookahead;
    this.main?.pump(now, horizon, this.quiet);
    for (const g of this.leaving) g.deck.pump(now, horizon, this.quiet);
    for (const g of this.stings) g.deck.pump(now, horizon, this.quiet);
    this.leaving = this.drop(this.leaving, now);
    this.stings = this.drop(this.stings, now);
  }

  private drop(list: Going[], now: number): Going[] {
    return list.filter(g => {
      if (now < g.until) return true;
      g.deck.dispose(now);
      return false;
    });
  }

  private tick(): void {
    if (this.ctx.state !== 'running' || pageHidden()) return;
    this.pump(this.now());
  }

  stop(): void { this.setOnAir(false); }

  private score(choice: MusicChoice): Score {
    const key = songKey(choice);
    let score = this.scores.get(key);
    if (!score) {
      const song = MUSIC_SONGS[choice.track as keyof typeof MUSIC_SONGS];
      score = compileSong(song, choice.tint ? ROOM_TINTS[choice.tint] : undefined);
      this.scores.set(key, score);
    }
    return score;
  }
}
