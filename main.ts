// Hollow Vale Tactics — entry builder.
// Copies game/ and screenshots/ into the output directory and writes
// dossier.json via the vendored make.fun helper. Node standard library
// only, no network, deterministic.

import { cpSync, mkdirSync, rmSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(outDir, { recursive: true });

for (const part of ['game', 'screenshots']) {
  const src = join(here, part);
  const dst = join(outDir, part);
  if (!existsSync(src)) throw new Error(`missing ${part}/ next to main.ts`);
  rmSync(dst, { recursive: true, force: true });
  cpSync(src, dst, { recursive: true });
}

// Fail loudly here rather than at the grader if a screenshot is missing.
const shots = readdirSync(join(outDir, 'screenshots')).filter(f => /\.(jpe?g|png)$/i.test(f));
if (shots.length === 0) throw new Error('screenshots/ is empty');
for (const shot of shots) {
  const bytes = statSync(join(outDir, 'screenshots', shot)).size;
  if (bytes > 262144) throw new Error(`screenshot ${shot} is ${bytes} bytes (max 262144)`);
}
if (!existsSync(join(outDir, 'game', 'index.html'))) throw new Error('game/index.html missing');

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`Hollow Vale Tactics: wrote game/, screenshots/ and dossier.json (${dossier.length} bytes) to ${outDir}`);
