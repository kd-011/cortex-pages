# The page file

`page.json` says what a page holds and shows. It is data, never code. This is a copy of the format reference in Cortex; `lib/pageFile.mjs` is the check that decides. Anything not listed here is refused. A file is at most 64 KB of JSON.

The library also requires `description`.

```json
{
  "format": 1,
  "id": "weather",
  "name": "Weather",
  "icon": "sun",
  "version": "1.0.0",
  "author": "you",
  "change": "First version",
  "description": "The week ahead for your town.",
  "hosts": ["api.example.com"],
  "settings": [{ "id": "town", "label": "Town", "type": "text", "sendsTo": "api.example.com" }],
  "sources": [{ "id": "days", "kind": "http", "url": "https://api.example.com/v1/forecast?town={town}", "rows": "daily" }],
  "blocks": [{ "type": "table", "source": "days", "columns": [{ "field": "date", "label": "Day" }, { "field": "max", "label": "High" }] }]
}
```

## The file

| Key | Holds |
|---|---|
| `format` | `1` |
| `id` | 2 to 40 lowercase letters, digits and dashes, starting with a letter |
| `name`, `icon`, `version` | Up to 24 characters; an icon name; three numbers such as `1.0.3` |
| `author`, `change`, `description` | Who made it, what this version changed, and an optional line about it |
| `search` | Optional `true`: a search field over the page's own entries. Needs an `entries` (or `pick`) source and a `text`, `longtext` or `choice` field |
| `hosts` | Up to 8 public host names the page may contact. No IP address, nothing internal |
| `settings` | Up to 20: `id`, `label`, `type` (`text`, `number`, `boolean`, `choice`), `options`, `default`, `hint`, `sendsTo` |
| `fields` | Up to 30 entry fields: `id`, `label`, `type` (`text`, `longtext`, `number`, `boolean`, `date`, `datetime`, `choice`, `image`, `days`), `options`, `required`, `start` |
| `sources` | Up to 8, below |
| `actions` | Up to 20: `id`, `label`, and `kind` `set` (`field`, `value`), `delete`, `run` (`action`, below) or `connector` (`connector`, `action`) |
| `blocks` | Up to 60 in all, sections and tabs nested at most 3 deep |

## Sources

| `kind` | Takes | Reads |
|---|---|---|
| `entries` | `where` (see Filtering rows), `sort` (`field` or `_created`, `dir` `asc` or `desc`), `limit` up to 500 | The page's own entries. `_created` is when the entry was added: `desc` is newest first, `asc` oldest first |
| `pick` | `data` (a kind, below), `where`, `sort`, `limit` | Whatever the person chose for that kind |
| `cortex` | `query`, `params` | A named read-only Cortex query: the six below, or one of the chat chart queries, whose rows are `series`, `label`, `value`, `unit` |
| `connector` | `connector`, `query` | A built-in connector by name (`home-assistant`, `hotend`, `recipes`), its query being its kind of data. Prefer `pick`, which works for anyone |
| `http` | `url`, `rows` (where the list sits in the answer), `every` (60 to 86400 seconds, default 900) | A public https address on a declared host |

### Filtering rows

`where` on an `entries` or `pick` source holds one condition, or a list of two with one of each kind. A row has to pass both.

| Condition | Keeps |
|---|---|
| `{ "field": "category", "equals": "Bill" }` | Rows whose field is exactly that value. A missing true-or-false field reads as `false` |
| `{ "field": "date", "when": "upcoming" }` | Today or later |
| `{ "field": "date", "when": "past" }` | Before today |
| `{ "field": "date", "when": "this-week" }` | Monday to Sunday of the week today is in |

```json
"where": [{ "field": "date", "when": "upcoming" }, { "field": "category", "equals": "Bill" }]
```

`when` needs a `date` or `datetime` field; another word, another field type, both `equals` and `when` in one condition, or two of a kind are refused. Days are counted in the time zone in the person's Profile, and weeks start on Monday, as the `calendar` block draws them. A date and time written without a zone is the person's own clock; one ending in `Z` or an offset is moved to their zone first. A row whose date is missing or unreadable is left out. Conditions apply before `sort` and `limit`, the same for own entries and a chosen source. The page library's preview ignores `when`, since sample dates go by.

`params` are literal values written in the file. A `{name}` slot in a `url` may only name a setting whose `sendsTo` is that URL's host, written out in full. That is the one way anything the person holds leaves the machine: no entry, query row or connector row can go into an address. There are no links or image addresses in the format.

## Kinds of data

