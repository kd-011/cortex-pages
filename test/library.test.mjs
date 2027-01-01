/**
 * Acceptance tests for the page library: the folder checks, the index, the change rules, the
 * validator copy and the workflow. Fake secrets are joined at run time so none is ever committed.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'; // prettier-ignore
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { hashFiles, indexText, validateFolder } from '../lib/library.mjs';
import { readLibrary } from '../scripts/tree.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SAMPLES = join(ROOT, 'test/samples');
const PAGE = 'pages/packing-list';

const file = (path, text) => ({ path, bytes: Buffer.from(text) });
const json = (path, value) => file(path, `${JSON.stringify(value, null, 2)}\n`);
const sampleText = (name) => readFileSync(join(SAMPLES, PAGE, name));
const read = (name) => JSON.parse(sampleText(name).toString('utf8'));
const png = (name) => ({ path: name, bytes: sampleText(name) });

/** The sample page's files, with any part replaced. */
function page({ card = {}, listing, sample } = {}) {
  return [
    json('page.json', { ...read('page.json'), ...card }),
    json('listing.json', listing ?? read('listing.json')),
    json('sample.json', sample ?? read('sample.json')),
    png('preview-phone.png'),
    png('preview-desktop.png'),
  ];
}
const without = (files, path) => files.filter((f) => f.path !== path);
const swap = (files, next) => [...without(files, next.path), next];
const check = (files, id = 'packing-list', kind = 'pages') => validateFolder({ kind, id, files });
const errorsOf = (files, id, kind) => {
  const out = check(files, id, kind);
  assert.equal(out.ok, false, 'expected the folder to be refused');
  return out.errors.join('\n');
};
const setupCard = (extra = {}) => ({
  ...JSON.parse(readFileSync(join(SAMPLES, 'setups/travel/setup.json'), 'utf8')),
  ...extra,
});
const setupErrors = (extra) => errorsOf([json('setup.json', setupCard(extra))], 'travel', 'setups');

/** The card of a made-up page that runs code. None is ever published from here. */
const codeCard = (over = {}) => ({
  format: 1,
  id: 'tidepool',
  name: 'Tide pool',
  icon: 'chart',
  summary: 'Tides for the beaches you follow.',
  category: 'daily',
  author: 'you',
  version: '1.0.0',
  change: 'First version',
  repo: 'https://github.com/example/tidepool',
  commit: 'a1'.repeat(20),
  ...over,
});
const codeErrors = (over, id = 'tidepool') => errorsOf([json('code.json', codeCard(over))], id, 'code');

/** A page that reads one public address, for the host and sample rules. */
const remote = (over = {}) => ({
  hosts: ['api.example.com'],
  fields: undefined,
  actions: undefined,
  sources: [{ id: 'now', kind: 'http', url: 'https://api.example.com/v1', rows: 'days' }],
  blocks: [{ type: 'cards', source: 'now', title: 'day', image: 'art' }],
  ...over,
});
const remoteSample = (rows = [{ day: 'Monday' }]) => ({ invented: true, sources: { now: rows } });

/** A PNG with one extra chunk before the end, to show metadata is refused. */
function withChunk(bytes, type, data) {
  const chunk = Buffer.concat([Buffer.alloc(4), Buffer.from(type), Buffer.from(data), Buffer.alloc(4)]); // prettier-ignore
  chunk.writeUInt32BE(Buffer.byteLength(data), 0);
  return Buffer.concat([bytes.subarray(0, -12), chunk, bytes.subarray(-12)]);
}

