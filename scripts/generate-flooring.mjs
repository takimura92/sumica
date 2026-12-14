// Run with Node 24. A small indexed palette keeps the repeating textures compact.
import { mkdirSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const directory = new URL('../assets/flooring/', import.meta.url);
mkdirSync(directory, { recursive: true });
const size = 512;
const wave = turns => Math.sin(2 * Math.PI * turns);

function hash(x, y) {
  let n = Math.imul(x + 57, 374761393) + Math.imul(y + 11, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
}

// Wrap the lattice in both directions before interpolation.
function noise(x, y, w, h = w) {
  const i = Math.floor(x / w), j = Math.floor(y / h);
  const sample = (a, b) => hash((a + size) % (size / w), (b + size) % (size / h));
  const mix = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t);
  const row = b => mix(sample(i, b), sample(i + 1, b), y / h - j);
  return mix(row(j), row(j + 1), x / w - i);
}

function uint(n) {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32BE(n);
  return bytes;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([uint(data.length), body, uint(crc32(body))]);
}

function texture(name, color, shade, trim = color) {
  const palette = Buffer.from(Array.from({ length: 128 }, (_, index) =>
    (index < 64 ? color : trim).map(c => Math.min(255, c + index % 64 - 40))).flat());
  const rows = Buffer.alloc(size * (size + 1));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const edge = name === 'tatami' && y % 256 < 14;
      const value = shade(x, y, hash(x, y), edge);
      rows[y * (size + 1) + x + 1] = (edge ? 64 : 0) + Math.max(0, Math.min(63, Math.round(value) + 40));
    }
  }
  writeFileSync(new URL(name + '.png', directory), Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([uint(size), uint(size), Buffer.from([8, 3, 0, 0, 0])])),
    chunk('PLTE', palette), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]));
}

texture('wood', [236, 209, 170], (x, y, grain) => {
  const board = Math.floor(y / 64);
  const end = (x + [32, 297, 166, 409, 214, 68, 355, 184][board]) % size;
  const v = y % 64;
  if (v < 2 || end < 2) return -32 + grain * 3;
  if (v === 2 || end === 2) return 14;
  const bend = y + 5 * noise(x, y, 64, 32) + 2 * wave(x / 256 + board);
  const ring = Math.hypot((end - 215) / 6, v - 32);
  const knot = board % 3 === 1 ? (wave(ring / 5) - 1) * 10 * Math.exp(-ring / 10) : 0;
  return 8 * hash(board, 4) + 7 * noise(x, bend, 128, 4) + 5 * noise(x, bend, 32, 2)
    + 3 * wave(bend / 7) + knot + grain * 2;
});

texture('tatami', [212, 216, 165], (x, y, grain, edge) => {
  if (edge) return y % 256 % 13 === 0 ? -24 : 5 * wave((x + y) / 6.4) + grain * 4;
  if (x < 3) return -34;
  return 8 * wave(x / 8) + 4 * wave(y / 4) + 6 * noise(x, y, 4, 32)
    + (y % 32 < 2 ? -10 : 0) + grain * 3 + (y < 256 ? 3 : -3);
}, [126, 149, 104]);

// Overlap softly rounded tufts on a jittered, wrapping grid.
texture('carpet', [231, 218, 198], (x, y, grain) => {
  const u = x + 2 * noise(x, y, 4);
  const v = y + 2 * noise(y, x, 4);
  let pile = -Infinity;
  for (let i = (x >> 4) - 1; i <= (x >> 4) + 1; i++) {
    for (let j = (y >> 4) - 1; j <= (y >> 4) + 1; j++) {
      const a = i & 31, b = j & 31;
      const dx = u - (16 * i + 7 + 4 * hash(a, b));
      const dy = v - (16 * j + 6 + 4 * hash(a + 32, b));
      pile = Math.max(pile, 13 + 5 * hash(a, b + 32) - 0.18 * (dx * dx + dy * dy));
    }
  }
  return pile + 6 * noise(x, y, 32) + 8 * noise(u, v, 2, 4) + grain * 6;
});

texture('vinyl', [239, 230, 213], (x, y, grain) => {
  const stone = noise(x + 14 * noise(x, y, 32), y, 64) + 0.22 * noise(x, y, 16);
  return 7 * stone - 6 * Math.exp(-Math.abs(stone) * 14) + 4 * noise(x, y, 8) + 2 * grain;
});

texture('tile', [226, 228, 227], (x, y, grain) => {
  const edge = Math.min(x % 128, y % 128);
  if (edge < 3) return -25;
  if (edge < 5) return 10;
  return 2 * hash(x >> 7, y >> 7) + grain;
});

texture('other', [229, 226, 221], (x, y, grain) => grain * 3 + 2 * noise(x, y, 2));
