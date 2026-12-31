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
    assert.deepEqual(sourceOf(page, bills).where, { field: 'category', equals: 'Bill' });
    const [recent] = blocksOf(page, 'list').filter((b) => !sourceOf(page, b).where);
    assert.deepEqual(sourceOf(page, recent).sort, { field: 'date', dir: 'desc' });
    assert.ok(shown(recent).includes('amount'));
  });

  test('Health charts weight, activity and sleep over time', () => {
    const page = pageOf('health');
    const charts = blocksOf(page, 'chart');
    assert.deepEqual(charts.map((c) => sourceOf(page, c).where.equals), ['Weight', 'Steps', 'Sleep']); // prettier-ignore
    for (const c of charts) assert.deepEqual([c.x, c.y], ['date', 'value']);
  });

  test('Meals shows what is planned, soonest first, and every meal', () => {
    const page = pageOf('meals');
    assert.equal(blocksOf(page, 'countdown')[0].date, 'date');
    assert.equal(blocksOf(page, 'list').length, 1);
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
