# Cortex pages

The shared library of pages for Cortex. Each page is one folder, described by a file of blocks and data sources that Cortex draws. `index.json` lists them all.

A page here carries its layout only, never anyone's data. Everything here is public and stays in the git history, even after it is removed.

## Add a page

1. Fork this repo and copy `test/samples/pages/packing-list/` to `pages/<your-id>/`.
2. Edit the files (below). Make up every bit of sample data: never paste your own.
3. Run `node scripts/build-index.mjs`, then `node scripts/check.mjs`. Node 20 or newer, nothing to install.
4. Commit the folder and `index.json`, and open a pull request. It is reviewed before it is published.

A pull request from a fork that touches a page or a setup may change only their folders and `index.json`.

To update a page, raise its `version` and say what changed in `change`. That goes for any file in the folder, previews included. An id never changes.

## A page folder

All five files are required, and nothing else may be in the folder.

| File | Holds | Largest |
|---|---|---|
| `page.json` | The page itself: [docs/PAGE-FORMAT.md](docs/PAGE-FORMAT.md). `id` is the folder name, and `description` is required: it is the summary people read | 96 KB |
| `listing.json` | `{ "category": "daily" }`, one lowercase word | 4 KB |
| `sample.json` | Invented data to draw a preview from | 64 KB |
| `preview-phone.png` | The page on a phone, 390x844 | 512 KB |
| `preview-desktop.png` | The page on a desktop, 1440x900 | 512 KB |

`sample.json`:

```json
{
  "invented": true,
  "settings": { "town": "Springfield" },
  "sources": { "items": [{ "item": "Passport", "packed": true }] }
}
```

`invented` must be `true`. `sources` has rows for every source of the page, at most 200 each. Rows of the page's own entries must fit its fields. A picture is a `data:` value, never an address. `settings` is optional.

Previews are plain PNGs taken from the sample data: no text chunks, EXIF or animation. A normal screenshot is fine.

## A starter setup

`setups/<id>/setup.json` names pages that go together. It carries no data.

```json
{
  "format": 1,
  "id": "travel",
  "name": "Travel",
  "summary": "The pages for getting out the door.",
  "author": "you",
  "version": "1.0.0",
  "change": "First version",
  "pages": ["packing-list"]
}
```

`name` is up to 40 characters, `summary` 140, `author` 60, `change` 200. `pages` is 1 to 40 ids of pages in this library. Any other field is refused.

## What the checks refuse

- A host the page does not declare, or a value that would leave the machine some other way.
- An id that changed or vanished, or a folder that changed without a higher version.
- Files a folder does not hold, links, anything over its size limit.
- Likely secrets and card numbers, email addresses (use `@example.com`), home paths, private network addresses, invisible characters.
- A stale `index.json`.

The checks catch the obvious. They do not replace reading your own files, and looking at your own previews, before you send them.

## For maintainers

- Read every page before merging and look at both previews: a picture cannot be scanned for secrets.
- A fork's pull request is checked by main's workflow and main's code, so it cannot edit its own check. A green tick still says nothing about code: review any change outside `pages/`, `setups/` and `index.json` as code.
- In the repo's Actions settings, require approval for all outside contributors: a fork can still add a workflow of its own.
- To withdraw a page, delete its folder and add `"pages/<id>"` to `retired.json`. The id cannot be used again.
- `lib/pageFile.mjs` is a copy of Cortex's validator. `node scripts/check-validator.mjs <cortex folder>` says when they differ.

How it is built: [docs](docs/README.md). Licence: MIT.
