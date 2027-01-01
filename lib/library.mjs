/**
 * The check of one library folder (a page, a starter setup or the card of a page that runs code)
 * and of the index that lists them (docs/ARCHITECTURE.md). Everything here is untrusted text from strangers: anything not listed is
 * refused, and an error names the file and the rule but never repeats a secret, because errors
 * reach public logs. Pure: files arrive in memory. The page file itself is judged by pageFile.mjs,
 * a copy of Cortex's own check, which is never edited here.
 */
import { createHash } from 'node:crypto';
import { allBlocks, fieldProblem, isImageData, pageAccess, settingProblem, validatePage } from './pageFile.mjs'; // prettier-ignore

/** The format version index.json and setup.json state in `format`. */
export const LIBRARY_FORMAT = 1;

const KB = 1024;
/** What each kind of folder holds, all of it required, with the largest each file may be. */
export const FILES = {
  pages: {
    'page.json': 96 * KB,
    'listing.json': 4 * KB,
    'sample.json': 64 * KB,
    'preview-phone.png': 512 * KB,
    'preview-desktop.png': 512 * KB,
  },
  setups: { 'setup.json': 16 * KB },
  // A page that runs code is a card naming its source: the code itself never enters the library.
  code: { 'code.json': 16 * KB },
};
/** What one folder of each kind is called in a message. */
const NOUNS = { pages: 'page', setups: 'setup', code: 'code page' };
/** The screen each preview is a picture of. */
const PREVIEWS = { 'preview-phone.png': [390, 844], 'preview-desktop.png': [1440, 900] };
// Picture data only. Anything else in a PNG (text, EXIF, time) could carry something personal.
const PNG_CHUNKS = ['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'sBIT', 'bKGD', 'pHYs']; // prettier-ignore

const ID = /^[a-z][a-z0-9-]{1,39}$/;
const VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;
const CATEGORY = /^[a-z][a-z-]{1,23}$/;
// A code page's id is its extension's, which names a folder and its tables, so it holds no hyphen.
const CODE_ID = /^[a-z][a-z0-9]{1,23}$/;
// A public GitHub repository and one whole commit: what is cloned is what was reviewed.
const REPO = /^https:\/\/github\.com\/[A-Za-z0-9][A-Za-z0-9-]{0,38}\/(?!\.)(?![A-Za-z0-9._-]*\.git$)[A-Za-z0-9._-]{1,100}$/; // prettier-ignore
const COMMIT = /^[0-9a-f]{40}$/;
const ICON = /^[a-z][a-z0-9-]{1,39}$/;

/**
 * Secrets by their own shape. Every repeat is bounded or anchored on a fixed start, so a hostile
 * file cannot make a pattern run for minutes.
 */
const SECRETS = [
  /-----BEGIN [A-Z ]{0,30}PRIVATE KEY-----/,
  /\bsk-[A-Za-z0-9_-]{20,}/,
  /\b(?:sk|rk)_live_[A-Za-z0-9]{16,}/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}/,
  /\bgithub_pat_[A-Za-z0-9_]{40,}/,
  /\bglpat-[A-Za-z0-9_-]{20,}/,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/,
  /\bAIza[0-9A-Za-z_-]{35}/,
  /\bxox[abeoprs]-[A-Za-z0-9-]{10,}/,
  /\bnpm_[A-Za-z0-9]{36}/,
  /\bhf_[A-Za-z0-9]{30,}/,
  /\b\d{8,10}:AA[A-Za-z0-9_-]{32,}/,
  /\beyJ[A-Za-z0-9_-]{8,4000}\.eyJ[A-Za-z0-9_-]{8,4000}\.[A-Za-z0-9_-]{5}/,
  /\bBearer\s{1,4}(?=[A-Za-z._+/=-]{0,200}\d)[A-Za-z0-9._+/=-]{20}/,
  /:\/\/[^\s/:@'"<>${}]{1,100}:[^\s/@'"<>${}]{1,200}@/,
];
// `API_KEY=...`, `token: "..."`: a secret-named thing given a value.
const ASSIGNED = /(?:api[_-]?key|secret|token|passw(?:or)?d|credential|access[_-]?key|private[_-]?key)[A-Za-z0-9_-]{0,20}["']?[ \t]{0,4}[:=][ \t]{0,4}["']?([A-Za-z0-9_+/=.-]{12,})/gi; // prettier-ignore
// Values that stand in for one, or are a path or a code reference rather than a value.
const PLACEHOLDER = /^(?:your|my|example|changeme|placeholder|redacted|replace|insert|xxx|[./])|x{6}|^[A-Za-z_]+(?:\.[A-Za-z0-9_]+)+$/i; // prettier-ignore
const EMAIL = /[A-Za-z0-9._%+-]{1,64}@(?:[A-Za-z0-9-]{1,63}\.){1,8}[A-Za-z]{2,24}/g;
// Addresses reserved for examples.
const EMAIL_FINE = /[@.](?:example\.(?:com|org|net)|example|test|invalid|localhost)$|^(?:noreply|no-reply)@/i; // prettier-ignore
const HOME_PATH = /(?:(?<![A-Za-z0-9._~-])\/(?:home|Users)\/|[A-Za-z]:\\{1,2}Users\\{1,2})([A-Za-z0-9._-]{1,64})/g; // prettier-ignore
const HOME_FINE = /^(?:user|you|username|name|me)$/i;
const PRIVATE_ADDRESS = [
  /(?<![\d.])(?:10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01])|169\.254|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7]))(?:\.\d{1,3}){2}(?!\.?\d)/, // prettier-ignore
  /\bf[cd][0-9a-f]{2}:[0-9a-f]{0,4}:[0-9a-f:]{1,30}/i,
  /[a-z0-9-]{1,63}\.(?:ts\.net|home\.arpa)\b/i,
  /(?::\/\/|@)(?:[a-z0-9-]{1,63}\.){1,6}(?:local|lan|internal)\b(?![.-])/i,
  /\b[a-z0-9-]{1,63}\.(?:local|lan|internal):\d{1,5}/i,
];
// Characters a reader cannot see, and control characters.
const INVISIBLE = /[\x00-\x08\x0B-\x1F\x7F\u0085\u00AD\u200B\u200C\u200E\u200F\u2028-\u202E\u2060-\u2064\u2066-\u2069\uFEFF\u{E0000}-\u{E007F}]/u; // prettier-ignore

