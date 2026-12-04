// STARLIGHT SALVAGE — hand-in program.
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json there with buildDossier from the
// kit's vendored library. Runs the same way twice: the same bytes out.
//
// Usage (outside the grader): MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier } from './vendor/makefun-game.ts';

// The gate's caps, from the competition's gate (game_max_files is 993 so
// that game/ + screenshots/ + dossier.json fit the grader's 1000-entry
// /output cap).
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function main(): void {
  // The output directory is a mount point in the grader: never remove it,
  // just make sure it exists. cpSync below overwrites the same files each
  // run, so both runs still write identical bytes.
  mkdirSync(outDir, { recursive: true });

  for (const name of ['game', 'screenshots']) {
    cpSync(join(repoRoot, name), join(outDir, name), { recursive: true });
  }

  const dossier = buildDossier(outDir, DOSSIER_CAPS);
  const dossierPath = join(outDir, 'dossier.json');
  writeFileSync(dossierPath, dossier);

  // Read the dossier back and confirm it is byte for byte what the
  // library wrote: the gate rebuilds it and compares the two.
  const written = readFileSync(dossierPath);
  if (!written.equals(dossier)) {
    throw new Error('dossier.json on disk differs from buildDossier output');
  }

  console.log(`wrote ${outDir} (dossier.json ${dossier.length} bytes)`);
}

main();
