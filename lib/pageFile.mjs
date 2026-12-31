/**
 * The described page file: what a page that is data, not code, may hold, and the only check that
 * decides whether a file is one (docs/EXTENSIONS.md, Described pages). Page files come from the
 * library, a peer or an extension and are untrusted: anything not listed here is refused.
 * Plain JavaScript with no imports, so the library repo can run this same file in its own checks.
 * Never let it import anything, and never add a field that puts data into an address.
 */

/** The format version a file states in `format`. */
export const PAGE_FORMAT = 1;
/** The largest page file, in characters of JSON (64 KB): a page is a description, not a data store. */
export const MAX_PAGE_CHARS = 64 * 1024;
/** The largest picture a value may carry, as a data: address (about 256 KB of image). */
export const MAX_IMAGE_CHARS = 350_000;

// Page ids: lowercase letters, digits and dashes, starting with a letter. They name rows and addresses.
const PAGE_ID = /^[a-z][a-z0-9-]{1,39}$/;
// Ids inside a file (settings, fields, sources, actions): a letter, then letters, digits or _.
const ID = /^[a-z][a-zA-Z0-9_]{0,31}$/;
// Names of things outside the page (queries, connectors, their actions).
const OUTSIDE_NAME = /^[a-z][a-z0-9_-]{0,59}$/;
// A field of a row that did not come from entries: a name, or a dotted path into nested data.
const PATH = /^[a-zA-Z_]\w*(?:\.\w+)*$/;
// Three numbers, such as 1.0.3.
const VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;
// An icon's name; which names exist is the screen's business, so only the shape is checked.
const ICON = /^[a-z][a-zA-Z0-9]{0,30}$/;
// A public host name: dot-separated labels whose last one starts with a letter, so no IP address fits.
const HOST =
  /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;
// Endings that only mean something inside a private network.
const INTERNAL = /\.(?:local|localdomain|localhost|lan|home|internal|intranet|corp|private|arpa|ts\.net)$/; // prettier-ignore
// A picture held as data: no SVG, which can carry script.
const IMAGE = /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;
// A {name} slot in an address.
const SLOT = /\{([^{}]*)\}/g;

/** The kinds a setting may be. */
const SETTING_TYPES = ['text', 'number', 'boolean', 'choice'];
/** The kinds an entry field may be. */
const FIELD_TYPES = ['text', 'longtext', 'number', 'boolean', 'date', 'datetime', 'choice', 'image', 'days']; // prettier-ignore
/** The field kinds whose words a page's search matches: what a person typed or picked as words. */
export const SEARCHED_TYPES = ['text', 'longtext', 'choice'];
/**
 * The days a source's `where` can ask a date field for: today or later, before today, or in the
 * week (Monday to Sunday) today falls in. All counted as the person does (entryRows.ts).
 */
export const DATE_WORDS = ['upcoming', 'past', 'this-week'];
/** How a figure boils many rows down to one number. */
const AGGREGATES = ['latest', 'first', 'sum', 'count', 'avg', 'min', 'max'];
/** The chart shapes. */
const CHARTS = ['bar', 'line', 'donut'];

/**
 * The kinds of data a page can ask for without naming who has it (docs/EXTENSIONS.md, Kinds of
 * data). The person picks the source: their own entries, an installed extension or a service they
 * connect. The fields are the contract between every page and every source of the kind: a new
 * optional field may be added, and none may be renamed, retyped, removed or made required.
 * `actions` are what a tap may do to a row; smart home is the only kind with any.
 */
