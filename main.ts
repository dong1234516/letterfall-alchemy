// Letterfall Alchemy — entry program (Node 22, standard library only).
//
// What this program does, in three steps:
//   1. Copy this repository's game/ folder (the playable static game) into
//      the output directory the grader hands us.
//   2. Copy screenshots/ the same way (the cover is the first by name).
//   3. Ask the vendored make.fun library to summarise both folders into
//      dossier.json, the summary the judge reads. If the library refuses
//      (a file over a cap, a missing index.html, a bad screenshot), print
//      why and exit non-zero so the problem is visible before submitting.
//
// Local run (the grader's /output is replaced by a local folder):
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

// Where the game lives (this file's folder) and where it must go.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer itself uses: the text budget shapes dossier.json,
// the rest only refuse entries the scorer would refuse anyway.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function shipFolder(name) {
  const from = join(repoRoot, name);
  const to = join(outputDir, name);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
shipFolder('game');
shipFolder('screenshots');

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  console.log('Letterfall Alchemy packed: game/, screenshots/ and dossier.json written.');
} catch (err) {
  if (err instanceof DossierError) {
    // The library stops at its first refusal; its message names the cap
    // and the file, which is everything needed to fix the entry locally.
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