describe('a folder', () => {
  test('the sample page passes, and its entry says what it uses', () => {
    const out = check(page());
    assert.deepEqual(out.ok ? [] : out.errors, []);
    assert.deepEqual(Object.keys(out.entry), ['id', 'path', 'name', 'icon', 'summary', 'category', 'kind', 'author', 'version', 'change', 'access', 'hash', 'files']); // prettier-ignore
    assert.equal(out.entry.summary, read('page.json').description);
    assert.equal(out.entry.category, 'daily');
    assert.equal(out.entry.kind, 'described');
    assert.deepEqual(out.entry.access, { reads: [], hosts: [], sends: [], actions: [] });
    assert.match(out.entry.hash, /^sha256:[0-9a-f]{64}$/);
  });

  test('the entry lists the data, hosts and typed values a page uses', () => {
    const card = remote({
      settings: [{ id: 'town', label: 'Town', type: 'text', sendsTo: 'api.example.com' }],
      sources: [
        { id: 'now', kind: 'http', url: 'https://api.example.com/v1?q={town}' },
        { id: 'jobs', kind: 'cortex', query: 'jobs' },
      ],
    });
    const out = check(page({ card, sample: { invented: true, sources: { now: [], jobs: [] } } }));
    assert.deepEqual(out.errors ?? [], []);
    assert.deepEqual(out.entry.access, { reads: ['cortex:jobs'], hosts: ['api.example.com'], sends: ['town@api.example.com'], actions: [] }); // prettier-ignore
  });

  test('the sample setup passes', () => {
    const out = check([json('setup.json', setupCard())], 'travel', 'setups');
    assert.deepEqual(out.ok ? [] : out.errors, []);
    assert.deepEqual(out.entry.pages, ['packing-list']);
    assert.equal(out.entry.path, 'setups/travel');
  });

  test('a code page is a card naming its repository and commit', () => {
    const out = check([json('code.json', codeCard())], 'tidepool', 'code');
    assert.deepEqual(out.ok ? [] : out.errors, []);
    assert.deepEqual(Object.keys(out.entry), ['id', 'path', 'name', 'icon', 'summary', 'category', 'kind', 'author', 'version', 'change', 'repo', 'commit', 'hash', 'files']); // prettier-ignore
    assert.equal(out.entry.path, 'code/tidepool');
    assert.equal(out.entry.kind, 'code');
    assert.equal(out.entry.repo, 'https://github.com/example/tidepool');
    assert.equal(out.entry.commit, 'a1'.repeat(20));
  });

  test('the hash follows the content, not the order files are read in', () => {
    const files = page();
    assert.equal(hashFiles(files), hashFiles([...files].reverse()));
    assert.notEqual(hashFiles(files), hashFiles(page({ card: { change: 'Other' } })));
    assert.ok(indexText([check(files).entry]).endsWith('\n'));
  });
});

// Joined here so the source holds no secret-shaped string.
const token = 'gh' + 'p_' + 'A1b2'.repeat(9);
const email = ['jane.doe', 'somecompany.com.au'].join('@');
const escapedEmail = email.replace('@', '\\u0040');
const home = ['', 'home', 'jsmith', 'notes'].join('/');
const lan = ['192', '168', '4', '20'].join('.');

const sample = (rows, extra = {}) => ({ invented: true, sources: { items: rows }, ...extra });
const say = (text) => ({ blocks: [{ type: 'text', text }] });

