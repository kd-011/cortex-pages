/**
 * Acceptance tests for the six pick-a-source pages: each is published, passes the library's checks,
 * asks for a kind of data instead of a service, and holds the blocks that do what the page promises.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { validateFolder } from '../lib/library.mjs';
import { allBlocks, pageAccess, pickedKind, resolvePage } from '../lib/pageFile.mjs';
import { readLibrary } from '../scripts/tree.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/** Each page and the kind of data it asks for. */
const PAGES = { money: 'money', health: 'health', meals: 'meals', 'smart-home': 'home', printers: 'printers', watchlist: 'watchlist' }; // prettier-ignore
const NAMES = { money: 'Money', health: 'Health', meals: 'Meals', 'smart-home': 'Smart home', printers: '3D printers', watchlist: 'Watchlist' }; // prettier-ignore

const folders = new Map(readLibrary(ROOT).folders.map((f) => [f.path, f]));
const index = JSON.parse(readFileSync(join(ROOT, 'index.json'), 'utf8'));

/** A published file of one page, parsed. */
const read = (id, name) => JSON.parse(readFileSync(join(ROOT, 'pages', id, name), 'utf8'));
const pageOf = (id) => read(id, 'page.json');
const blocksOf = (page, type) => allBlocks(page.blocks).filter((b) => b.type === type);
const sourceOf = (page, block) => page.sources.find((s) => s.id === block.source);
/** The fields a block shows, whatever it calls them. */
const shown = (block) => [block.title, block.subtitle, block.meta, block.state, block.detail, block.value, block.date, block.x, block.y, ...(block.columns ?? []).map((c) => c.field)].filter(Boolean); // prettier-ignore

