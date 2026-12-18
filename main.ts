// LANTERNFALL hand-in program: copies game/ and screenshots/ from this
// repository into the output directory and writes dossier.json there with
// the kit library, exactly as the bounty asks. Deterministic: entries are
// walked in sorted order and nothing time-based is written.
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyTree(fromDir: string, toDir: string): void {
  mkdirSync(toDir, { recursive: true });
  const names = readdirSync(fromDir, { withFileTypes: true })
    .map((entry) => entry.name)
    .sort();
  for (const name of names) {
    const from = join(fromDir, name);
    const to = join(toDir, name);
    const entry = readdirSync(fromDir, { withFileTypes: true }).find((e) => e.name === name);
    if (entry && entry.isDirectory()) {
      copyTree(from, to);
    } else {
      copyFileSync(from, to);
    }
  }
}

for (const part of ['game', 'screenshots']) {
  const target = join(outDir, part);
  if (existsSync(target)) rmSync(target, { recursive: true, force: true });
  copyTree(join(repoDir, part), target);
}

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`lanternfall: game/ + screenshots/ copied to ${outDir}, dossier.json ${dossier.length} bytes`);