A page with a `pick` source asks for a kind of data, not a service, and the person chooses where it comes from. A page asks for one kind, declares no `fields` (its own entries take the kind's) and has no `entries` source beside it. Bindings are checked against these fields; `*` is always there.

| `data` | Fields | Can be connected to |
|---|---|---|
| `money` | `date`*, `name`*, `amount`* (out is negative, in whole units of the person's currency), `category` | An extension |
| `health` | `date`*, `measure`*, `value`*, `unit` | An extension |
| `meals` | `name`*, `date`, `meal`, `minutes`, `serves`, `note` | Recipes |
| `home` | `name`*, `kind`, `state`*, `reading`, `unit` | Home Assistant |
| `printers` | `name`*, `state`*, `job`, `progress` (0 to 100), `minutesLeft` | Hotend |
| `watchlist` | `title`*, `kind`, `status`, `rating`, `year` | Nothing yet |

- **My own entries** is always the first choice and needs no service. Choosing another source never touches them, so switching back finds them all.
- Until something is chosen the page shows the choice in place of its blocks. It is changed later in Page settings, or from chat (`page_change` with `source`).
- A `pick` source takes `where` like an entries source, so upcoming bills are `money` with `date` `upcoming` and `category` `Bill`.
- `state` reads on its own (`21.5 °C`, `closed`), so a page can show it alone; `reading` and `unit` are there for a chart. A money `amount` is drawn with its cents.
- Rows from an extension or a service are held to the fields above. Anything else they carry is dropped before it reaches the page.
- A `form`, and `set` and `delete` actions, work on the person's own entries and are not drawn over another source.
- A `run` action does something at the connected service. Only `home` has any: `on` and `off`. It is a button on rows whose thing takes it now, and runs only when the signed-in person taps it: chat, jobs and the page itself cannot.

```json
"sources": [{ "id": "things", "kind": "pick", "data": "home" }],
"actions": [{ "id": "off", "label": "Turn off", "kind": "run", "action": "off" }]
```

## Cortex queries

Each reads what the Ops screens read. An instance without the feature gives no rows, not an error.

| `query` | Row fields |
|---|---|
| `costs` | `name`, `category`, `project`, `monthly` (AUD), `amount`, `currency`, `period`, `renews` |
| `usage` | `name`, `used`, `left` (percent), `resets`, `state` (`ok`, `warning`) |
| `uptime` | `name`, `group`, `state` (`up`, `down`), `ms` |
| `bugs` | `title`, `app`, `severity`, `count`, `status`, `last` (open bugs only) |
| `jobs` | `name`, `state`, `schedule`, `last`, `next` |
| `backups` | `name`, `state`, `detail`, `last`, `next` |

## Blocks

Words in the Takes column name a source, a field of its rows, entry fields, or action ids.

| `type` | Takes (`?` is optional) |
|---|---|
| `text` | `text` |
| `note` (text and note editor) | `source` (entries), `title?`, `body` |
| `list` | `source`, `title`, `subtitle?`, `meta?`, `actions?` |
| `checklist` | `source` (entries), `title`, `done` (a boolean field), `actions?`, `clearTicked?` (`true`) |
| `table` | `source`, `columns` (`field`, `label`), `actions?` |
| `form` | `fields`, `submit?` |
| `figure` | `source`, `label`, `value?`, `aggregate?` (`latest`, `first`, `sum`, `count`, `avg`, `min`, `max`), `unit?` |
| `chart` | `source`, `kind` (`bar`, `line`, `donut`), `x`, `y` |
| `calendar` | `source`, `date`, `title?` |
| `streak` | `source`, `days` (a `days` field), `title?` |
| `timer` | `minutes` or `minutesSetting`, `log?` (`date`, `minutes` fields) |
| `countdown` | `source`, `date`, `title` |
| `status` (status rows) | `source`, `title`, `state`, `detail?`, `actions?` |
| `cards` (image cards) | `source`, `title`, `subtitle?`, `image?`, `actions?` |
| `section` | `title`, `blocks` |
| `tabs` | `tabs`: 2 to 6 of `title`, `blocks` |

A `set` or `delete` action only works on rows from the page's own entries, a `run` action on rows of a `pick` source, and a `connector` action on rows from that connector.

## On screen

A row from the page's own entries opens to edit, and can always be deleted (with Undo), whether or not the page declares a `delete` action. Its `set` actions are buttons in that sheet, on cards, and the first is what a swipe offers. A page with fields, entries and no `form` block gets an Add button in its header. A `form` sends what its fields hold; a `note` is written in the same sheet as any entry; `timer` with `log` adds an entry when it ends. `chart` adds rows with the same `x` together; `figure` shows the newest value unless `aggregate` says otherwise. An icon name Cortex does not have draws as a note. A `run` action is a button on a list, table, status or card row. A `connector` action has no button.

**Search** (`"search": true`) is one field over the whole page. It matches the words typed, in any case, anywhere inside a `text`, `longtext` or `choice` field of an entry. It runs on the device over every entry the page holds, before any `where`, `sort` or `limit`, so it finds rows that were not drawn, and the words are never sent, stored or put in an address. Every block over entries narrows with it, figures and charts included; blocks over other sources do not. A calendar shows its matches as a list, latest first, or nothing when a `list`, `note`, `table`, `checklist` or `cards` block beside it (not in another tab) already shows them all. When nothing matches the page says so once. A card has no search field, nor does a page whose data comes from a chosen service.

**Clear ticked** (`"clearTicked": true` on a `checklist`) is one button under the list, there only while a row is ticked. It removes every ticked row of the checklist's source, rows past its `limit` or not yet drawn included (during a search, only matching rows), says how many and offers Undo. It goes through the same offline queue as any delete. A card has no button.

**Starting values** (`start` on a field): `"today"` on a `date`, `"now"` on a `datetime`, or one of its own `options` on a `choice`. Anything else is refused. A `form` and the Add sheet open on it and the person can change it; an existing entry is never touched, and entries added from chat get no starting values. A form is not added on starting values nobody touched, unless every field it has starts on one.

**Read time** needs nothing in the file. A page showing rows from anywhere but its own entries says once, above its blocks, when they were read (`Read 12 Jan, 3:04 pm`, in the person's time zone). A reused answer keeps the time of the original read, and with several sources it is the oldest on screen. When a refresh cannot be made and a kept copy is shown, the line starts `Offline.` or `Could not refresh.`. A source that fails shows its reason and Retry instead of rows, and adds no time. A card counts only the block it draws.

A page is drawn full, as a side pane, as a tab or as a card; a card shows the one block that says most at a glance (a figure first, plain text last).

## What the person is shown

Before adding a page, a person sees what it reads (Cortex queries, connectors and the kind of data they pick a source for), the hosts it contacts, the typed values it sends and the outside actions it can run. `index.json` carries the same list for each page. An update that adds to it asks again.