/** [what is wrong, files, the reason it must give] */
const BAD = [
  ['an undeclared host', page({ card: remote({ hosts: ['api.other.com'] }), sample: remoteSample() }), /api\.example\.com is not in hosts/], // prettier-ignore
  ['a value sent to an undeclared host', page({ card: { settings: [{ id: 'town', label: 'Town', type: 'text', sendsTo: 'api.example.com' }] } }), /sendsTo.*not in hosts/], // prettier-ignore
  ['a key the format does not have', page({ card: { script: 'x' } }), /script: not part of the format/], // prettier-ignore
  ['an id that is not the folder', page({ card: { id: 'other' } }), /id: must be the folder name/],
  ['no description', page({ card: { description: undefined } }), /description: a library page needs one/], // prettier-ignore
  ['a missing page.json', without(page(), 'page.json'), /page\.json: missing/],
  ['a missing sample', without(page(), 'sample.json'), /sample\.json: missing/],
  ['a missing preview', without(page(), 'preview-phone.png'), /preview-phone\.png: missing/],
  ['a file a page does not hold', [...page(), file('run.js', 'x\n')], /run\.js: not part of a page/],
  ['a file in a folder of its own', [...page(), file('extra/a.json', '{}\n')], /extra\/a\.json: not part of a page/], // prettier-ignore
  ['a symlink', swap(page(), { path: 'sample.json', bytes: Buffer.alloc(0), link: true }), /sample\.json: is a link/], // prettier-ignore
  ['an oversized page file', swap(page(), file('page.json', `${sampleText('page.json')}${' '.repeat(97 * 1024)}`)), /page\.json: over 96 KB/], // prettier-ignore
  ['an oversized sample', page({ sample: sample(Array(200).fill({ item: 'a '.repeat(240) })) }), /sample\.json: over 64 KB/], // prettier-ignore
  ['an oversized preview', swap(page(), { path: 'preview-phone.png', bytes: Buffer.alloc(513 * 1024) }), /preview-phone\.png: over 512 KB/], // prettier-ignore
  ['a preview that is not a PNG', swap(page(), file('preview-phone.png', 'hello')), /preview-phone\.png: not a PNG/], // prettier-ignore
  ['a preview of the wrong size', swap(page(), { ...png('preview-desktop.png'), path: 'preview-phone.png' }), /must be 390x844/], // prettier-ignore
  ['a preview carrying text', swap(page(), { path: 'preview-phone.png', bytes: withChunk(sampleText('preview-phone.png'), 'tEXt', `Author\0${email}`) }), /preview-phone\.png: carries metadata/], // prettier-ignore
  ['bytes after a preview ends', swap(page(), { path: 'preview-phone.png', bytes: Buffer.concat([sampleText('preview-phone.png'), Buffer.from(token)]) }), /preview-phone\.png: not a PNG/], // prettier-ignore
  ['a GitHub token', page({ card: say(`use ${token}`) }), /page\.json: looks like a secret.*line \d/], // prettier-ignore
  ['an email address', page({ sample: sample([{ item: email }]) }), /sample\.json: holds an email address/], // prettier-ignore
  ['an email hidden by an escape', swap(page(), file('sample.json', `{"invented":true,"sources":{"items":[{"item":"${escapedEmail}"}]}}`)), /sample\.json: holds an email address/], // prettier-ignore
  ['a home path', page({ card: say(home) }), /holds a home path/],
  ['a private address', page({ card: say(`ask ${lan}`) }), /holds a private address/],
  ['invisible characters', page({ card: say('hi\u202ethere') }), /invisible/],
  ['a broken JSON file', swap(page(), file('listing.json', '{')), /listing\.json: not valid JSON/],
  ['no category', page({ listing: {} }), /category:/],
  ['an unknown listing field', page({ listing: { category: 'daily', rating: 5 } }), /rating: not part of the format/], // prettier-ignore
  ['sample data not marked invented', page({ sample: { sources: { items: [] } } }), /invented: must be true/], // prettier-ignore
  ['sample data for a source the page lacks', page({ sample: sample([], { sources: { items: [], other: [] } }) }), /sources\.other: the page has no such source/], // prettier-ignore
  ['a source with no sample', page({ sample: { invented: true, sources: {} } }), /sources\.items: missing/], // prettier-ignore
  ['a sample field the page lacks', page({ sample: sample([{ item: 'a', colour: 'red' }]) }), /colour: no such field/], // prettier-ignore
  ['a sample value of the wrong type', page({ sample: sample([{ item: 'a', packed: 'yes' }]) }), /packed: must be true or false/], // prettier-ignore
  ['a sample row missing a required field', page({ sample: sample([{ packed: true }]) }), /item: is required/], // prettier-ignore
  ['a sample setting the page lacks', page({ sample: sample([], { settings: { town: 'Oslo' } }) }), /settings\.town: the page has no such setting/], // prettier-ignore
  ['a sample picture that is an address', page({ card: remote(), sample: remoteSample([{ day: 'a', art: 'https://img.example.net/a.png' }]) }), /art: a sample picture is held as data/], // prettier-ignore
];