export const DATA_KINDS = {
  money: {
    label: 'Money',
    fields: [
      { id: 'date', label: 'Date', type: 'date', required: true },
      { id: 'name', label: 'What', type: 'text', required: true },
      // Money in is positive and money out negative, in whole units of the person's currency.
      { id: 'amount', label: 'Amount', type: 'number', required: true },
      { id: 'category', label: 'Category', type: 'text' },
    ],
    actions: [],
  },
  health: {
    label: 'Health',
    fields: [
      { id: 'date', label: 'Date', type: 'date', required: true },
      { id: 'measure', label: 'Measure', type: 'text', required: true },
      { id: 'value', label: 'Value', type: 'number', required: true },
      { id: 'unit', label: 'Unit', type: 'text' },
    ],
    actions: [],
  },
  meals: {
    label: 'Meals',
    fields: [
      { id: 'name', label: 'Name', type: 'text', required: true },
      { id: 'date', label: 'Planned for', type: 'date' },
      { id: 'meal', label: 'Meal', type: 'text' },
      { id: 'minutes', label: 'Minutes', type: 'number' },
      { id: 'serves', label: 'Serves', type: 'number' },
      { id: 'note', label: 'Note', type: 'longtext' },
    ],
    actions: [],
  },
  home: {
    label: 'Smart home',
    fields: [
      { id: 'name', label: 'Name', type: 'text', required: true },
      { id: 'kind', label: 'Kind', type: 'text' },
      { id: 'state', label: 'State', type: 'text', required: true },
      { id: 'reading', label: 'Reading', type: 'number' },
      { id: 'unit', label: 'Unit', type: 'text' },
    ],
    actions: ['on', 'off'],
  },
  printers: {
    label: '3D printers',
    fields: [
      { id: 'name', label: 'Name', type: 'text', required: true },
      { id: 'state', label: 'State', type: 'text', required: true },
      { id: 'job', label: 'Printing', type: 'text' },
      { id: 'progress', label: 'Percent done', type: 'number' },
      { id: 'minutesLeft', label: 'Minutes left', type: 'number' },
    ],
    actions: [],
  },
  watchlist: {
    label: 'Watchlist',
    fields: [
      { id: 'title', label: 'Title', type: 'text', required: true },
      { id: 'kind', label: 'Kind', type: 'text' },
      { id: 'status', label: 'Status', type: 'choice', options: ['To watch', 'Watching', 'Watched'] }, // prettier-ignore
      { id: 'rating', label: 'Rating', type: 'number' },
      { id: 'year', label: 'Year', type: 'number' },
    ],
    actions: [],
  },
};

/** The kind of data a page asks the person to pick a source for, or null. A page asks for one at most. */
export const pickedKind = (page) => (page.sources ?? []).find((s) => s.kind === 'pick')?.data ?? null; // prettier-ignore

/** The fields of a page's own entries: the file's, or the kind's when the page asks for one. */
export function pageFields(page) {
  const kind = pickedKind(page);
  return kind ? DATA_KINDS[kind].fields : (page.fields ?? []);
}

/**
 * The page with the person's choice applied. Over their own entries a picked source simply is an
 * entries source, so everything that works on entries works on it. Any other choice leaves the
 * source as it is, for the server to ask whoever was chosen. What the page reads beside it (a
 * Cortex query, an address, a connector) is not the choice's to change.
 */
export function resolvePage(page, choice) {
  if (choice !== 'own' || !pickedKind(page)) return page;
  const sources = page.sources.map((s) => {
    if (s.kind !== 'pick') return s;
    const { data: _data, ...rest } = s;
    return { ...rest, kind: 'entries' };
  });
  // A button that works on an outside thing means nothing on a row the person typed.
  const outside = new Set((page.actions ?? []).filter((a) => a.kind === 'run').map((a) => a.id));
  /** A copy of the blocks without those buttons. */
  const without = (blocks) =>
    blocks.map((b) => ({
      ...b,
      ...(b.actions ? { actions: b.actions.filter((id) => !outside.has(id)) } : {}),
      ...(b.type === 'section' ? { blocks: without(b.blocks) } : {}),
      ...(b.type === 'tabs' ? { tabs: b.tabs.map((t) => ({ ...t, blocks: without(t.blocks) })) } : {}), // prettier-ignore
    }));
  return { ...page, sources, fields: pageFields(page), blocks: without(page.blocks) };
}

/**
 * Every block and what it takes. `!` marks a required property. `bind` names a field of the rows of
 * the block's source; `bind:types` also says which field types fit when the source is the entries.
 */
const BLOCKS = {
  text: { text: 'text!' },
  note: { source: 'entries!', title: 'bind!', body: 'bind:text,longtext!' },
  list: { source: 'source!', title: 'bind!', subtitle: 'bind', meta: 'bind', actions: 'actions' },
  checklist: { source: 'entries!', title: 'bind!', done: 'bind:boolean!', actions: 'actions', clearTicked: 'flag' }, // prettier-ignore
  table: { source: 'source!', columns: 'columns!', actions: 'actions' },
  form: { fields: 'fields!', submit: 'label' },
  figure: { source: 'source!', label: 'label!', value: 'bind', aggregate: AGGREGATES, unit: 'label' }, // prettier-ignore
  chart: { source: 'source!', kind: CHARTS, x: 'bind!', y: 'bind!' },
  calendar: { source: 'source!', date: 'bind:date,datetime!', title: 'bind' },
  streak: { source: 'source!', days: 'bind:days!', title: 'bind' },
  timer: { minutes: 'minutes', minutesSetting: 'numberSetting', log: 'log' },
  countdown: { source: 'source!', date: 'bind:date,datetime!', title: 'bind!' },
  status: { source: 'source!', title: 'bind!', state: 'bind!', detail: 'bind', actions: 'actions' },
  cards: {
    source: 'source!',
    title: 'bind!',
    subtitle: 'bind',
    image: 'image',
    actions: 'actions',
  },
  section: { title: 'label!', blocks: 'blocks!' },
  tabs: { tabs: 'tabs!' },
};

