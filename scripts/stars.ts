/**
 * Converts the Yale Bright Star Catalogue (public domain) to public/stars.bin.
 *   npx tsx scripts/stars.ts [path/to/bsc5.dat.gz]
 * Record, 6 bytes, brightest first: RA u16 (0..65535 = 0..24h), Dec i16
 * (±32767 = ±90°), magnitude u8 ((V + 2) * 32), B-V i8 (* 50).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const URL_ = 'http://tdc-www.harvard.edu/catalogs/bsc5.dat.gz';
const source = process.argv[2] ? readFileSync(process.argv[2]) : Buffer.from(await (await fetch(URL_)).arrayBuffer());

const stars: { ra: number; dec: number; mag: number; bv: number }[] = [];
for (const line of gunzipSync(source).toString('latin1').split('\n')) {
  const field = (from: number, to: number) => line.slice(from - 1, to).trim();
  // 14 catalogue entries are novae and the like, with no position.
  if (!field(76, 77) || !field(103, 107)) continue;
  const mag = Number(field(103, 107));
  if (mag >= 6.5) continue;
  const ra = (Number(field(76, 77)) + Number(field(78, 79)) / 60 + Number(field(80, 83)) / 3600) / 24;
  const dec = (field(84, 84) === '-' ? -1 : 1) * (Number(field(85, 86)) + Number(field(87, 88)) / 60 + Number(field(89, 90)) / 3600);
  stars.push({ ra, dec, mag, bv: Number(field(110, 114) || 0) });
}
stars.sort((a, b) => a.mag - b.mag);

const out = Buffer.alloc(stars.length * 6);
stars.forEach((s, i) => {
  out.writeUInt16LE(Math.round(s.ra * 65535), i * 6);
  out.writeInt16LE(Math.round((s.dec / 90) * 32767), i * 6 + 2);
  out.writeUInt8(Math.max(0, Math.min(255, Math.round((s.mag + 2) * 32))), i * 6 + 4);
  out.writeInt8(Math.max(-127, Math.min(127, Math.round(s.bv * 50))), i * 6 + 5);
});
writeFileSync(new URL('../public/stars.bin', import.meta.url), out);
console.log(`stars.bin: ${stars.length} stars, ${(out.length / 1024).toFixed(1)} KB`);