/** True when a 13 to 19 digit run starting like a payment card passes the card checksum. */
function cardNumber(text) {
  for (const match of text.matchAll(/\b\d(?:[ -]?\d){12,18}\b/g)) {
    const digits = match[0].replace(/[ -]/g, '');
    if (!/^[3-6]/.test(digits)) continue;
    let sum = 0;
    for (let i = 0; i < digits.length; i++) {
      const d = Number(digits[digits.length - 1 - i]) * (i % 2 ? 2 : 1);
      sum += d > 9 ? d - 9 : d;
    }
    if (sum % 10 === 0) return match.index;
  }
  return -1;
}

/** What must not be published, as [what it is, where it first appears]. */
function findings(text) {
  const out = [];
  const add = (what, at) => at >= 0 && out.push([what, at]);
  const first = (patterns) => Math.min(...patterns.map((p) => p.exec(text)?.index ?? Infinity));
  const match = (regex, keep) => [...text.matchAll(regex)].find(keep)?.index ?? -1;
  const secret = Math.min(
    first(SECRETS),
    [...text.matchAll(ASSIGNED)].find((m) => /\d/.test(m[1]) && /[a-z]/i.test(m[1]) && !PLACEHOLDER.test(m[1]))?.index ?? Infinity // prettier-ignore
  );
  if (secret !== Infinity) add('looks like a secret', secret);
  add('looks like a card number', cardNumber(text));
  add('holds an email address', match(EMAIL, (m) => !EMAIL_FINE.test(m[0])));
  add('holds a home path', match(HOME_PATH, (m) => !HOME_FINE.test(m[1])));
  const address = first(PRIVATE_ADDRESS);
  if (address !== Infinity) add('holds a private address', address);
  add('holds invisible or control characters (use LF line endings)', text.search(INVISIBLE));
  return out;
}

/** True for a plain `{...}` object. */
const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
/** True for one line of real text within its length. */
const isLine = (v, max) => typeof v === 'string' && v.trim() !== '' && v.length <= max && !/[\n\t]/.test(v); // prettier-ignore
/** A name from a file as it may be printed: nothing that could start a new log line. */
const printable = (v) => v.replace(/[^\x20-\x7E]/g, '?').slice(0, 80);
/** The sorted form of a list: by code unit, the same on every machine. */
const by = (key) => (a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0);

