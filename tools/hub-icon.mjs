// The game's square emblem for 52in1's wall (AI Hub Catalogue v1: `<link rel="icon">`, a data:image URI of at most
// 32 KB): a pink TV with a gold dollar sign on its blue screen, drawn in code as pixel art and encoded as a PNG here,
// so the repo holds no image file. vite.config.ts writes it into the page's head.
import {deflateSync} from 'node:zlib';

const SIZE = 32, SCALE = 2;   // drawn at 32 x 32, written at 64 x 64 with hard pixels
const COLORS = {k: [26, 15, 46, 255], p: [237, 41, 152, 255], d: [168, 22, 104, 255], b: [31, 111, 224, 255],
  n: [18, 64, 150, 255], y: [255, 210, 63, 255], w: [255, 255, 255, 255]};
// The dollar sign, 5 x 9.
const DOLLAR = ['..y..', '.yyyy', 'y.y..', 'y.y..', '.yyy.', '..y.y', '..y.y', 'yyyy.', '..y..'];

function draw() {
  const px = Array.from({length: SIZE}, () => Array(SIZE).fill(null));
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) px[y][x] = c; };
  const line = (x0, y0, x1, y1, c) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) set(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), c);
  };
  line(12, 8, 7, 2, 'y'); line(19, 8, 24, 2, 'y'); set(7, 2, 'w'); set(24, 2, 'w');
  for (let y = 8; y <= 29; y++) {
    for (let x = 1; x <= 30; x++) {
      const corner = (x === 1 || x === 30) && (y === 8 || y === 29);
      if (corner) continue;
      const edge = x === 1 || x === 30 || y === 8 || y === 29;
      set(x, y, edge ? 'k' : y >= 26 ? 'd' : 'p');
    }
  }
  for (let y = 11; y <= 24; y++) for (let x = 4; x <= 23; x++) set(x, y, x === 4 || x === 23 || y === 11 || y === 24 ? 'n' : 'b');
  DOLLAR.forEach((row, j) => [...row].forEach((c, i) => {
    if (c === 'y') { set(9 + i * 2, 13 + j, 'y'); set(10 + i * 2, 13 + j, 'y'); }
  }));
  for (const y of [13, 17, 21]) { set(26, y, 'y'); set(27, y, 'y'); }   // the control knobs
  return px;
}

function crc32(buf) {
  let c = ~0;
  for (const b of buf) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); }
  return ~c >>> 0;
}

function chunk(type, data) {
  const head = Buffer.alloc(8), tail = Buffer.alloc(4), body = Buffer.concat([Buffer.from(type), data]);
  head.writeUInt32BE(data.length, 0); head.write(type, 4); tail.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([head.subarray(0, 4), body, tail]);
}

export function iconPng() {
  const px = draw(), w = SIZE * SCALE, rows = [];
  for (let y = 0; y < w; y++) {
    const row = Buffer.alloc(1 + w * 4);
    for (let x = 0; x < w; x++) {
      const c = COLORS[px[Math.floor(y / SCALE)][Math.floor(x / SCALE)]] ?? [0, 0, 0, 0];
      row.set(c, 1 + x * 4);
    }
    rows.push(row);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(w, 4); ihdr[8] = 8; ihdr[9] = 6;   // 8-bit RGBA
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
}

export const iconDataUri = () => `data:image/png;base64,${iconPng().toString('base64')}`;
