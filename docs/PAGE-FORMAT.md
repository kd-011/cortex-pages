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
| `hosts` | Up to 8 public host names the page may contact. No IP address, nothing internal |
| `settings` | Up to 20: `id`, `label`, `type` (`text`, `number`, `boolean`, `choice`), `options`, `default`, `hint`, `sendsTo` |
| `fields` | Up to 30 entry fields: `id`, `label`, `type` (`text`, `longtext`, `number`, `boolean`, `date`, `datetime`, `choice`, `image`, `days`), `options`, `required` |
| `sources` | Up to 8, below |
| `actions` | Up to 20: `id`, `label`, and `kind` `set` (`field`, `value`), `delete`, or `connector` (`connector`, `action`) |
| `blocks` | Up to 60 in all, sections and tabs nested at most 3 deep |

## Sources

| `kind` | Takes | Reads |
|---|---|---|
| `entries` | `where` (`field`, `equals`), `sort` (`field`, `dir`), `limit` up to 500 | The page's own entries |
| `cortex` | `query`, `params` | A named read-only Cortex query, the same set as chat charts. Rows are `series`, `label`, `value`, `unit` |
| `connector` | `connector`, `query`, `params` | A connector the person set up. None exists yet, so this reads as a failed source |
| `http` | `url`, `rows` (where the list sits in the answer), `every` (60 to 86400 seconds, default 900) | A public https address on a declared host |

`params` are literal values written in the file. A `{name}` slot in a `url` may only name a setting whose `sendsTo` is that URL's host, written out in full. That is the one way anything the person holds leaves the machine: no entry, query row or connector row can go into an address. There are no links or image addresses in the format.

## Blocks

Words in the Takes column name a source, a field of its rows, entry fields, or action ids.

| `type` | Takes (`?` is optional) |
|---|---|
| `text` | `text` |
| `note` (text and note editor) | `source` (entries), `title?`, `body` |
| `list` | `source`, `title`, `subtitle?`, `meta?`, `actions?` |
| `checklist` | `source` (entries), `title`, `done` (a boolean field), `actions?` |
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

A `set` or `delete` action only works on rows from the page's own entries; a `connector` action only on rows from that connector.

## What the person is shown

Before adding a page, a person sees what it reads (Cortex queries and connectors), the hosts it contacts, the typed values it sends and the outside actions it can run. `index.json` carries the same list for each page. An update that adds to it asks again.