/** The sha256 over a folder's files (path, length, bytes), in path order. */
export function hashFiles(files) {
  const hash = createHash('sha256');
  for (const f of [...files].sort(by('path'))) hash.update(`${f.path}\0${f.bytes.length}\0`).update(f.bytes); // prettier-ignore
  return `sha256:${hash.digest('hex')}`;
}

/** True when version `a` is higher than version `b`. */
export function newerVersion(a, b) {
  if (!VERSION.test(a) || !VERSION.test(b)) return false;
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  const i = x.findIndex((n, j) => n !== y[j]);
  return i >= 0 && x[i] > y[i];
}

/**
 * The text of index.json for these entries: sorted and with no time in it, so stale ones differ.
 * Code pages have a list of their own, left out while there are none, so a reader that knows only
 * pages never takes one for a described page.
 */
export function indexText(entries) {
  const list = (kind) => entries.filter((e) => e.path.startsWith(`${kind}/`)).sort(by('id'));
  const code = list('code');
  return `${JSON.stringify({ format: LIBRARY_FORMAT, pages: list('pages'), setups: list('setups'), ...(code.length ? { code } : {}) }, null, 2)}\n`; // prettier-ignore
}

/** Why this is not a preview of the right screen, or null. */
function pictureProblem(bytes, [width, height]) {
  const notPng = 'not a PNG';
  if (bytes.length < 45 || bytes.toString('latin1', 0, 8) !== '\x89PNG\r\n\x1a\n') return notPng;
  if (bytes.toString('latin1', 12, 16) !== 'IHDR') return notPng;
  if (bytes.readUInt32BE(16) !== width || bytes.readUInt32BE(20) !== height) return `must be ${width}x${height}`; // prettier-ignore
  for (let at = 8; at + 12 <= bytes.length; ) {
    const type = bytes.toString('latin1', at + 4, at + 8);
    if (!PNG_CHUNKS.includes(type)) return 'carries metadata or animation; save it as a plain PNG';
    at += 12 + bytes.readUInt32BE(at);
    // Nothing may follow the end: it would be published unread.
    if (type === 'IEND') return at === bytes.length ? null : notPng;
  }
  return notPng;
}

/** A JSON file's value, or nothing when it may not be read; what is wrong goes to `fail`. */
function parse(name, bytes, fail) {
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return void fail(`${name}: not UTF-8 text`);
  }
  const raw = findings(text);
  for (const [what, at] of raw) fail(`${name}: ${what} (line ${text.slice(0, at).split('\n').length})`); // prettier-ignore
  if (raw.length) return;
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    // The parser's own message quotes the file, so it is not passed on.
    return void fail(`${name}: not valid JSON`);
  }
  // Again on the decoded text: a \u escape must not hide anything.
  let decoded;
  try {
    decoded = findings(JSON.stringify(value, null, 2));
  } catch {
    return void fail(`${name}: nested too deeply`);
  }
  for (const [what] of decoded) fail(`${name}: ${what}`);
  return decoded.length ? undefined : value;
}

/** Refuses any property the format does not have. */
function only(value, at, allowed, fail) {
  for (const key of Object.keys(value))
    if (!allowed.includes(key)) fail(`${at}${printable(key)}: not part of the format`);
}

