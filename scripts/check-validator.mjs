/**
 * Reports whether lib/pageFile.mjs and lib/library.mjs are still the same as Cortex's own:
 * `node scripts/check-validator.mjs [cortex dir]`, else $CORTEX_DIR, else ../cortex.
 * Exits 0 when they match, 1 when they differ, 2 when there is no Cortex to compare with.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
// Each copied file here, and its name in Cortex.
const COPIES = { 'pageFile.mjs': 'pageFile.mjs', 'pageFile.d.mts': 'pageFile.d.mts', 'library.mjs': 'pageLibraryCheck.mjs' }; // prettier-ignore

/** The copied files that differ from Cortex's, or null when Cortex's cannot be read. */
export function compareValidator(cortex = process.env.CORTEX_DIR ?? resolve(ROOT, '../cortex')) {
  try {
    return Object.keys(COPIES).filter((name) => !readFileSync(join(ROOT, 'lib', name)).equals(readFileSync(join(cortex, 'apps/web/lib/pages', COPIES[name])))); // prettier-ignore
  } catch {
    return null;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const differs = compareValidator(process.argv[2]);
  if (!differs) console.log('Cortex not found: pass its folder, or set CORTEX_DIR');
  else if (differs.length) for (const name of differs) console.log(`${name} differs: copy it again from apps/web/lib/pages/${COPIES[name]} in Cortex, then run the tests`); // prettier-ignore
  else console.log('the validator matches Cortex');
  process.exitCode = differs ? Number(differs.length > 0) : 2;
}