describe('the six pick-a-source pages', () => {
  for (const [id, kind] of Object.entries(PAGES)) {
    test(`${id} is published, checked and filled with sample data`, () => {
      const folder = folders.get(`pages/${id}`);
      assert.ok(folder, `pages/${id} is missing`);
      const out = validateFolder(folder);
      assert.deepEqual(out.ok ? [] : out.errors, []);
      const listed = index.pages.find((p) => p.id === id);
      assert.equal(listed?.name, NAMES[id]);
      assert.equal(listed.category, 'pick-a-source');
      assert.equal(listed.hash, out.entry.hash);
      const { sources } = read(id, 'sample.json');
      for (const source of pageOf(id).sources) assert.ok(sources[source.id].length, `${source.id} has no sample rows`); // prettier-ignore
    });

    test(`${id} asks for ${kind} data and reaches nothing by itself`, () => {
      const page = pageOf(id);
      assert.equal(pickedKind(page), kind);
      const { reads, hosts, sends, actions } = pageAccess(page);
      assert.deepEqual({ reads, hosts, sends }, { reads: [`pick:${kind}`], hosts: [], sends: [] });
      assert.deepEqual(actions, id === 'smart-home' ? ['run:home:off', 'run:home:on'] : []);
    });

    test(`${id} works on the person's own entries alone, with every row reachable`, () => {
      const page = resolvePage(pageOf(id), 'own');
      const rows = allBlocks(page.blocks).filter((b) => ['list', 'table', 'status', 'countdown', 'cards'].includes(b.type)); // prettier-ignore
      // An entry whose words match no filter is still listed somewhere, so it can be opened and mended.
      assert.ok(rows.some((b) => !sourceOf(page, b).where), 'no block lists every entry');
    });

    test(`${id} names no service in its text`, () => {
      const { icon: _icon, ...page } = pageOf(id);
      const words = JSON.stringify([page, read(id, 'sample.json')]);
      assert.doesNotMatch(words, /home.?assistant|hotend|recipes|\bmint\b|vitals|\bfits\b|octoprint|bambu|netflix/i); // prettier-ignore
    });
  }

  test('Money shows balances, recent spending and upcoming bills', () => {
    const page = pageOf('money');
    const [balances] = blocksOf(page, 'list').filter((b) => sourceOf(page, b).where?.equals === 'Balance'); // prettier-ignore
    assert.ok(shown(balances).includes('amount'));
    const [bills] = blocksOf(page, 'countdown');
    // From today on, soonest first: a bill gone by leaves the tab and stays under Recent.
    const { where, sort } = sourceOf(page, bills);
    assert.deepEqual(where, [{ field: 'date', when: 'upcoming' }, { field: 'category', equals: 'Bill' }]); // prettier-ignore
    assert.deepEqual(sort, { field: 'date', dir: 'asc' });
    const [recent] = blocksOf(page, 'list').filter((b) => !sourceOf(page, b).where);
    assert.deepEqual(sourceOf(page, recent).sort, { field: 'date', dir: 'desc' });
    assert.ok(shown(recent).includes('amount'));
  });

  test('Money never adds rows together: a balance is a snapshot, so two of one account are not a sum', () => {
    const page = pageOf('money');
    assert.deepEqual(blocksOf(page, 'chart'), []);
    assert.deepEqual(blocksOf(page, 'figure').filter((b) => b.aggregate === 'sum'), []);
  });

  test('Health says that a chart adds readings from the same day, and its figures claim one reading', () => {
    const page = pageOf('health');
    const [{ tabs }] = blocksOf(page, 'tabs');
    for (const t of tabs.filter((t) => t.blocks.some((b) => b.type === 'chart'))) {
      assert.ok(t.blocks.some((b) => b.type === 'text' && /same day/.test(b.text)), t.title);
      assert.match(t.blocks.find((b) => b.type === 'figure').label, /^Latest /);
    }
  });

  test('Health charts weight, activity and sleep over time', () => {
    const page = pageOf('health');
    const charts = blocksOf(page, 'chart');
    assert.deepEqual(charts.map((c) => sourceOf(page, c).where.equals), ['Weight', 'Steps', 'Sleep']); // prettier-ignore
    for (const c of charts) assert.deepEqual([c.x, c.y], ['date', 'value']);
  });

  test("Meals shows this week's meals, with every meal under them on the same screen", () => {
    const page = pageOf('meals');
    const [week] = blocksOf(page, 'countdown');
    assert.deepEqual(sourceOf(page, week).where, { field: 'date', when: 'this-week' });
    // A connected service may send meals with no date, which a date condition leaves out. So the
    // full list is not behind a tab, and it says which day each planned meal is for.
    assert.equal(blocksOf(page, 'tabs').length, 0);
    const [all] = blocksOf(page, 'list');
    assert.equal(sourceOf(page, all).where, undefined);
    assert.ok(shown(all).includes('date'));
    assert.ok(page.blocks.findIndex((b) => allBlocks([b]).includes(week)) < page.blocks.findIndex((b) => allBlocks([b]).includes(all))); // prettier-ignore
  });

  test('sample rows are what the date conditions would keep on the day they were written', () => {
    // The library's preview draws them as they are, so a row out of range would be a false picture.
    const { plan, all } = read('meals', 'sample.json').sources;
    const days = plan.map((r) => r.date).sort();
    const monday = new Date(`${days[0]}T00:00:00Z`);
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    assert.ok((Date.parse(days.at(-1)) - monday) / 86_400_000 <= 6, 'plan spans more than one week');
    assert.ok(all.length > plan.length, 'nothing shows what the week leaves out');
    const money = read('money', 'sample.json').sources;
    const past = money.all.filter((r) => r.category === 'Bill' && !money.bills.some((b) => b.date === r.date)); // prettier-ignore
    assert.ok(past.length, 'no bill gone by in the sample');
    for (const p of past) for (const b of money.bills) assert.ok(p.date < b.date);
  });

  test('Smart home shows each state and switches it, connected or not', () => {
    const page = pageOf('smart-home');
    const [all] = blocksOf(page, 'status').filter((b) => !sourceOf(page, b).where);
    assert.equal(all.state, 'state');
    const kinds = all.actions.map((id) => page.actions.find((a) => a.id === id).kind).sort();
    assert.deepEqual(kinds, ['run', 'run', 'set', 'set']);
  });

  test('3D printers shows the job, progress and time left', () => {
    const page = pageOf('printers');
    const fields = allBlocks(page.blocks).flatMap(shown);
    for (const f of ['name', 'state', 'job', 'progress', 'minutesLeft']) assert.ok(fields.includes(f), f); // prettier-ignore
  });

  test('Watchlist has to watch, watching and seen', () => {
    const page = pageOf('watchlist');
    const tabs = blocksOf(page, 'tabs')[0].tabs;
    assert.deepEqual(tabs.slice(0, 3).map((t) => t.title), ['To watch', 'Watching', 'Seen']); // prettier-ignore
    const shelves = tabs.slice(0, 3).map((t) => sourceOf(page, t.blocks[0]).where.equals);
    assert.deepEqual(shelves, ['To watch', 'Watching', 'Watched']);
    assert.deepEqual(page.actions.map((a) => a.value), ['Watching', 'Watched']); // prettier-ignore
  });
});
