// Ember Lantern — The Sunken Maze: make.fun hand-in program.
// Node 22, standard library only, no build step and no network.
// It copies this repository's game/ and screenshots/ into the output
// directory (/output in the grader, MAKEFUN_OUTPUT_DIR elsewhere) and
// writes dossier.json with the kit's vendored buildDossier, so the judge
// reads exactly the screenshots and source that were handed in.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally: node serve.ts   (then open http://localhost:8080)

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps: 3-4 screenshots of at most 256 KiB, game/ at most 993
// entries and 48 MiB, paths at most 1000 bytes, dossier text capped so the
// whole dossier stays under 1.5 MiB. Only text_max_bytes shapes the bytes.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}
writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));

// The grader may read /output as another user, and copied modes depend on
// the repository and umask, so set every child explicitly: files 0644,
// directories 0755. The output directory itself belongs to the grader, so
// start below it and treat each chmod as best-effort.
function fixModes(path: string): void {
  try {
    if (statSync(path).isDirectory()) {
      chmodSync(path, 0o755);
      for (const name of readdirSync(path)) fixModes(join(path, name));
    } else {
      chmodSync(path, 0o644);
    }
  } catch {
    // A mode we cannot set must not fail an otherwise complete hand-in.
  }
}
for (const name of readdirSync(out)) fixModes(join(out, name));
console.log('Ember Lantern handed in: game/, screenshots/ and dossier.json written.');