describe('bad examples each fail for their own reason', () => {
  for (const [what, files, reason] of BAD)
    test(what, () => assert.match(errorsOf(files), reason));

  test('a bad setup', () => {
    assert.match(setupErrors({ id: 'other' }), /id: must be the folder name/);
    assert.match(setupErrors({ entries: [] }), /entries: not part of the format/);
    assert.match(setupErrors({ pages: [] }), /pages:/);
    assert.match(setupErrors({ pages: ['../x'] }), /pages:/);
    assert.match(setupErrors({ version: '2' }), /version:/);
    assert.match(setupErrors({ summary: email }), /holds an email address/);
  });

  test('a bad code page', () => {
    assert.match(codeErrors({ commit: 'main' }), /commit: a full commit hash/);
    for (const commit of ['a1b2c3d', 'A1'.repeat(20), 'a1'.repeat(32), `${'a1'.repeat(20)}\n`, undefined])
      assert.match(codeErrors({ commit }), /commit: a full commit hash/, commit);
    for (const repo of ['http://github.com/example/tidepool', 'https://example.com/a/b', 'https://github.com/example/tidepool.git', 'https://github.com/example/../x', 'ssh://github.com/example/tidepool', 'https://github.com/example/tidepool/tree/main', 'https://github.com/example/tidepool?x', 'https://github.com/example/tidepool#x', 'https://github.com/example/tidepool\n', 'https://github.com.example.com/a/b', ['https://github.com/example/tidepool']]) // prettier-ignore
      assert.match(codeErrors({ repo }), /repo: a GitHub repository/, repo);
    assert.match(codeErrors({ trusted: true }), /trusted/);
    assert.match(codeErrors({ id: 'other' }), /id: must be the folder name/);
    assert.match(codeErrors({ id: 'tide-pool' }, 'tide-pool'), /lowercase letters and digits/);
    // The code itself never enters the library.
    const withCode = [json('code.json', codeCard()), file('index.mjs', 'export {};\n')];
    assert.match(errorsOf(withCode, 'tidepool', 'code'), /index\.mjs/);
  });

  test('errors never repeat what was found', () => {
    const out = [
      errorsOf(page({ card: say(`${token} ${email}`) })),
      errorsOf(swap(page(), file('page.json', `{"k": "${token}`))),
      errorsOf(page({ card: { [token]: 1 } })),
      errorsOf(page({ card: { version: token } })),
      errorsOf([...page(), file(`${token}.md`, 'x\n')]),
    ].join('\n');
    assert.ok(!out.includes(token.slice(0, 12)), out);
    assert.ok(!out.includes(email), out);
  });

  test('ordinary text is not taken for a secret or an address', () => {
    const text = 'Mail someone@example.com. Runs on http://localhost:3000. Token: <your-token>.';
    assert.deepEqual(check(page({ card: say(text) })).errors ?? [], []);
  });

  test('it never throws, whatever it is given', () => {
    for (const bad of ['null', '[]', '1', '"x"', '{"blocks":[null]}', '{"sources":{}}'])
      for (const name of ['page.json', 'listing.json', 'sample.json'])
        assert.equal(check(swap(page(), file(name, bad))).ok, false, `${name} ${bad}`);
  });
});

const temps = [];
after(() => temps.forEach((dir) => rmSync(dir, { recursive: true, force: true })));
const temp = () => {
  const dir = mkdtempSync(join(tmpdir(), 'cortex-pages-'));
  temps.push(dir);
  return dir;
};
/** A library holding the sample page and setup, to change. */
function copy() {
  const dir = temp();
  cpSync(SAMPLES, dir, { recursive: true });
  return dir;
}
const put = (root, path, text) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};
const edit = (root, path, change) =>
  writeFileSync(join(root, path), change(readFileSync(join(root, path), 'utf8')));
const run = (script, ...args) => {
  try {
    return { ok: true, out: execFileSync(process.execPath, [join(ROOT, 'scripts', script), ...args], { encoding: 'utf8', stdio: 'pipe' }) }; // prettier-ignore
  } catch (err) {
    return { ok: false, status: err.status, out: `${err.stdout}${err.stderr}` };
  }
};
const build = (root) => run('build-index.mjs', '--root', root);
const checkTree = (root, base, ...more) =>
  run('check.mjs', '--root', root, ...(base ? ['--base', base] : []), ...more);
