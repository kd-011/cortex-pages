/** Rebuilds index.json from the folders: `node scripts/build-index.mjs [--root dir]`. */
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { indexText, validateFolder } from '../lib/library.mjs';
import { readLibrary } from './tree.mjs';

const { values } = parseArgs({ options: { root: { type: 'string' } } });
const root = resolve(values.root ?? fileURLToPath(new URL('..', import.meta.url)));

const { folders, errors } = readLibrary(root);
const results = folders.map((folder) => ({ folder, ...validateFolder(folder) }));
errors.push(...results.flatMap((r) => (r.ok ? [] : r.errors.map((e) => `${r.folder.path}: ${e}`))));
if (errors.length) {
  for (const e of errors) console.log(`- ${e.replace(/[\x00-\x1F\x7F\u2028\u2029]/g, '?')}`);
  process.exitCode = 1;
} else {
  writeFileSync(join(root, 'index.json'), indexText(results.map((r) => r.entry)));
  console.log(`index.json: ${results.length} folders`);
}
