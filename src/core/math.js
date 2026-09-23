import { simRandom } from './random.js';
export const clamp = /** @param {number} n @param {number} a @param {number} b */ (n, a, b) =>
    Math.max(a, Math.min(b, n)),
  rnd = /** @param {number} a @param {number} b */ (a, b) => a + simRandom() * (b - a),
  irnd = /** @param {number} a @param {number} b */ (a, b) => Math.floor(rnd(a, b + 1)),
  dist = /** @param {Point} a @param {Point} b */ (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  norm = /** @param {number} x @param {number} y */ (x, y) => {
    const d = Math.hypot(x, y);
    return d ? { x: x / d, y: y / d } : { x: 0, y: 0 };
  };
export const money = /** @param {number} n */ (n) => '$' + Math.floor(n).toLocaleString('en-US'),
  timeString = /** @param {number} t */ (t) =>
    Math.floor(t / 60)
      .toString()
      .padStart(2, '0') +
    ':' +
    Math.floor(t % 60)
      .toString()
      .padStart(2, '0');
/** @param {unknown} text */
export function escapeHTML(text) {
  return String(text).replace(
    /[&<>"']/g,
    (c) =>
      /** @type {Record<string, string>} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );
}
/**
 * @param {number} x
 * @param {number} y
 * @param {number} dx
 * @param {number} dy
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 */
export function rayCircle(x, y, dx, dy, cx, cy, r) {
  const ox = x - cx,
    oy = y - cy,
    b = ox * dx + oy * dy,
    c = ox * ox + oy * oy - r * r;
  if (c <= 0) return 0;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t >= 0 ? t : null;
}