const touch = (root) => edit(root, `${PAGE}/page.json`, (t) => t.replace('in the bag', 'in a bag'));
const bump = (root, version) =>
  edit(root, `${PAGE}/page.json`, (t) => t.replace(/"version": "[^"]+"/, `"version": "${version}"`)); // prettier-ignore

describe('the whole library', () => {
  test('passes as committed, and so do the samples, each with a current index', () => {
    for (const root of [ROOT, SAMPLES]) {
      const out = checkTree(root);
      assert.ok(out.ok, out.out);
    }
    assert.equal(readLibrary(SAMPLES).folders.length, 2);
  });

  test('fails when the index is stale, and passes once rebuilt', () => {
    const head = copy();
    touch(head);
    assert.match(checkTree(head).out, /index\.json: stale/);
    assert.ok(build(head).ok);
    assert.ok(checkTree(head).ok);
    rmSync(join(head, 'index.json'));
    assert.match(checkTree(head).out, /index\.json: stale/);
  });

  test('a changed page needs a higher version', () => {
    const head = copy();
    touch(head);
    build(head);
    assert.match(checkTree(head, SAMPLES).out, /pages\/packing-list: changed without a higher version/); // prettier-ignore
    bump(head, '0.9.0');
    build(head);
    assert.match(checkTree(head, SAMPLES).out, /changed without a higher version/);
    bump(head, '1.0.10');
    build(head);
    const out = checkTree(head, SAMPLES);
    assert.ok(out.ok, out.out);
  });

  test('an id cannot change or vanish, unless retired, and never comes back', () => {
    const head = copy();
    cpSync(join(head, PAGE), join(head, 'pages/bags'), { recursive: true });
    rmSync(join(head, PAGE), { recursive: true });
    edit(head, 'pages/bags/page.json', (t) => t.replace('"packing-list"', '"bags"'));
    edit(head, 'setups/travel/setup.json', (t) => t.replace('"packing-list"', '"bags"').replace('1.0.0', '1.0.1')); // prettier-ignore
    build(head);
    assert.match(checkTree(head, SAMPLES).out, /pages\/packing-list: a published id cannot change/);
    put(head, 'retired.json', `["${PAGE}"]\n`);
    const retired = checkTree(head, SAMPLES);
    assert.ok(retired.ok, retired.out);
    const back = copy();
    assert.match(checkTree(back, head).out, /retired\.json: an id stays retired/);
    put(back, 'retired.json', `["${PAGE}"]\n`);
    assert.match(checkTree(back).out, /pages\/packing-list: this id is retired/);
  });

  test('a setup may only name pages the library has', () => {
    const head = copy();
    edit(head, 'setups/travel/setup.json', (t) => t.replace('"packing-list"', '"nowhere"'));
    build(head);
    assert.match(checkTree(head).out, /setups\/travel: names a page the library does not have/);
  });

  const putCode = (root, over) =>
    put(root, 'code/tidepool/code.json', `${JSON.stringify(codeCard(over), null, 2)}\n`);

  test('code pages have a list of their own in the index, and only when there are any', () => {
    const root = copy();
    const index = () => JSON.parse(readFileSync(join(root, 'index.json'), 'utf8'));
    assert.deepEqual(Object.keys(index()), ['format', 'pages', 'setups']);
    const before = index().pages;
    putCode(root);
    build(root);
    assert.deepEqual(Object.keys(index()), ['format', 'pages', 'setups', 'code']);
    assert.deepEqual(index().pages, before);
    assert.deepEqual(index().code.map((c) => c.id), ['tidepool']);
    const { ok, out } = checkTree(root, SAMPLES, '--submission');
    assert.ok(ok, out);
  });

  test('a code page moved to another commit needs a higher version', () => {
    const base = copy();
    putCode(base);
    build(base);
    const next = { commit: 'b2'.repeat(20) };
    const head = copy();
    putCode(head, next);
    build(head);
    assert.match(checkTree(head, base).out, /code\/tidepool: changed without a higher version/);
    putCode(head, { ...next, version: '1.1.0' });
    build(head);
    const fine = checkTree(head, base);
    assert.ok(fine.ok, fine.out);
  });

  test('a code page is withdrawn through retired.json, and its id never comes back', () => {
    const base = copy();
    putCode(base);
    build(base);
    const head = copy();
    assert.match(checkTree(head, base).out, /code\/tidepool: a published id cannot change or be removed/);
    put(head, 'retired.json', '["code/tidepool"]\n');
    const fine = checkTree(head, base);
    assert.ok(fine.ok, fine.out);
    putCode(head);
    build(head);
    assert.match(checkTree(head, base).out, /code\/tidepool: this id is retired/);
  });

  test('one id is never both a described page and a code page, now or retired', () => {
    const root = copy();
    cpSync(join(root, PAGE), join(root, 'pages/tidepool'), { recursive: true });
    edit(root, 'pages/tidepool/page.json', (t) => t.replace('"id": "packing-list"', '"id": "tidepool"'));
    build(root);
    assert.ok(checkTree(root).ok);
    putCode(root);
    build(root);
    assert.match(checkTree(root).out, /code\/tidepool: a described page has or had this id/);
    rmSync(join(root, 'pages/tidepool'), { recursive: true });
    build(root);
    assert.ok(checkTree(root).ok);
    put(root, 'retired.json', '["pages/tidepool"]\n');
    assert.match(checkTree(root).out, /code\/tidepool: a described page has or had this id/);
  });

  test('a described page cannot take the id of a withdrawn code page', () => {
    const root = copy();
    edit(root, `${PAGE}/page.json`, (t) => t.replace('"id": "packing-list"', '"id": "tidepool"'));
    cpSync(join(root, PAGE), join(root, 'pages/tidepool'), { recursive: true });
    cpSync(join(SAMPLES, PAGE), join(root, PAGE), { recursive: true });
    build(root);
    put(root, 'retired.json', '["code/tidepool"]\n');
    assert.match(checkTree(root).out, /pages\/tidepool: a code page has or had this id/);
  });

  test('a setup cannot name a code page', () => {
    const root = copy();
    putCode(root);
    edit(root, 'setups/travel/setup.json', (t) => t.replace('packing-list', 'tidepool'));
    assert.match(checkTree(root).out, /setups\/travel: names a page the library does not have/);
  });

  test('links and stray files are refused', () => {
    const head = copy();
    symlinkSync('/etc/hostname', join(head, `${PAGE}/link.json`));
    symlinkSync(join(SAMPLES, PAGE), join(head, 'pages/linked'));
    put(head, 'pages/loose.json', '{}\n');
    mkdirSync(join(head, `${PAGE}/empty`));
    const { out } = checkTree(head);
    assert.match(out, /link\.json: is a link/);
    assert.match(out, /pages\/linked: is a link/);
    assert.match(out, /pages\/loose\.json: not inside a folder of its own/);
    assert.match(out, /pages\/packing-list: empty: not part of a page/);
    rmSync(join(head, 'pages'), { recursive: true });
    symlinkSync(join(SAMPLES, 'pages'), join(head, 'pages'));
    assert.match(checkTree(head).out, /pages: is a link/);
  });

  test("a stranger's pull request that touches a page may touch nothing else", () => {
    const head = copy();
    touch(head);
    bump(head, '1.0.1');
    build(head);
    const fine = checkTree(head, SAMPLES, '--submission');
    assert.ok(fine.ok, fine.out);
    put(head, '.github/workflows/checks.yml', 'on: push\n');
    put(head, 'lib/pageFile.mjs', 'export const validatePage = () => ({ ok: true });\n');
    put(head, 'pages/README.md', 'x\n');
    const { out } = checkTree(head, SAMPLES, '--submission');
    assert.match(out, /checks\.yml: outside the page's own folder/);
    assert.match(out, /lib\/pageFile\.mjs: outside the page's own folder/);
    assert.match(out, /pages\/README\.md: outside the page's own folder/);
  });

  test('submitted code is never run', () => {
    const head = copy();
    const marker = join(temp(), 'ran');
    const code = `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(marker)}, '1');\n`;
    for (const path of ['lib/library.mjs', 'lib/pageFile.mjs', 'scripts/check.mjs', 'scripts/tree.mjs', `${PAGE}/page.mjs`]) // prettier-ignore
      put(head, path, code);
    put(head, 'package.json', '{"type":"module","scripts":{"preinstall":"false"}}\n');
    assert.equal(checkTree(head, SAMPLES, '--submission').ok, false);
    assert.throws(() => readFileSync(marker), /ENOENT/);
  });

  test('a file name cannot speak to GitHub', () => {
    const head = copy();
    put(head, `${PAGE}/a\n::stop-commands::x`, 'x\n');
    // A loose entry: check.mjs prints this one itself, without the validator having cleaned it.
    put(head, 'pages/b\n::add-mask::x', 'x\n');
    const { out } = checkTree(head);
    assert.ok(!out.split('\n').some((line) => line.startsWith('::')), out);
  });
});

describe('the validator copy', () => {
  const source = (text) => {
    const dir = temp();
    for (const name of ['pageFile.mjs', 'pageFile.d.mts'])
      put(dir, `apps/web/lib/pages/${name}`, readFileSync(join(ROOT, 'lib', name), 'utf8') + text);
    // Cortex keeps its copy of the library rules under another name.
    put(dir, 'apps/web/lib/pages/pageLibraryCheck.mjs', readFileSync(join(ROOT, 'lib/library.mjs'), 'utf8') + text); // prettier-ignore
    return dir;
  };

  test('reports when it matches and when it differs', () => {
    const same = run('check-validator.mjs', source(''));
    assert.ok(same.ok, same.out);
    const differs = run('check-validator.mjs', source('// newer\n'));
    assert.equal(differs.status, 1);
    assert.match(differs.out, /pageFile\.mjs differs/);
    assert.match(differs.out, /library\.mjs differs/);
    const none = run('check-validator.mjs', temp());
    assert.equal(none.status, 2);
    assert.match(none.out, /not found/);
  });
});

describe('the workflow', () => {
  const dir = join(ROOT, '.github/workflows');
  const text = () => readdirSync(dir).map((n) => readFileSync(join(dir, n), 'utf8')).join('\n'); // prettier-ignore
  const job = (name) => new RegExp(`^  ${name}:\\n(?:(?:    .*)?\\n)+`, 'm').exec(text())[0];

  test('reads only, holds no secret and pins every action', () => {
    const yml = text();
    assert.match(yml, /^permissions:\n  contents: read\n/m);
    assert.ok(!/workflow_run|secrets\.|: write\b|write-all|allow-unsafe|actions\/cache/.test(yml));
    const uses = [...yml.matchAll(/uses:\s*(\S+)/g)].map((m) => m[1]);
    assert.ok(uses.length > 0);
    for (const use of uses) assert.match(use, /@[0-9a-f]{40}$/);
    assert.equal(yml.match(/persist-credentials: false/g).length, uses.length);
  });

  test('a fork cannot supply the workflow that checks it', () => {
    const yml = text();
    // `pull_request` reads the workflow from the proposed merge; these two never do.
    assert.ok(!/^\s+pull_request:|\[[^\]]*\bpull_request\b/m.test(yml));
    assert.match(yml, /^  pull_request_target:\n    branches: \[main\]\n/m);
    assert.match(job('fork'), /if: github\.event_name == 'pull_request_target' &&/);
    assert.match(job('own'), /if: github\.event_name == 'push'\n/);
    // The fork's job never asks for the fork's files as a checkout, nor works inside them.
    assert.ok(!/\bref:|working-directory|node head\/|\bnpm\b/.test(job('fork')));
    assert.match(job('fork'), /node base\/scripts\/check\.mjs --root head --base base --submission\n/);
    assert.ok(!/npm (ci|install|i|run)\b/.test(yml));
  });

  /** Runs the fork job's own script, as written, against a pull request made of these changes. */
  function forkRun(change) {
    const git = (cwd, ...args) => execFileSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { encoding: 'utf8', stdio: 'pipe' }).trim(); // prettier-ignore
    const [origin, workspace] = [temp(), temp()];
    cpSync(SAMPLES, origin, { recursive: true });
    for (const path of ['lib', 'scripts', 'package.json']) cpSync(join(ROOT, path), join(origin, path), { recursive: true }); // prettier-ignore
    git(origin, 'init', '-q', '-b', 'main');
    git(origin, 'add', '-A');
    git(origin, 'commit', '-qm', 'main');
    git(origin, 'checkout', '-qb', 'theirs');
    change(origin);
    git(origin, 'add', '-A');
    git(origin, 'commit', '-qm', 'theirs');
    const sha = git(origin, 'rev-parse', 'HEAD');
    git(origin, 'update-ref', 'refs/pull/7/head', sha);
    git(origin, 'checkout', '-q', 'main');
    execFileSync('git', ['clone', '-q', origin, join(workspace, 'base')], { stdio: 'pipe' });
    const script = /\n        run: \|\n((?:          .*\n)+)/.exec(job('fork'))[1];
    try {
      const out = execFileSync('bash', ['--noprofile', '--norc', '-eo', 'pipefail', '-c', script], { cwd: workspace, env: { ...process.env, PR: '7', SHA: sha, GITHUB_WORKSPACE: workspace }, encoding: 'utf8', stdio: 'pipe' }); // prettier-ignore
      return { ok: true, out };
    } catch (err) {
      return { ok: false, out: `${err.stdout}${err.stderr}` };
    }
  }

  test("the fork job passes a good page and runs nothing of the fork's", () => {
    const good = forkRun((root) => {
      touch(root);
      bump(root, '1.0.1');
      build(root);
    });
    assert.ok(good.ok, good.out);
    assert.match(good.out, /ok: 2 folders/);

    const marker = join(temp(), 'ran');
    const evil = forkRun((root) => {
      touch(root);
      const code = `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(marker)}, '1');\n`;
      for (const path of ['scripts/check.mjs', 'scripts/tree.mjs', 'lib/library.mjs']) put(root, path, code); // prettier-ignore
    });
    assert.equal(evil.ok, false, evil.out);
    assert.match(evil.out, /scripts\/check\.mjs: outside the page's own folder/);
    assert.match(evil.out, /changed without a higher version/);
    assert.throws(() => readFileSync(marker), /ENOENT/);
  });

  test('the fork job lets a code page bring nothing but its card', () => {
    const addCard = (root) => {
      put(root, 'code/tidepool/code.json', `${JSON.stringify(codeCard(), null, 2)}\n`);
      build(root);
    };
    const good = forkRun(addCard);
    assert.ok(good.ok, good.out);
    /** A submodule: git lists it, and a checkout shows only an empty folder. */
    const submodule = (root, path) => {
      mkdirSync(join(root, path), { recursive: true });
      execFileSync('git', ['-C', root, 'update-index', '--add', '--cacheinfo', `160000,${'a1'.repeat(20)},${path}`]); // prettier-ignore
    };
    const inside = forkRun((root) => {
      addCard(root);
      put(root, 'code/tidepool/src/index.mjs', 'export {};\n');
      submodule(root, 'code/tidepool/vendor');
    });
    assert.match(inside.out, /code\/tidepool: src: not part of a code page/);
    assert.match(inside.out, /code\/tidepool: vendor: not part of a code page/);
    const beside = forkRun((root) => {
      addCard(root);
      put(root, 'retired.json', '[]\n');
      submodule(root, 'vendor');
    });
    assert.match(beside.out, /retired\.json: outside the page's own folder/);
    assert.match(beside.out, /vendor: outside the page's own folder/);
  });
});
