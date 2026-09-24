// OWNER: wave-1 agent "broadcast-audio". This is the walking skeleton: a few beeps, no voices or music yet.
import type {SimEvent} from '../sim/sim-api.ts';
import type {AudioVolumes, GameAudio} from './audio-api.ts';

export function createAudio(_assetBase: string): GameAudio {
  let ctx: AudioContext | null = null, master: GainNode | null = null, vol: AudioVolumes | null = null;
  const beep = (freq: number, len: number, gain = 0.05) => {
    if (!ctx || !master || vol?.muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + len);
    o.connect(g).connect(master);
    o.start();
    o.stop(ctx.currentTime + len);
  };
  return {
    unlock() {
      if (!ctx) {
        try {
          ctx = new AudioContext(); master = ctx.createGain(); master.connect(ctx.destination);
        } catch { ctx = null; }
      }
      void ctx?.resume();
    },
    setVolumes(v) { vol = v; if (master) master.gain.value = v.muted ? 0 : v.volume; },
    onEvents(events: readonly SimEvent[]) {
      for (const e of events) if (e.k === 'sound') beep(e.id === 'shot' ? 880 : e.id === 'hit' ? 220 : 440, 0.05);
    },
    music() { /* skeleton */ },
    musicTime: () => 0,
    seekMusic() { /* skeleton */ },
    stopVoice() { /* skeleton */ },
    stopAll() { /* skeleton */ },
    ui() { beep(660, 0.03); },
  };
}
