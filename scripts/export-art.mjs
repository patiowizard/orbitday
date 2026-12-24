// Writes every body in src/art.ts to public/sprites/<Name>.png at 1x and one full turn
// from src/spin.ts to <Name>-spin.png, with the frames side by side. Then
// decodes each file and compares it with the source grid pixel by pixel.
// Run: node scripts/export-art.mjs (Node 22.18+; add --check to verify only)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync, inflateSync } from 'node:zlib';
import { faces, palette } from '../src/art.ts';
import { spinFrame, turnSteps } from '../src/spin.ts';

const outDir = new URL('../public/sprites/', import.meta.url);
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function toRgba(name, rows) {
  const width = rows[0].length;
  return Buffer.concat(rows.map((row, y) => {
    if (row.length !== width) throw new Error(`${name} row ${y}: ${row.length} px, expected ${width}`);
    return Buffer.from([...row].flatMap((key, x) => {
      if (key === '.') return [0, 0, 0, 0];
      const hex = palette[key];
      if (!/^#[0-9a-f]{6}$/.test(hex ?? '')) throw new Error(`${name} ${x},${y}: no color for '${key}'`);
      return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(255);
    }));
  }));
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

function encode(rgba, width, height) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8); // 8-bit RGBA, not interlaced
  const lines = [];
  for (let y = 0; y < height; y++) {
    lines.push(Buffer.from([0]), rgba.subarray(y * width * 4, (y + 1) * width * 4));
  }
  return Buffer.concat([
    signature,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(lines), { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Reads only the unfiltered RGBA files written above.
function decode(png) {
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  const raw = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)));
  const stride = width * 4 + 1;
  const lines = [];
  for (let y = 0; y < height; y++) lines.push(raw.subarray(y * stride + 1, (y + 1) * stride));
  return { width, height, rgba: Buffer.concat(lines) };
}

mkdirSync(outDir, { recursive: true });
const drawings = Object.keys(faces).flatMap((name) => {
  const turn = Array.from({ length: turnSteps(name) }, (_, step) => spinFrame(name, step));
  return [[name, turn[0]], [`${name}-spin`, turn[0].map((_, y) => turn.map((rows) => rows[y]).join(''))]];
});
for (const [name, rows] of drawings) {
  const file = new URL(`${name}.png`, outDir);
  const rgba = toRgba(name, rows);
  if (!process.argv.includes('--check')) writeFileSync(file, encode(rgba, rows[0].length, rows.length));
  const saved = decode(readFileSync(file));
  if (saved.width !== rows[0].length || saved.height !== rows.length || !saved.rgba.equals(rgba)) {
    throw new Error(`${name}.png does not match its source grid`);
  }
  console.log(`${name}: ${saved.width}x${saved.height}, all pixels match`);
}