/** The sample data a preview is drawn from: invented, and fitting the page it belongs to. */
function checkSample(sample, page, fail) {
  if (!isObject(sample)) return fail('sample.json: must be an object');
  only(sample, 'sample.json: ', ['invented', 'settings', 'sources'], fail);
  if (sample.invented !== true) fail('sample.json: invented: must be true, and the data made up');

  const settings = new Map((page.settings ?? []).map((s) => [s.id, s]));
  if (sample.settings !== undefined && !isObject(sample.settings)) fail('sample.json: settings: must be an object'); // prettier-ignore
  else
    for (const [id, value] of Object.entries(sample.settings ?? {})) {
      const setting = settings.get(id);
      const problem = setting ? settingProblem(setting, value) : 'the page has no such setting';
      if (problem) fail(`sample.json: settings.${printable(id)}: ${problem}`);
    }

  if (!isObject(sample.sources)) return fail('sample.json: sources: must be an object');
  const sources = new Map((page.sources ?? []).map((s) => [s.id, s]));
  const fields = new Map((page.fields ?? []).map((f) => [f.id, f]));
  const blocks = allBlocks(page.blocks);
  for (const id of Object.keys(sample.sources))
    if (!sources.has(id)) fail(`sample.json: sources.${printable(id)}: the page has no such source`); // prettier-ignore
  for (const [id, source] of sources) {
    const at = `sample.json: sources.${id}`;
    if (!Object.hasOwn(sample.sources, id)) {
      fail(`${at}: missing`);
      continue;
    }
    const rows = sample.sources[id];
    if (!Array.isArray(rows) || rows.length > 200 || !rows.every(isObject)) {
      fail(`${at}: must be a list of at most 200 rows`);
      continue;
    }
    const pictures = blocks.filter((b) => b.source === id && b.image).map((b) => b.image);
    rows.forEach((row, i) => {
      if (source.kind !== 'entries') {
        for (const name of pictures)
          if (row[name] !== undefined && !isImageData(row[name]))
            fail(`${at}[${i}].${name}: a sample picture is held as data, never as an address`);
        return;
      }
      for (const [name, value] of Object.entries(row)) {
        const field = fields.get(name);
        const problem = field ? fieldProblem(field, value) : 'no such field';
        if (problem && name !== '_created' && name !== '_updated') fail(`${at}[${i}].${printable(name)}: ${problem}`); // prettier-ignore
      }
      for (const field of fields.values())
        if (field.required && row[field.id] === undefined) fail(`${at}[${i}].${field.id}: is required`); // prettier-ignore
    });
  }
}

/** A page folder's index entry, less its path and hash. */
function checkPage(id, json, fail) {
  const listing = json.get('listing.json');
  if (listing !== undefined) {
    if (!isObject(listing)) fail('listing.json: must be an object');
    else {
      only(listing, 'listing.json: ', ['category'], fail);
      if (typeof listing.category !== 'string' || !CATEGORY.test(listing.category))
        fail('listing.json: category: one lowercase word, hyphens allowed');
    }
  }
  if (!json.has('page.json')) return;
  const checked = validatePage(json.get('page.json'));
  if (!checked.ok) return void checked.errors.forEach((e) => fail(`page.json: ${e.replace(/[^\x20-\x7E]/g, '?')}`)); // prettier-ignore
  const { page } = checked;
  if (page.id !== id) fail('page.json: id: must be the folder name');
  if (!page.description) fail('page.json: description: a library page needs one');
  if (json.has('sample.json')) checkSample(json.get('sample.json'), page, fail);
  return {
    name: page.name,
    icon: page.icon,
    summary: page.description,
    category: listing?.category,
    kind: 'described',
    author: page.author,
    version: page.version,
    change: page.change,
    access: pageAccess(page),
  };
}

/** A starter setup's index entry, less its path and hash. It names pages and carries no data. */
function checkSetup(id, json, fail) {
  if (!json.has('setup.json')) return;
  const setup = json.get('setup.json');
  if (!isObject(setup)) return void fail('setup.json: must be an object');
  const bad = (what) => fail(`setup.json: ${what}`);
  only(setup, 'setup.json: ', ['format', 'id', 'name', 'summary', 'author', 'version', 'change', 'pages'], fail); // prettier-ignore
  if (setup.format !== LIBRARY_FORMAT) bad(`format: must be ${LIBRARY_FORMAT}`);
  if (setup.id !== id) bad('id: must be the folder name');
  for (const [key, max] of [['name', 40], ['summary', 140], ['author', 60], ['change', 200]]) // prettier-ignore
    if (!isLine(setup[key], max)) bad(`${key}: one line of 1 to ${max} characters`);
  if (typeof setup.version !== 'string' || !VERSION.test(setup.version)) bad('version: three numbers, such as 1.0.0'); // prettier-ignore
  const { pages } = setup;
  const ids = Array.isArray(pages) && pages.length >= 1 && pages.length <= 40 && pages.every((p) => typeof p === 'string' && ID.test(p)) && new Set(pages).size === pages.length; // prettier-ignore
  if (!ids) bad('pages: 1 to 40 different page ids');
  return { name: setup.name, summary: setup.summary, author: setup.author, version: setup.version, change: setup.change, pages }; // prettier-ignore
}