/** A value from a file as short text for an error. `String()` throws on some objects; this cannot. */
const show = (v, max = 40) => (typeof v === 'string' ? v : (JSON.stringify(v) ?? 'nothing')).slice(0, max); // prettier-ignore

/** Why `value` is not one of the options, or null. The options may be anything in a bad file. */
const choiceProblem = (options, value) => {
  const list = Array.isArray(options) ? options.filter((o) => typeof o === 'string') : [];
  return list.includes(value) ? null : `must be one of ${list.join(', ')}`;
};

/** True for a plain `{...}` object: not null, not a list. */
const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/** True for a date written YYYY-MM-DD that the calendar really has. */
const isDate = (v) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  // Month 13 makes no date at all (asking it for text would throw); 30 February rolls into March.
  const day = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(v);
};

/** Why `host` may not be contacted by a page, or null when it is a public host name. */
export function publicHostProblem(host) {
  if (typeof host !== 'string' || !HOST.test(host) || INTERNAL.test(host))
    return `${show(host, 80)} is not a public host name (lowercase, no IP address, nothing internal)`; // prettier-ignore
  return null;
}

/** Why `value` does not fit the setting, or null. Used for defaults and for what the person types. */
export function settingProblem(setting, value) {
  if (setting.type === 'boolean')
    return typeof value === 'boolean' ? null : 'must be true or false';
  if (setting.type === 'number') return Number.isFinite(value) ? null : 'must be a number';
  if (typeof value !== 'string' || value.length > 200) return 'must be text of at most 200 characters'; // prettier-ignore
  return setting.type === 'choice' ? choiceProblem(setting.options, value) : null;
}

/** Why `value` does not fit the entry field, or null. */
export function fieldProblem(field, value) {
  switch (field.type) {
    case 'boolean':
      return typeof value === 'boolean' ? null : 'must be true or false';
    case 'number':
      return Number.isFinite(value) ? null : 'must be a number';
    case 'date':
      return isDate(value) ? null : 'must be a date, YYYY-MM-DD';
    case 'datetime':
      return typeof value === 'string' && isDate(value.slice(0, 10)) && !Number.isNaN(Date.parse(value)) // prettier-ignore
        ? null
        : 'must be a date and time, such as 2030-01-31T09:00';
    case 'days':
      return Array.isArray(value) && value.length <= 5000 && value.every(isDate) ? null : 'must be a list of dates'; // prettier-ignore
    case 'choice':
      return choiceProblem(field.options, value);
    case 'image':
      return typeof value === 'string' && value.length <= MAX_IMAGE_CHARS && IMAGE.test(value)
        ? null
        : 'must be a picture held as data (PNG, JPEG, WebP or GIF, at most 256 KB)';
    default: {
      // One line of text, or a long one.
      const max = field.type === 'longtext' ? 50_000 : 500;
      return typeof value === 'string' && value.length <= max ? null : `must be text of at most ${max} characters`; // prettier-ignore
    }
  }
}

/** True when a picture value is data rather than an address, so it may reach the screen. */
export const isImageData = (value) =>
  typeof value === 'string' && value.length <= MAX_IMAGE_CHARS && IMAGE.test(value);

/** Every block of a page, those inside sections and tabs included. */
export function allBlocks(blocks) {
  return blocks.flatMap((b) => [
    b,
    ...(b.type === 'section' ? allBlocks(b.blocks) : []),
    ...(b.type === 'tabs' ? b.tabs.flatMap((t) => allBlocks(t.blocks)) : []),
  ]);
}

/** The sorted, repeat-free form of a list. */
const unique = (list) => [...new Set(list)].sort();

/**
 * What a page asks for, shown to the person before it is added: the data it reads outside its own
 * entries, the hosts it contacts, the typed values it sends and the outside actions it can run.
 */
export function pageAccess(page) {
  const sources = page.sources ?? [];
  return {
    reads: unique(
      sources.flatMap(
        (s) =>
        s.kind === 'cortex' ? [`cortex:${s.query}`] : s.kind === 'connector' ? [`connector:${s.connector}:${s.query}`] : s.kind === 'pick' ? [`pick:${s.data}`] : [] // prettier-ignore
      )
    ),
    hosts: unique(page.hosts ?? []),
    sends: unique(
      (page.settings ?? []).filter((s) => s.sendsTo).map((s) => `${s.id}@${s.sendsTo}`)
    ),
    actions: unique(
      (page.actions ?? []).flatMap((a) =>
        a.kind === 'connector' ? [`connector:${a.connector}:${a.action}`] : a.kind === 'run' ? [`run:${pickedKind(page)}:${a.action}`] : []) // prettier-ignore
    ),
  };
}

