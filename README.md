# Cortex pages

The shared library of pages for Cortex. Each page is one folder, described by a file of blocks and data sources that Cortex draws. `index.json` lists them all.

A page here carries its layout only, never anyone's data. A page that needs code of its own is listed by a card naming its repository; its code is not kept here. Everything here is public and stays in the git history, even after it is removed.

## Add a page

1. Fork this repo and copy `test/samples/pages/packing-list/` to `pages/<your-id>/`.
2. Edit the files (below). Make up every bit of sample data: never paste your own.
3. Run `node scripts/build-index.mjs`, then `node scripts/check.mjs`. Node 20 or newer, nothing to install.
4. Commit the folder and `index.json`, and open a pull request. It is reviewed before it is published.

A pull request from a fork that touches a page, a setup or a code page may change only their folders and `index.json`.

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

## A page that runs code

`code/<id>/code.json` points at a Cortex extension in a public GitHub repository, at one commit. The code stays in that repository: no other file may be in the folder.

```json
{
  "format": 1,
  "id": "tidepool",
  "name": "Tide pool",
  "icon": "chart",
  "summary": "Tides for the beaches you follow.",
  "category": "daily",
  "author": "you",
  "version": "1.0.0",
  "change": "First version",
  "repo": "https://github.com/you/tidepool",
  "commit": "0123456789abcdef0123456789abcdef01234567"
}
```

`id` is the extension's own id, 2 to 24 lowercase letters and digits. `name` is up to 24 characters, the other lines as for a setup. `commit` is the full hash, on the repository's default branch. Any other field is refused.

It runs with full access to the Cortex that adds it, so whoever adds it is asked to trust its author first, and again for every update. A hosted Cortex cannot add one. To update, raise `version`, say what changed and name the new commit.

## What the checks refuse

- A host the page does not declare, or a value that would leave the machine some other way.
- An id that changed or vanished, or a folder that changed without a higher version.
- A code page whose source is not written as a GitHub repository address and a full commit.
- A code page and a described page with the same id, even when one of them has been withdrawn.
- Files a folder does not hold, links, anything over its size limit.
- Likely secrets and card numbers, email addresses (use `@example.com`), home paths, private network addresses, invisible characters.
- A stale `index.json`.

The checks catch the obvious. They do not replace reading your own files, and looking at your own previews, before you send them. They never open a code page's repository, so they say nothing about its code, or whether the repository is public and holds that commit.

## For maintainers

- Read every page before merging and look at both previews: a picture cannot be scanned for secrets.
- Read a code page's repository at the commit it names before merging, check that the commit is on its default branch (GitHub shows a fork's commits under the same address), and for an update what changed since the last one. Merging offers that code to everyone.
- A fork's pull request is checked by main's workflow and main's code, so it cannot edit its own check. A green tick still says nothing about code: review any change outside `pages/`, `setups/`, `code/` and `index.json` as code.
- In the repo's Actions settings, require approval for all outside contributors: a fork can still add a workflow of its own.
- To withdraw a page, delete its folder and add `"pages/<id>"` (or `"setups/<id>"`, `"code/<id>"`) to `retired.json`. The id cannot be used again.
- `lib/pageFile.mjs` and `lib/library.mjs` are copies of Cortex's checks. `node scripts/check-validator.mjs <cortex folder>` says when they differ.

How it is built: [docs](docs/README.md). Licence: MIT.
