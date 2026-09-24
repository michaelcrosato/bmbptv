// Synthesized sound effects: two primitives (a sliding oscillator and filtered noise) that play the data recipes.
import {PresentationRng} from '../core/core-api.ts';
import {CROWD, SOUND_RECIPES, type HissPart, type SoundRecipe, type TonePart} from './sound-recipes.data.ts';

// Rate limits by key: a request passes when `window` seconds have gone by since the last one that passed.
export class Throttle {
  private readonly last: Record<string, number> = {};
  allow(key: string, window: number, now: number): boolean {
    const before = this.last[key];
    if (before !== undefined && now - before < window) return false;
    this.last[key] = now;
    return true;
  }
}

// One second of white noise, shared by every hiss (looped, from a random start).
export function makeNoise(ctx: BaseAudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), data = buffer.getChannelData(0);
  const rng = new PresentationRng(0x5eed, 'noise');
  for (let i = 0; i < data.length; i++) data[i] = rng.next() * 2 - 1;
  return buffer;
}

export class Synth {
  private readonly throttle = new Throttle();
  private readonly rng = new PresentationRng(0xc0ffee, 'crowd');
  private readonly warned = new Set<string>();
  private readonly ctx: BaseAudioContext;
  private readonly out: AudioNode;
  private readonly noise: AudioBuffer;

  constructor(ctx: BaseAudioContext, out: AudioNode, noise: AudioBuffer) {
    this.ctx = ctx;
    this.out = out;
    this.noise = noise;
  }

  // Play a recipe by name. `by`: the player whose action made it; each player's guns keep their own throttle, so in
  // co-op one player's flamer never swallows another's shots. Unknown names are silent (warned once, to help whoever
  // added the request; only the first few, as a co-op host can send endless new names).
  play(id: string, by?: number): void {
    const recipe: SoundRecipe | undefined = Object.hasOwn(SOUND_RECIPES, id) ? SOUND_RECIPES[id] : undefined;
    if (!recipe) {
      if (this.warned.size >= 32 || this.warned.has(id)) return;
      this.warned.add(id);
      console.warn('No sound recipe named', id);
      return;
    }
    const key = `${recipe.group ?? id}${by === undefined ? '' : `@${by}`}`;
    if (recipe.throttle && !this.throttle.allow(key, recipe.throttle, this.ctx.currentTime)) return;
    for (const part of recipe.parts) {
      if (part[0] === 't') this.tone(part);
      else this.hiss(part);
    }
    if (recipe.crowd) this.crowd();
  }

  crowd(): void {
    const r = this.rng, c = CROWD;
    this.hiss(c.hiss);
    for (let i = 0; i < c.whoops; i++) {
      this.tone(['t', r.range(c.freq[0], c.freq[1]), r.range(c.seconds[0], c.seconds[1]), 'triangle', c.gain,
        r.range(c.slideTo[0], c.slideTo[1]), r.range(c.offset[0], c.offset[1])]);
    }
  }

  private tone([, f, d, wave, gain, slide, at]: TonePart): void {
    const ctx = this.ctx, t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(Math.max(20, f), t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + d);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g).connect(this.out);
    o.onended = () => { o.disconnect(); g.disconnect(); };
    o.start(t);
    o.stop(t + d + 0.02);
  }

  private hiss([, d, gain, f, at]: HissPart): void {
    const ctx = this.ctx, t = ctx.currentTime + at, src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noise;
    src.loop = true; // long hisses (the wipe, the crowd) last their full length instead of cutting off
    filter.type = 'lowpass';
    filter.frequency.value = f;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    src.connect(filter).connect(g).connect(this.out);
    src.onended = () => { src.disconnect(); filter.disconnect(); g.disconnect(); };
    src.start(t, this.rng.range(0, 0.5));
    src.stop(t + d + 0.02);
  }
}
