/**
 * Acceptance tests for the eight daily pages: each is published, passes the library's checks and
 * holds the blocks that do what the page promises.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { validateFolder } from '../lib/library.mjs';
import { allBlocks, asksForSomething, pageAccess } from '../lib/pageFile.mjs';
import { readLibrary } from '../scripts/tree.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DAILY = ['countdowns', 'focus-timer', 'habits', 'journal', 'notes', 'reading-list', 'shopping-list', 'weather']; // prettier-ignore

const folders = new Map(readLibrary(ROOT).folders.map((f) => [f.path, f]));
const index = JSON.parse(readFileSync(join(ROOT, 'index.json'), 'utf8'));

/** A published file of one page, parsed. */
const read = (id, name) => JSON.parse(readFileSync(join(ROOT, 'pages', id, name), 'utf8'));
const pageOf = (id) => read(id, 'page.json');
const blocksOf = (page, type) => allBlocks(page.blocks).filter((b) => b.type === type);
const fieldOf = (page, id) => page.fields.find((f) => f.id === id);
const sourceOf = (page, id) => page.sources.find((s) => s.id === id);

describe('the eight daily pages', () => {
  for (const id of DAILY) {
    test(`${id} is published, checked and filled with sample data`, () => {
      const folder = folders.get(`pages/${id}`);
      assert.ok(folder, `pages/${id} is missing`);
      const out = validateFolder(folder);
      assert.deepEqual(out.ok ? [] : out.errors, []);
      const listed = index.pages.find((p) => p.id === id);
      assert.equal(listed?.category, 'daily');
      assert.equal(listed.hash, out.entry.hash);
      const { sources } = read(id, 'sample.json');
      for (const source of pageOf(id).sources) assert.ok(sources[source.id].length, `${source.id} has no sample rows`); // prettier-ignore
    });
  }

  test('all but Weather work the moment they are added, reaching nothing', () => {
    for (const id of DAILY.filter((d) => d !== 'weather')) {
      const page = pageOf(id);
      assert.equal(asksForSomething(pageAccess(page)), false, id);
      for (const s of page.settings ?? []) assert.notEqual(s.default, undefined, `${id}.${s.id}`);
    }
  });

  test('Weather needs only a town, names where it goes and credits the service', () => {
    const page = pageOf('weather');
    assert.deepEqual(page.settings.map((s) => s.id), ['town']); // prettier-ignore
    assert.deepEqual(pageAccess(page), { reads: [], hosts: ['wttr.in'], sends: ['town@wttr.in'], actions: [] }); // prettier-ignore
    assert.ok(blocksOf(page, 'text').some((b) => b.text.includes('wttr.in')), 'no credit'); // prettier-ignore
  });

  test('Notes keeps a title and longer words, can be searched and lists the newest first', () => {
    const page = pageOf('notes');
    const [list] = blocksOf(page, 'list');
    assert.equal(fieldOf(page, list.subtitle).type, 'longtext');
    assert.equal(page.search, true);
    assert.deepEqual(sourceOf(page, list.source).sort, { field: '_created', dir: 'desc' });
  });

  test('Journal can be searched, opens on today, dates a new entry today and lists the newest first', () => {
    const page = pageOf('journal');
    assert.equal(page.search, true);
    const [calendar] = blocksOf(page, 'calendar');
    assert.equal(fieldOf(page, calendar.date).required, true);
    assert.equal(fieldOf(page, calendar.date).start, 'today');
    const [list] = blocksOf(page, 'list');
    assert.deepEqual(sourceOf(page, list.source).sort, { field: calendar.date, dir: 'desc' });
  });

  test('Habits shows streaks, and each habit can still be edited or deleted', () => {
    const page = pageOf('habits');
    const [streak] = blocksOf(page, 'streak');
    assert.equal(fieldOf(page, streak.days).type, 'days');
    assert.equal(blocksOf(page, 'list').length, 1);
  });

  test('Reading list has to read, reading and finished', () => {
    const page = pageOf('reading-list');
    const shelves = blocksOf(page, 'list').map((b) => sourceOf(page, b.source).where.equals);
    assert.deepEqual(shelves, ['To read', 'Reading', 'Finished']);
    assert.deepEqual(fieldOf(page, 'shelf').options, shelves);
    assert.equal(fieldOf(page, 'shelf').required, true);
    assert.equal(fieldOf(page, 'shelf').start, 'To read');
    assert.deepEqual(page.actions.map((a) => a.value), ['Reading', 'Finished']); // prettier-ignore
  });

  test('Shopping list ticks off and clears ticked, with what is still to buy on top', () => {
    const page = pageOf('shopping-list');
    const [checklist] = blocksOf(page, 'checklist');
    assert.equal(checklist.clearTicked, true);
    // Required, so a new item holds "not ticked" and sorts above the ticked ones.
    assert.equal(fieldOf(page, checklist.done).required, true);
    assert.deepEqual(sourceOf(page, checklist.source).sort, { field: checklist.done, dir: 'asc' });
    assert.equal(blocksOf(page, 'form').length, 1);
  });

  test('Countdowns uses the block that sorts by nearest', () => {
    assert.equal(blocksOf(pageOf('countdowns'), 'countdown').length, 1);
  });

  test('Focus timer logs each session, with a length the person can change', () => {
    const [timer] = blocksOf(pageOf('focus-timer'), 'timer');
    assert.equal(timer.minutesSetting, 'minutes');
    assert.deepEqual(timer.log, { date: 'date', minutes: 'minutes' });
  });
});