/** What `wants` asks for that `had` did not: an update that adds any of this asks the person again. */
export function addedAccess(had, wants) {
  const more = (key) => (wants?.[key] ?? []).filter((x) => !(had?.[key] ?? []).includes(x));
  return { reads: more('reads'), hosts: more('hosts'), sends: more('sends'), actions: more('actions') }; // prettier-ignore
}

/** True when an access list asks for anything at all. */
export const asksForSomething = (access) => Object.values(access).some((list) => list.length > 0);

/**
 * Checks a page file. Answers `{ ok: true, page }` with a clean copy, or `{ ok: false, errors }`
 * where each error is "field: what is wrong". Never throws, whatever it is given: an extension's
 * pages are checked while the server starts, so a throw here would stop more than one page.
 */
export function validatePage(file) {
  try {
    return checkPage(file);
  } catch (err) {
    // The backstop for a shape nothing below foresaw: refused, like any other bad file.
    return { ok: false, errors: [`page: could not be checked (${err instanceof Error ? err.message : 'unknown'})`] }; // prettier-ignore
  }
}

/** The check itself; `validatePage` is the way in. */
function checkPage(file) {
  const errors = [];
  const fail = (path, message) => errors.push(`${path}: ${message}`);
  const done = () => ({ ok: false, errors: errors.slice(0, 50) });

  // A copy through JSON: what is checked is exactly what will be stored, with nothing live in it.
  let page;
  try {
    const json = JSON.stringify(file);
    if (json.length > MAX_PAGE_CHARS) fail('page', `is larger than ${MAX_PAGE_CHARS} characters`);
    else page = JSON.parse(json);
  } catch {
    fail('page', 'is not plain JSON');
  }
  if (errors.length) return done();
  if (!isObject(page)) {
    fail('page', 'must be an object');
    return done();
  }

  /** Refuses any property the format does not have, so nothing unchecked rides along. */
  const only = (obj, path, allowed) => {
    for (const key of Object.keys(obj))
      if (!allowed.includes(key)) fail(path ? `${path}.${key}` : key, 'not part of the format');
  };
  /** A required or optional piece of text within its length, matching a pattern when given. */
  const text = (value, path, { max = 60, pattern, optional = false } = {}) => {
    if (value === undefined && optional) return false;
    if (typeof value !== 'string' || !value.trim() || value.length > max) {
      fail(path, `must be text of 1 to ${max} characters`);
      return false;
    }
    if (pattern && !pattern.test(value)) {
      fail(path, `"${value.slice(0, 40)}" is not in the right form`);
      return false;
    }
    return true;
  };
  /** A list of objects (missing reads as empty when optional); anything else is one error. */
  const objects = (value, path, max, { optional = true } = {}) => {
    if (value === undefined && optional) return [];
    if (!Array.isArray(value) || value.length > max || !value.every(isObject)) {
      fail(path, `must be a list of at most ${max} objects`);
      return [];
    }
    return value;
  };
  /** Indexes things by id, refusing a bad or repeated one. */
  const byId = (list, path) => {
    const map = new Map();
    list.forEach((item, i) => {
      if (!text(item.id, `${path}[${i}].id`, { max: 32, pattern: ID })) return;
      if (map.has(item.id)) fail(`${path}[${i}].id`, `"${item.id}" is used twice`);
      map.set(item.id, item);
    });
    return map;
  };
  /** The options of a choice: some short, different pieces of text. */
  const options = (value, path) => {
    const ok = Array.isArray(value) && value.length > 0 && value.length <= 40 && value.every((o) => typeof o === 'string' && o.length > 0 && o.length <= 60) && new Set(value).size === value.length; // prettier-ignore
    if (!ok) fail(path, 'must be a list of 1 to 40 different words or phrases');
    return ok;
  };

  // The card that says what the page is.
  only(page, '', ['format', 'id', 'name', 'icon', 'version', 'author', 'change', 'description', 'search', 'hosts', 'settings', 'fields', 'sources', 'actions', 'blocks']); // prettier-ignore
  if (page.format !== PAGE_FORMAT) fail('format', `must be ${PAGE_FORMAT}`);
  text(page.id, 'id', { max: 40, pattern: PAGE_ID });
  text(page.name, 'name', { max: 24 });
  text(page.icon, 'icon', { max: 31, pattern: ICON });
  text(page.version, 'version', { max: 14, pattern: VERSION });
  text(page.author, 'author', { max: 60 });
  text(page.change, 'change', { max: 200 });
  text(page.description, 'description', { max: 200, optional: true });

  // The hosts it may contact, declared up front.
  let hosts = [];
  if (page.hosts !== undefined) {
    if (!Array.isArray(page.hosts) || page.hosts.length > 8)
      fail('hosts', 'must be a list of at most 8 host names'); // prettier-ignore
    else {
      hosts = page.hosts;
      hosts.forEach((host, i) => {
        const problem = publicHostProblem(host);
        if (problem) fail(`hosts[${i}]`, problem);
      });
    }
  }

  // Settings the person can change. `sendsTo` is the one way a typed value may leave.
  const settingList = objects(page.settings, 'settings', 20);
  const settings = byId(settingList, 'settings');
  settingList.forEach((s, i) => {
    const at = `settings[${i}]`;
    only(s, at, ['id', 'label', 'type', 'options', 'default', 'hint', 'sendsTo']);
    text(s.label, `${at}.label`);
    text(s.hint, `${at}.hint`, { max: 200, optional: true });
    if (!SETTING_TYPES.includes(s.type)) {
      fail(`${at}.type`, `must be one of ${SETTING_TYPES.join(', ')}`);
      return;
    }
    if (s.type === 'choice') {
      if (!options(s.options, `${at}.options`)) return;
    } else if (s.options !== undefined) fail(`${at}.options`, 'only a choice has options');
    if (s.default !== undefined) {
      const problem = settingProblem(s, s.default);
      if (problem) fail(`${at}.default`, problem);
    }
    if (s.sendsTo === undefined) return;
    if (s.type === 'boolean') fail(`${at}.sendsTo`, 'a true or false setting is never sent');
    if (!hosts.includes(s.sendsTo)) fail(`${at}.sendsTo`, `${show(s.sendsTo, 80)} is not in hosts`); // prettier-ignore
  });

  // The fields of the page's own entries.
  // A page that asks for a kind of data keeps its entries in that kind's fields, so the same blocks
  // draw the person's entries and a connected service alike.
  const picks = Array.isArray(page.sources) ? page.sources.filter((s) => isObject(s) && s.kind === 'pick') : []; // prettier-ignore
  const asked = [...new Set(picks.map((s) => s.data))].filter((k) => typeof k === 'string' && Object.hasOwn(DATA_KINDS, k)); // prettier-ignore
  if (picks.length && page.fields !== undefined) fail('fields', 'come from the kind of data this page asks for, so it lists none'); // prettier-ignore
  if (asked.length > 1) fail('sources', 'a page may ask for one kind of data only');
  const fieldList = objects(asked.length ? DATA_KINDS[asked[0]].fields : page.fields, 'fields', 30);
  const fields = byId(fieldList, 'fields');
  fieldList.forEach((f, i) => {
    const at = `fields[${i}]`;
    only(f, at, ['id', 'label', 'type', 'options', 'required', 'start']);
    text(f.label, `${at}.label`);
    if (!FIELD_TYPES.includes(f.type)) fail(`${at}.type`, `must be one of ${FIELD_TYPES.join(', ')}`); // prettier-ignore
    if (f.type === 'choice') options(f.options, `${at}.options`);
    else if (f.options !== undefined) fail(`${at}.options`, 'only a choice has options');
    if (f.required !== undefined && typeof f.required !== 'boolean') fail(`${at}.required`, 'must be true or false'); // prettier-ignore
    if (f.start === undefined) return;
    // What a new entry's field starts on: the moment it is, or one of a choice's own options. A
    // fixed date would be wrong the next day, and nothing else has a value worth assuming.
    if (f.type === 'date') {
      if (f.start !== 'today') fail(`${at}.start`, 'a date can only start on today');
    } else if (f.type === 'datetime') {
      if (f.start !== 'now') fail(`${at}.start`, 'a date and time can only start on now');
    } else if (f.type === 'choice') {
      const problem = choiceProblem(f.options, f.start);
      if (problem) fail(`${at}.start`, problem);
    } else fail(`${at}.start`, 'only a date, a date and time or a choice has a starting value');
  });
  /** A reference to one of the page's own fields. */
  const fieldRef = (value, path, types) => {
    const field = typeof value === 'string' ? fields.get(value) : undefined;
    if (!field) fail(path, `no field "${show(value)}"`);
    else if (types && !types.includes(field.type)) fail(path, `"${value}" must be a ${types.join(' or ')} field`); // prettier-ignore
  };

  /** An https address on a declared host, whose only slots are settings sent to that very host. */
  const address = (url, path) => {
    if (typeof url !== 'string' || url.length > 500 || !url.startsWith('https://')) {
      fail(path, 'must be an https address of at most 500 characters');
      return;
    }
    // The host is written out in full: a slot, a user name or a port there could aim anywhere.
    const authority = url.slice('https://'.length).split(/[/?#]/)[0];
    const filled = url.replace(SLOT, 'x');
    let parsed;
    try {
      parsed = new URL(filled);
    } catch {
      parsed = null;
    }
    if (
      /[{}@:\\]/.test(authority) ||
      /[{}#\s]/.test(filled) ||
      parsed?.hostname !== authority.toLowerCase()
    ) {
      // prettier-ignore
      fail(path, 'must be a plain address: the host written out, no user name, port or #');
      return;
    }
    if (!hosts.includes(parsed.hostname)) fail(path, `${parsed.hostname} is not in hosts`);
    for (const [slot, name] of url.matchAll(SLOT)) {
      if (settings.get(name)?.sendsTo !== parsed.hostname)
        fail(path, `${slot} may not go in an address; only a setting with sendsTo "${parsed.hostname}" can`); // prettier-ignore
    }
  };

  /** One condition on rows: a field that equals a value, or a date field on certain days. */
  const condition = (c, path) => {
    if (c.when !== undefined && c.equals !== undefined) {
      fail(path, 'takes equals or when, not both');
      return;
    }
    const dated = c.when !== undefined;
    only(c, path, ['field', dated ? 'when' : 'equals']);
    fieldRef(c.field, `${path}.field`, dated ? ['date', 'datetime'] : undefined);
    if (dated) {
      const problem = choiceProblem(DATE_WORDS, c.when);
      if (problem) fail(`${path}.when`, problem);
    } else if (!['string', 'number', 'boolean'].includes(typeof c.equals))
      fail(`${path}.equals`, 'must be a plain value');
  };
  /**
   * A source's `where`: one condition, or a list of two that holds one of each. Kept that narrow on
   * purpose, so it never grows into a query language.
   */
  const where = (value, path) => {
    const listed = Array.isArray(value);
    const list = listed ? value : [value];
    if (!list.length || list.length > 2 || !list.every(isObject)) {
      fail(path, 'must be {field, equals}, {field, when}, or a list of one of each');
      return;
    }
    if (list.length === 2 && (list[0].when === undefined) === (list[1].when === undefined))
      fail(path, 'a list holds one equals and one when');
    list.forEach((c, n) => condition(c, listed ? `${path}[${n}]` : path));
  };

  // Where the blocks get their data.
  const sourceList = objects(page.sources, 'sources', 8);
  const sources = byId(sourceList, 'sources');
  sourceList.forEach((s, i) => {
    const at = `sources[${i}]`;
    /** Literal parameters for a query: a source never takes its input from another's data. */
    const params = (value) => {
      if (value === undefined) return;
      const ok = isObject(value) && Object.entries(value).every(([k, v]) => ID.test(k) && ['string', 'number', 'boolean'].includes(typeof v)); // prettier-ignore
      if (!ok) fail(`${at}.params`, 'must be an object of plain values');
    };
    if (s.kind === 'entries' || s.kind === 'pick') {
      only(s, at, ['id', 'kind', 'where', 'sort', 'limit', ...(s.kind === 'pick' ? ['data'] : [])]);
      if (s.kind === 'pick') {
        const problem = choiceProblem(Object.keys(DATA_KINDS), s.data);
        if (problem) fail(`${at}.data`, problem);
      } else if (picks.length)
        fail(at, 'a page that asks for a kind of data keeps its own entries in the kind, so it has no entries source'); // prettier-ignore
      else if (!fields.size) fail(at, 'a page with entries needs fields');
      if (s.where !== undefined) where(s.where, `${at}.where`);
      if (s.sort !== undefined) {
        if (!isObject(s.sort)) fail(`${at}.sort`, 'must be {field, dir}');
        else {
          only(s.sort, `${at}.sort`, ['field', 'dir']);
          // `_created` is when the entry was added. Only entries have it, so a picked source, which
          // may be served by an outside service, cannot be sorted by it.
          if (s.kind !== 'entries' || s.sort.field !== '_created')
            fieldRef(s.sort.field, `${at}.sort.field`);
          if (!['asc', 'desc'].includes(s.sort.dir)) fail(`${at}.sort.dir`, 'must be asc or desc');
        }
      }
      if (s.limit !== undefined && !(Number.isInteger(s.limit) && s.limit >= 1 && s.limit <= 500)) fail(`${at}.limit`, 'must be 1 to 500'); // prettier-ignore
    } else if (s.kind === 'cortex') {
      only(s, at, ['id', 'kind', 'query', 'params']);
      text(s.query, `${at}.query`, { pattern: OUTSIDE_NAME });
      params(s.params);
    } else if (s.kind === 'connector') {
      only(s, at, ['id', 'kind', 'connector', 'query', 'params']);
      text(s.connector, `${at}.connector`, { pattern: OUTSIDE_NAME });
      text(s.query, `${at}.query`, { pattern: OUTSIDE_NAME });
      params(s.params);
    } else if (s.kind === 'http') {
      only(s, at, ['id', 'kind', 'url', 'rows', 'every']);
      address(s.url, `${at}.url`);
      text(s.rows, `${at}.rows`, { max: 100, pattern: PATH, optional: true });
      // Seconds between asks: a minute at the least, a day at the most.
      if (s.every !== undefined && !(Number.isInteger(s.every) && s.every >= 60 && s.every <= 86_400)) fail(`${at}.every`, 'must be 60 to 86400 seconds'); // prettier-ignore
    } else fail(`${at}.kind`, 'must be entries, pick, cortex, connector or http');
  });

  // A search over the page's own entries needs entries, and words in them to match.
  if (page.search !== undefined) {
    if (typeof page.search !== 'boolean') fail('search', 'must be true or false');
    else if (page.search && !sourceList.some((s) => s.kind === 'entries' || s.kind === 'pick'))
      fail('search', 'needs an entries source to search');
    else if (page.search && !fieldList.some((f) => SEARCHED_TYPES.includes(f.type)))
      fail('search', 'needs a text, longtext or choice field to match');
  }

  // Things a button on a row can do.
  const actionList = objects(page.actions, 'actions', 20);
  const actions = byId(actionList, 'actions');
  actionList.forEach((a, i) => {
    const at = `actions[${i}]`;
    text(a.label, `${at}.label`);
    if (a.kind === 'set') {
      only(a, at, ['id', 'label', 'kind', 'field', 'value']);
      const field = fields.get(a.field);
      if (!field) fail(`${at}.field`, `no field "${show(a.field)}"`);
      else {
        const problem = fieldProblem(field, a.value);
        if (problem) fail(`${at}.value`, problem);
      }
    } else if (a.kind === 'delete') only(a, at, ['id', 'label', 'kind']);
    else if (a.kind === 'connector') {
      only(a, at, ['id', 'label', 'kind', 'connector', 'action']);
      text(a.connector, `${at}.connector`, { pattern: OUTSIDE_NAME });
      text(a.action, `${at}.action`, { pattern: OUTSIDE_NAME });
    } else if (a.kind === 'run') {
      only(a, at, ['id', 'label', 'kind', 'action']);
      const known = asked.length ? DATA_KINDS[asked[0]].actions : [];
      if (!known.includes(a.action))
        fail(`${at}.action`, `${show(asked[0] ?? 'this page')} has no action "${show(a.action)}"`); // prettier-ignore
      else text(a.action, `${at}.action`, { pattern: OUTSIDE_NAME });
    } else fail(`${at}.kind`, 'must be set, delete, run or connector');
  });

  // The blocks, with a cap on how many and how deeply they nest.
  let count = 0;
  const blocks = (value, path, depth) => {
    const list = objects(value, path, 40, { optional: false });
    if (Array.isArray(value) && value.length === 0) fail(path, 'needs at least one block');
    list.forEach((block, i) => blockAt(block, `${path}[${i}]`, depth));
  };
  /** One block: every property is one its type takes, and every binding points at something real. */
  const blockAt = (block, at, depth) => {
    if (++count > 60) {
      if (count === 61) fail(at, 'a page holds at most 60 blocks');
      return;
    }
    if (typeof block.type !== 'string' || !Object.hasOwn(BLOCKS, block.type)) {
      fail(`${at}.type`, `unknown block "${show(block.type)}"`);
      return;
    }
    const spec = BLOCKS[block.type];
    only(block, at, ['type', ...Object.keys(spec)]);
    // The source is looked up first: what a binding may name depends on it. A picked source has
    // the kind's fields whoever serves it, so its bindings are checked like the page's own.
    const source = sources.get(block.source);
    const known = source?.kind === 'entries' || source?.kind === 'pick';
    for (const [prop, rule] of Object.entries(spec)) {
      const value = block[prop];
      const path = `${at}.${prop}`;
      // A list rule is a choice of words; `figure.aggregate` may be left out, a chart's kind may not.
      if (Array.isArray(rule)) {
        if (value === undefined && prop !== 'kind') continue;
        if (!rule.includes(value)) fail(path, `must be one of ${rule.join(', ')}`);
        continue;
      }
      const required = rule.endsWith('!');
      const [kind, types] = rule.replace('!', '').split(':');
      if (value === undefined) {
        if (required) fail(path, 'is missing');
        continue;
      }
      if (kind === 'flag') {
        if (typeof value !== 'boolean') fail(path, 'must be true or false');
      } else if (kind === 'text') text(value, path, { max: 2000 });
      else if (kind === 'label') text(value, path);
      else if (kind === 'source' || kind === 'entries') {
        if (!source) fail(path, `no source "${show(value)}"`);
        else if (kind === 'entries' && source.kind !== 'entries') fail(path, 'must be an entries source: this block changes what it shows'); // prettier-ignore
      } else if (kind === 'bind' || kind === 'image') {
        if (!source) continue;
        if (known) {
          // The row's own stamps may be shown but are not fields a person fills in.
          if (kind === 'bind' && !types && (value === '_created' || value === '_updated')) continue;
          fieldRef(value, path, kind === 'image' ? ['image'] : types?.split(','));
        } else {
          // A picture's field is a plain name, so the server can swap the address for the picture.
          const pattern = kind === 'image' ? ID : PATH;
          text(value, path, { max: 100, pattern });
        }
      } else if (kind === 'actions') {
        if (!Array.isArray(value) || value.length > 4) {
          fail(path, 'must be a list of at most 4 action ids');
          continue;
        }
        value.forEach((id, n) => {
          const action = actions.get(id);
          if (!action) fail(`${path}[${n}]`, `no action "${show(id)}"`);
          else if (action.kind === 'connector') {
            // The row's id goes back only to the connector it came from.
            if (source?.kind !== 'connector' || source.connector !== action.connector)
              fail(`${path}[${n}]`, `"${id}" only works on rows from connector ${action.connector}`);
          } else if (action.kind === 'run') {
            if (source?.kind !== 'pick') fail(`${path}[${n}]`, `"${id}" only works on rows of a picked source`); // prettier-ignore
          } else if (source && !known) fail(`${path}[${n}]`, `"${id}" only works on the page's own entries`); // prettier-ignore
        });
      } else if (kind === 'columns') {
        const columns = objects(value, path, 8, { optional: false });
        if (Array.isArray(value) && value.length === 0) fail(path, 'needs at least one column');
        columns.forEach((c, n) => {
          only(c, `${path}[${n}]`, ['field', 'label']);
          text(c.label, `${path}[${n}].label`);
          if (known) fieldRef(c.field, `${path}[${n}].field`);
          else text(c.field, `${path}[${n}].field`, { max: 100, pattern: PATH });
        });
      } else if (kind === 'fields') {
        if (!Array.isArray(value) || value.length < 1 || value.length > 20)
          fail(path, 'must list 1 to 20 field ids'); // prettier-ignore
        else value.forEach((f, n) => fieldRef(f, `${path}[${n}]`));
      } else if (kind === 'minutes') {
        if (!(Number.isInteger(value) && value >= 1 && value <= 600)) fail(path, 'must be 1 to 600 minutes'); // prettier-ignore
      } else if (kind === 'numberSetting') {
        if (settings.get(value)?.type !== 'number') fail(path, 'must name a number setting');
      } else if (kind === 'log') {
        // A timer's minutes are not money, meals or anything else a kind holds.
        if (picks.length) fail(path, 'a page that asks for a kind of data cannot log a timer');
        else if (!isObject(value)) fail(path, 'must be {date, minutes}');
        else {
          only(value, path, ['date', 'minutes']);
          fieldRef(value.date, `${path}.date`, ['date']);
          fieldRef(value.minutes, `${path}.minutes`, ['number']);
        }
      } else if (kind === 'blocks' || kind === 'tabs') {
        // Sections and tabs may hold each other, but only so deep.
        if (depth >= 3) fail(path, 'is nested too deeply');
        else if (kind === 'blocks') blocks(value, path, depth + 1);
        else {
          const tabs = objects(value, path, 6, { optional: false });
          if (Array.isArray(value) && value.length < 2) fail(path, 'needs 2 to 6 tabs');
          tabs.forEach((tab, n) => {
            only(tab, `${path}[${n}]`, ['title', 'blocks']);
            text(tab.title, `${path}[${n}].title`, { max: 24 });
            blocks(tab.blocks, `${path}[${n}].blocks`, depth + 1);
          });
        }
      }
    }
    if (block.type === 'timer' && (block.minutes === undefined) === (block.minutesSetting === undefined)) fail(at, 'needs minutes or minutesSetting, one of the two'); // prettier-ignore
    if (block.type === 'form' && !fields.size) fail(at, 'a form needs fields');
    if (block.type === 'figure' && block.value === undefined && block.aggregate !== 'count') fail(`${at}.value`, 'is missing (only a count needs none)'); // prettier-ignore
  };
  blocks(page.blocks, 'blocks', 1);

  return errors.length ? done() : { ok: true, page };
}
