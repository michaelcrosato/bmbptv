// FLIGHT RECORDER. Always on in solo play: from the start of each run it keeps the gameplay seed, the resolved
// input of every simulation step, every key/click/setting change and controller button change (with the step it
// happened before), and a gameplay hash every 60 steps. F10 sends the recording to the dev server
// (scripts/serve.mjs POST /__rec -> recordings/<time>.json); `npm run replay:import` turns it into a replay test.
// Replaying needs the same code: a recording is exact only for the build that made it.

// Canonical, exact, order-independent serialization; shared references become {ref: path} and DOM/audio
// objects become a tag. Used by the recorder's gameplay hash and by the test hook's snapshots.
// omitKeys(object), if given, returns keys of that object to leave out (or nothing).
/**
 * @param {any} root any game value
 * @param {string} rootPath
 * @param {(object: any) => readonly string[] | null | undefined} [omitKeys]
 * @returns {any} plain JSON-ready data
 */
export function stableCanon(root, rootPath, omitKeys) {
  /** @type {Map<any, string>} */
  const seen = new Map();
  /** @type {(v: any, path: string) => any} */
  const walk = (v, path) => {
    if (v === null || v === undefined) return v ?? null;
    const t = typeof v;
    if (t === 'number') return Number.isFinite(v) ? (Object.is(v, -0) ? '-0' : v) : String(v);
    if (t === 'string' || t === 'boolean') return v;
    if (t === 'bigint') return `${v}n`;
    if (t === 'function') return `fn:${v.name}`;
    if (t === 'symbol') return String(v);
    if (seen.has(v)) return { ref: seen.get(v) };
    seen.set(v, path);
    if (typeof Node !== 'undefined' && v instanceof Node)
      return `dom:${v.nodeName}#${/** @type {Node & { id?: string }} */ (v).id || ''}`;
    if (v instanceof CanvasRenderingContext2D || v instanceof ImageData || v instanceof ImageBitmap) return 'canvas';
    if (typeof OffscreenCanvas !== 'undefined' && v instanceof OffscreenCanvas) return 'canvas';
    if (
      typeof AudioNode !== 'undefined' &&
      (v instanceof AudioNode || v instanceof BaseAudioContext || v instanceof AudioBuffer)
    )
      return 'audio';
    if (typeof WebSocket !== 'undefined' && v instanceof WebSocket) return 'websocket';
    if (typeof RTCPeerConnection !== 'undefined' && (v instanceof RTCPeerConnection || v instanceof RTCDataChannel))
      return 'rtc';
    if (typeof AbortController !== 'undefined' && v instanceof AbortController) return 'abort';
    if (v instanceof Promise) return 'promise';
    if (ArrayBuffer.isView(v))
      return {
        typed: v.constructor.name,
        values: Array.from(/** @type {ArrayBufferView & ArrayLike<number | bigint>} */ (v), (x) => walk(x, path)),
      };
    if (Array.isArray(v)) return v.map((x, i) => walk(x, `${path}[${i}]`));
    if (v instanceof Map)
      return { map: [...v].map(([k, x], i) => [walk(k, `${path}.k${i}`), walk(x, `${path}.v${i}`)]) };
    if (v instanceof Set) return { set: [...v].map((x, i) => walk(x, `${path}.s${i}`)) };
    if (v instanceof Date) return { date: v.getTime() };
    /** @type {Record<string, any>} */
    const out = {};
    const skip = omitKeys?.(v);
    for (const k of Object.keys(v).sort()) if (!skip?.includes(k)) out[k] = walk(v[k], `${path}.${k}`);
    return out;
  };
  return walk(root, rootPath);
}
// cyrb53: fast 53-bit string hash, printed as 14 hex digits.
/** @param {string} str */
export function hashString(str) {
  let h1 = 0xdeadbeef,
    h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}
