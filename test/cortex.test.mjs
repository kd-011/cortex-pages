/**
 * Acceptance tests for the six Cortex pages: each is published, passes the library's checks, reads
 * one named Cortex query and nothing else, shows only fields that query gives, and says what would
 * appear and how to start. With them the library holds the 20 pages of the plan and no more.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { validateFolder } from '../lib/library.mjs';
import { allBlocks, pageAccess } from '../lib/pageFile.mjs';
import { readLibrary } from '../scripts/tree.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DAILY = ['notes', 'journal', 'habits', 'reading-list', 'shopping-list', 'weather', 'countdowns', 'focus-timer']; // prettier-ignore
const PICKED = ['money', 'health', 'meals', 'smart-home', 'printers', 'watchlist'];
/** Each page: its name and the row fields of its query (docs/PAGE-FORMAT.md, Cortex queries). */
const PAGES = {
  costs: { name: 'Costs', fields: ['name', 'category', 'project', 'monthly', 'amount', 'currency', 'period', 'renews'] }, // prettier-ignore
  usage: { name: 'Usage and limits', fields: ['name', 'used', 'left', 'resets', 'state'] },
  uptime: { name: 'Uptime', fields: ['name', 'group', 'state', 'ms'] },
  bugs: { name: 'Bugs', fields: ['title', 'app', 'severity', 'count', 'status', 'last'] },
  jobs: { name: 'Jobs', fields: ['name', 'state', 'schedule', 'last', 'next'] },
  backups: { name: 'Backups', fields: ['name', 'state', 'detail', 'last', 'next'] },
};
// Query times are ISO text in UTC, which Cortex draws as written, so no block shows one.
const RAW_TIMES = ['resets', 'last', 'next'];

const folders = new Map(readLibrary(ROOT).folders.map((f) => [f.path, f]));
const index = JSON.parse(readFileSync(join(ROOT, 'index.json'), 'utf8'));

/** A published file of one page, parsed. */
const read = (id, name) => JSON.parse(readFileSync(join(ROOT, 'pages', id, name), 'utf8'));
const pageOf = (id) => read(id, 'page.json');
const blocksOf = (page, type) => allBlocks(page.blocks).filter((b) => b.type === type);
/** The row fields a block shows. A section's title is a heading, not a field. */
const shown = (block) => block.type === 'section' ? [] : [block.title, block.subtitle, block.meta, block.state, block.detail, block.value, block.date, block.x, block.y, ...(block.columns ?? []).map((c) => c.field)].filter(Boolean); // prettier-ignore

test('the index lists the 20 pages of the plan and nothing else', () => {
  const all = [...DAILY, ...PICKED, ...Object.keys(PAGES)].sort();
  assert.equal(all.length, 20);
  assert.deepEqual(index.pages.map((p) => p.id).sort(), all);
  assert.deepEqual(index.setups, []);
});

describe('the six Cortex pages', () => {
  for (const [id, { name, fields }] of Object.entries(PAGES)) {
    test(`${id} is published, checked and filled with sample data`, () => {
      const folder = folders.get(`pages/${id}`);
      assert.ok(folder, `pages/${id} is missing`);
      const out = validateFolder(folder);
      assert.deepEqual(out.ok ? [] : out.errors, []);
      const listed = index.pages.find((p) => p.id === id);
      assert.equal(listed?.name, name);
      assert.equal(listed.category, 'cortex');
      assert.equal(listed.hash, out.entry.hash);
      const { sources } = read(id, 'sample.json');
      for (const source of pageOf(id).sources) {
        assert.ok(sources[source.id].length, `${source.id} has no sample rows`);
        for (const row of sources[source.id])
          for (const key of Object.keys(row)) assert.ok(fields.includes(key), `sample ${key}`);
      }
    });

    test(`${id} reads its own query and can change nothing`, () => {
      const page = pageOf(id);
      assert.deepEqual(pageAccess(page), { reads: [`cortex:${id}`], hosts: [], sends: [], actions: [] }); // prettier-ignore
      assert.equal(page.fields, undefined);
      assert.equal(page.settings, undefined);
      assert.deepEqual(blocksOf(page, 'form'), []);
    });

    test(`${id} shows only what the query gives, and no raw time`, () => {
      const used = allBlocks(pageOf(id).blocks).flatMap(shown);
      assert.ok(used.length, 'no block shows a row');
      for (const f of used) {
        assert.ok(fields.includes(f), f);
        assert.ok(!RAW_TIMES.includes(f), `${f} would be drawn as UTC text`);
      }
    });

    test(`${id} says what would appear and how to start, whichever tab is open`, () => {
      const [note] = pageOf(id).blocks.filter((b) => b.type === 'text');
      assert.ok(note, 'no words outside the tabs');
      assert.match(note.text, /Empty|Nothing/);
    });
  }

  test('a card leads with the one figure where a figure says something', () => {
    // A card draws a figure before anything else, so Uptime, Jobs and Backups have none: a count of
    // sites or jobs would hide which one is down or failed.
    const figures = Object.fromEntries(Object.keys(PAGES).map((id) => [id, blocksOf(pageOf(id), 'figure').map((b) => [b.aggregate, b.value])])); // prettier-ignore
    assert.deepEqual(figures, { costs: [['sum', 'monthly']], usage: [['max', 'used']], uptime: [], bugs: [['count', undefined]], jobs: [], backups: [] }); // prettier-ignore
    for (const id of ['uptime', 'jobs', 'backups']) assert.equal(blocksOf(pageOf(id), 'status').length, 1, id); // prettier-ignore
  });

  test('Costs totals what each item costs a month, as Ops does, and lists renewals', () => {
    const page = pageOf('costs');
    assert.equal(blocksOf(page, 'figure')[0].unit, 'AUD');
    assert.equal(blocksOf(page, 'countdown')[0].date, 'renews');
    const [chart] = blocksOf(page, 'chart');
    // By category, not project: an item with no project would drop out of the chart.
    assert.deepEqual([chart.x, chart.y], ['category', 'monthly']);
  });

  test('the sample figures are what their rows add up to', () => {
    // The library's preview draws them from these rows.
    const { costs } = read('costs', 'sample.json').sources;
    assert.ok(costs.some((r) => r.monthly === undefined), 'no unpriced item is shown'); // prettier-ignore
    for (const row of read('usage', 'sample.json').sources.usage) assert.equal(row.used + row.left, 100); // prettier-ignore
  });
});
