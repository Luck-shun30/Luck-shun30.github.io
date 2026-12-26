import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

/** The .bin files keep their names, so their address carries a hash of what is in them. */
const hashed = (file: string) => JSON.stringify(
  `${file}?v=${createHash('sha256').update(readFileSync(new URL(`./public/${file}`, import.meta.url))).digest('hex').slice(0, 8)}`,
);

export default defineConfig({
  define: { __AO_BIN__: hashed('ao.bin'), __STARS_BIN__: hashed('stars.bin') },
  build: { target: 'es2022', assetsInlineLimit: 0 },
});