/**
 * A code page's index entry, less its path and hash: words to show, and the repository and commit
 * its code is installed from. What that code does is not judged here; a person decides to trust it.
 */
function checkCode(id, json, fail) {
  if (!json.has('code.json')) return;
  const card = json.get('code.json');
  if (!isObject(card)) return void fail('code.json: must be an object');
  const bad = (what) => fail(`code.json: ${what}`);
  only(card, 'code.json: ', ['format', 'id', 'name', 'icon', 'summary', 'category', 'author', 'version', 'change', 'repo', 'commit'], fail); // prettier-ignore
  if (card.format !== LIBRARY_FORMAT) bad(`format: must be ${LIBRARY_FORMAT}`);
  if (card.id !== id) bad('id: must be the folder name');
  if (!CODE_ID.test(id)) bad("id: the extension's id, 2 to 24 lowercase letters and digits");
  for (const [key, max] of [['name', 24], ['summary', 140], ['author', 60], ['change', 200]]) // prettier-ignore
    if (!isLine(card[key], max)) bad(`${key}: one line of 1 to ${max} characters`);
  /** A field that must be text of one shape. */
  const shaped = (key, shape, rule) => (typeof card[key] === 'string' && shape.test(card[key])) || bad(`${key}: ${rule}`); // prettier-ignore
  shaped('icon', ICON, 'an icon name');
  shaped('category', CATEGORY, 'one lowercase word, hyphens allowed');
  shaped('version', VERSION, 'three numbers, such as 1.0.0');
  shaped('repo', REPO, 'a GitHub repository as https://github.com/owner/name');
  shaped('commit', COMMIT, 'a full commit hash, 40 characters');
  const { name, icon, summary, category, author, version, change, repo, commit } = card;
  return { name, icon, summary, category, kind: 'code', author, version, change, repo, commit };
}

/** The check of each kind of folder. */
const CHECKS = { pages: checkPage, setups: checkSetup, code: checkCode };

/**
 * Checks one folder. `files` is everything in it as `{ path, bytes, link?, folder? }`. Answers
 * `{ ok: true, entry }`, the folder's line in index.json, or `{ ok: false, errors }`. Never throws.
 */
export function validateFolder({ kind, id, files }) {
  const errors = [];
  const fail = (message) => void errors.push(message);
  const noun = NOUNS[kind];
  try {
    if (!ID.test(id)) fail('folder name: 2 to 40 lowercase letters, digits and hyphens, a letter first'); // prettier-ignore
    const json = new Map();
    for (const f of files) {
      if (findings(f.path).length) {
        fail(`a file name: not part of a ${noun}, and not one to repeat`);
        continue;
      }
      const name = printable(f.path);
      const max = Object.hasOwn(FILES[kind], f.path) ? FILES[kind][f.path] : 0;
      if (f.link) fail(`${name}: is a link`);
      else if (!max || f.folder) fail(`${name}: not part of a ${noun}`);
      else if (f.bytes.length > max) fail(`${name}: over ${max / KB} KB`);
      else if (PREVIEWS[f.path]) {
        const problem = pictureProblem(f.bytes, PREVIEWS[f.path]);
        if (problem) fail(`${name}: ${problem}`);
      } else {
        const value = parse(name, f.bytes, fail);
        if (value !== undefined) json.set(f.path, value);
      }
    }
    for (const name of Object.keys(FILES[kind]))
      if (!files.some((f) => f.path === name)) fail(`${name}: missing`);
    const card = CHECKS[kind](id, json, fail);
    if (errors.length || !card) return { ok: false, errors: errors.length ? errors : [`${noun}: could not be checked`] }; // prettier-ignore
    const names = files.map((f) => f.path).sort();
    return { ok: true, entry: { id, path: `${kind}/${id}`, ...card, hash: hashFiles(files), files: names } }; // prettier-ignore
  } catch {
    // The backstop for a shape nothing above foresaw: refused, like any other bad folder.
    return { ok: false, errors: [...errors, `${noun}: could not be checked`] };
  }
}
