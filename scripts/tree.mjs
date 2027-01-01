/**
 * Reads a library checkout off disk for the checks. Never follows a link: the tree may be a
 * stranger's, and a link could point anywhere on the machine checking it.
 */
import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync, readlinkSync } from 'node:fs';
import { join } from 'node:path';
import { FILES } from '../lib/library.mjs';

const stat = (path) => lstatSync(path, { throwIfNoEntry: false });

/** A plain file's text, or null when it is missing or not a plain file. */
export const textOf = (path) => (stat(path)?.isFile() ? readFileSync(path, 'utf8') : null);

/**
 * One entry of a library folder. Only a file the folder may hold is read, and one past its
 * limit is stood in for, so it is refused without being loaded.
 */
function fileIn(dir, name, kind) {
  const full = join(dir, name);
  const found = stat(full);
  const max = Object.hasOwn(FILES[kind], name) ? FILES[kind][name] : 0;
  if (!found.isFile())
    return { path: name, bytes: Buffer.alloc(0), link: !found.isDirectory(), folder: found.isDirectory() }; // prettier-ignore
  if (!max) return { path: name, bytes: Buffer.alloc(0) };
  return { path: name, bytes: found.size > max ? Buffer.alloc(max + 1) : readFileSync(full) };
}

/** The page, setup and code page folders in a checkout, plus anything wrong with how they are laid out. */
export function readLibrary(root) {
  const folders = [];
  const errors = [];
  for (const kind of Object.keys(FILES)) {
    const dir = join(root, kind);
    const found = stat(dir);
    if (!found) continue;
    if (!found.isDirectory()) {
      errors.push(`${kind}: ${found.isSymbolicLink() ? 'is a link' : 'must be a folder'}`);
      continue;
    }
    for (const id of readdirSync(dir).sort()) {
      const full = join(dir, id);
      const entry = stat(full);
      const path = `${kind}/${id}`;
      if (entry.isDirectory())
        folders.push({ kind, id, path, files: readdirSync(full).sort().map((name) => fileIn(full, name, kind)) }); // prettier-ignore
      else errors.push(`${path}: ${entry.isSymbolicLink() ? 'is a link' : 'not inside a folder of its own'}`); // prettier-ignore
    }
  }
  return { folders, errors };
}

/** Every file and empty folder in a checkout but git's own, as path to content, for telling two checkouts apart. */
export function snapshot(root, prefix = '', out = new Map()) {
  const names = readdirSync(join(root, prefix));
  // A submodule is checked out as an empty folder, with no file to notice it by.
  if (prefix && !names.length) out.set(prefix.slice(0, -1), 'empty');
  for (const name of names) {
    if (name === '.git') continue;
    const path = `${prefix}${name}`;
    const full = join(root, path);
    const found = stat(full);
    if (found.isDirectory()) snapshot(root, `${path}/`, out);
    else if (found.isFile()) out.set(path, `file:${createHash('sha256').update(readFileSync(full)).digest('hex')}`); // prettier-ignore
    else out.set(path, `other:${found.isSymbolicLink() ? readlinkSync(full) : ''}`);
  }
  return out;
}
