// Ember Hollow — the entry program. It copies game/ and screenshots/ from this
// repository into the output directory and writes output/dossier.json with
// buildDossier from vendor/makefun-game.ts, exactly as the bounty describes.
// Node 22 standard library only; no network, no installs, no secrets.
// The copy is deterministic: directory entries are walked in sorted order, so
// two runs over the same repository write byte-identical output.
import {
  copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = resolve(import.meta.dirname);
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const GAME_DIR = join(REPO_ROOT, 'game');
const SHOTS_DIR = join(REPO_ROOT, 'screenshots');

function fail(message) {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

if (!existsSync(join(GAME_DIR, 'index.html'))) fail('game/index.html is missing.');
const shotFiles = existsSync(SHOTS_DIR)
  ? readdirSync(SHOTS_DIR).filter((name) => !name.startsWith('.')).sort()
  : [];
if (shotFiles.length < 3 || shotFiles.length > 4) {
  fail(`screenshots/ must hold 3 or 4 images, found ${shotFiles.length}.`);
}

function copyTree(srcDir, destDir) {
  mkdirSync(destDir, { recursive: true });
  const entries = readdirSync(srcDir).sort();
  for (const entry of entries) {
    const src = join(srcDir, entry);
    const dest = join(destDir, entry);
    const stat = statSync(src);
    if (stat.isDirectory()) {
      copyTree(src, dest);
    } else if (stat.isFile()) {
      copyFileSync(src, dest);
    } else {
      fail(`refusing non-regular entry: ${src}`);
    }
  }
}

copyTree(GAME_DIR, join(OUTPUT_DIR, 'game'));
copyTree(SHOTS_DIR, join(OUTPUT_DIR, 'screenshots'));

const dossier = buildDossier(OUTPUT_DIR, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);

console.log(`Ember Hollow entry written to ${OUTPUT_DIR} (${dossier.length} byte dossier, ${shotFiles.length} screenshots).`);
