// RANDOMNESS comes from four independent seeded streams so that sound and drawing can never change the game:
// simRandom (gameplay), fxRandom (screen shake), hostRandom (host quip order), audioRandom (sound synthesis).
// Every new run reseeds the gameplay stream (seedRun), so a run replays exactly from its seed and inputs.
export const randomStreams = {
  runSeed: 0,
  sim: (Math.random() * 4294967296) >>> 0,
  fx: (Math.random() * 4294967296) >>> 0,
  host: (Math.random() * 4294967296) >>> 0,
  audio: (Math.random() * 4294967296) >>> 0,
};
// mulberry32: tiny, fast, and fully reproducible.
/** @param {'sim' | 'fx' | 'host' | 'audio'} stream */
export function nextRandom(stream) {
  let t = (randomStreams[stream] = (randomStreams[stream] + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function seedRun(seed = (Math.random() * 4294967296) >>> 0) {
  randomStreams.runSeed = seed;
  randomStreams.sim = seed | 0;
}
export const simRandom = () => nextRandom('sim'),
  fxRandom = () => nextRandom('fx'),
  hostRandom = () => nextRandom('host'),
  audioRandom = () => nextRandom('audio'),
  fxRnd = /** @param {number} a @param {number} b */ (a, b) => a + fxRandom() * (b - a),
  audioRnd = /** @param {number} a @param {number} b */ (a, b) => a + audioRandom() * (b - a);
