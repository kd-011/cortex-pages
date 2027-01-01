/**
 * Every check on the library: `node scripts/check.mjs [--root dir] [--base dir] [--submission]`.
 * `--base` is the checkout the change is measured against. `--submission` is for a stranger's pull
 * request: one that touches a page may touch nothing else. It reads the tree and never runs any of it.
 */
import { lstatSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { FILES, hashFiles, indexText, newerVersion, validateFolder } from '../lib/library.mjs';
import { compareValidator } from './check-validator.mjs';
import { readLibrary, snapshot, textOf } from './tree.mjs';

const { values } = parseArgs({
  options: { root: { type: 'string' }, base: { type: 'string' }, submission: { type: 'boolean' } },
});
const root = resolve(values.root ?? fileURLToPath(new URL('..', import.meta.url)));
const base = values.base && resolve(values.base);
if (values.submission && !base) throw new Error('--submission needs --base');

const problems = [];
const kinds = Object.keys(FILES);

/** retired.json: ids withdrawn for good, as `pages/id`, `setups/id` or `code/id`. */
function retiredIn(dir) {
  const path = join(dir, 'retired.json');
  if (!lstatSync(path, { throwIfNoEntry: false })) return [];
  try {
    const list = JSON.parse(textOf(path));
    if (Array.isArray(list) && list.every((p) => typeof p === 'string' && /^(?:pages|setups|code)\/[a-z][a-z0-9-]{1,39}$/.test(p))) return list; // prettier-ignore
  } catch {
    // Reported below with every other wrong shape.
  }
  problems.push('retired.json: must be a list of "pages/id", "setups/id" or "code/id"');
  return [];
}

const library = readLibrary(root);
problems.push(...library.errors);
const retired = retiredIn(root);
const entries = [];
for (const folder of library.folders) {
  const out = validateFolder(folder);
  if (out.ok) entries.push(out.entry);
  else problems.push(...out.errors.map((e) => `${folder.path}: ${e}`));
  if (retired.includes(folder.path)) problems.push(`${folder.path}: this id is retired`);
}
const pages = new Set(library.folders.filter((f) => f.kind === 'pages').map((f) => f.id));
for (const setup of entries.filter((e) => e.path.startsWith('setups/')))
  if (!setup.pages.every((id) => pages.has(id))) problems.push(`${setup.path}: names a page the library does not have`); // prettier-ignore
// One id means one page for good: Cortex hides a code page whose id a described page has.
const used = new Set([...library.folders.map((f) => f.path), ...retired]);
for (const { kind, id, path } of library.folders) {
  if (kind === 'code' && used.has(`pages/${id}`)) problems.push(`${path}: a described page has or had this id`); // prettier-ignore
  if (kind === 'pages' && used.has(`code/${id}`)) problems.push(`${path}: a code page has or had this id`); // prettier-ignore
}
// An index can only be built from folders that all pass.
if (entries.length === library.folders.length && textOf(join(root, 'index.json')) !== indexText(entries))
  problems.push('index.json: stale, run `node scripts/build-index.mjs`');

/** The file of each kind of folder that states its version. */
const CARDS = { pages: 'page.json', setups: 'setup.json', code: 'code.json' };

/** The version a published folder states, or null when its card cannot be read. */
function versionOf(folder) {
  try {
    return JSON.parse(folder.files.find((f) => f.path === CARDS[folder.kind]).bytes.toString('utf8')).version;
  } catch {
    return null;
  }
}

if (base) {
  const now = new Map(library.folders.map((f) => [f.path, f]));
  for (const was of readLibrary(base).folders) {
    const is = now.get(was.path);
    if (!is) {
      if (!retired.includes(was.path)) problems.push(`${was.path}: a published id cannot change or be removed (retire it in retired.json)`); // prettier-ignore
    } else if (hashFiles(is.files) !== hashFiles(was.files) && !newerVersion(versionOf(is), versionOf(was))) // prettier-ignore
      problems.push(`${was.path}: changed without a higher version`);
  }
  if (retiredIn(base).some((p) => !retired.includes(p))) problems.push('retired.json: an id stays retired'); // prettier-ignore
}

if (values.submission) {
  const [before, after] = [snapshot(base), snapshot(root)];
  const changed = [...new Set([...before.keys(), ...after.keys()])].filter((p) => before.get(p) !== after.get(p)); // prettier-ignore
  const inKind = (p) => kinds.includes(p.split('/')[0]);
  if (changed.some(inKind))
    for (const path of changed)
      if (!(inKind(path) && path.split('/').length > 2) && path !== 'index.json')
        problems.push(`${path}: outside the page's own folder; send that change on its own`);
}

// A leading "- " and no control characters: a file name must not become a GitHub workflow command.
const line = (p) => p.replace(/[\x00-\x1F\x7F\u2028\u2029]/g, '?');
for (const p of problems) console.log(`- ${line(p)}`);
console.log(problems.length ? `${problems.length} problem(s)` : `ok: ${entries.length} folders`);
// Only a maintainer has Cortex beside this repo, so for them this is a note and not a failure.
if (!values.submission) {
  const differs = compareValidator();
  if (differs?.length) console.log(`note: ${differs.join(', ')} differs from Cortex's copy, see scripts/check-validator.mjs`); // prettier-ignore
}
process.exitCode = problems.length ? 1 : 0;
