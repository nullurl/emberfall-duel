// main.ts — hands Emberfall Duel in: copies game/ and screenshots/ from
// this repository to the output directory and writes dossier.json with
// the kit's buildDossier, byte for byte as the scorer rebuilds it.
import { cpSync, mkdirSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

for (const part of ['game', 'screenshots']) {
  const src = join(here, part);
  if (!existsSync(src)) throw new Error(`missing ${part}/ beside main.ts`);
  cpSync(src, join(out, part), { recursive: true });
}
mkdirSync(out, { recursive: true });
const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.'));
if (shots.length < 3 || shots.length > 4) {
  throw new Error(`screenshots/ must hold 3 or 4 images, found ${shots.length}`);
}

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(`emberfall-duel: game + screenshots copied, dossier ${dossier.length} bytes -> ${out}`);
