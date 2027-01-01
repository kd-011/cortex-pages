---
slug: cortex-pages-architecture
name: Cortex pages architecture
repo: .
status: active
last_verified: 2027-01-01
---

# Cortex pages: how it is built

A git repo of folders plus a few plain Node scripts. There is no server.

## Components

- `lib/pageFile.mjs`: Cortex's check of a page file, copied unchanged. Types beside it in `pageFile.d.mts`. <!-- src: lib/pageFile.mjs:1-7 -->
- `lib/library.mjs`: checks one page, setup or code page folder and writes the index text. Pure: files arrive in memory. A copy of Cortex's `pageLibraryCheck.mjs`, byte for byte. <!-- src: lib/library.mjs:1-7 -->
- `scripts/tree.mjs`: reads a checkout off disk without following links. <!-- src: scripts/tree.mjs -->
- `scripts/check.mjs`: every check, including the ones that compare with a base checkout. <!-- src: scripts/check.mjs -->
- `scripts/build-index.mjs`: writes `index.json`. <!-- src: scripts/build-index.mjs -->
- `scripts/check-validator.mjs`: says whether the copied checks still match Cortex's. <!-- src: scripts/check-validator.mjs -->
- `.github/workflows/checks.yml`: runs the checks on forks' pull requests and on pushes to this repo. <!-- src: .github/workflows/checks.yml -->

## Data flow

1. A contributor adds or changes a folder and rebuilds the index. <!-- src: scripts/build-index.mjs -->
2. For a fork, `pull_request_target` runs main's workflow. It fetches the pull request with git, writes the merged tree out as files and runs main's checker over it with `--submission`. A push to this repo's own branches or main runs that commit's tests and checker. <!-- src: .github/workflows/checks.yml -->
3. A reader takes `index.json`, fetches the files an entry lists, compares the hash and runs its own `validatePage` on `page.json`. <!-- src: lib/library.mjs, lib/pageFile.mjs -->

`validateFolder({ kind, id, files })` takes every entry of a folder as `{ path, bytes, link?, folder? }` and answers `{ ok, entry }` or `{ ok: false, errors }`. It does not throw. <!-- src: lib/library.mjs -->

## Storage

- Pages live in `pages/<id>/`, starter setups in `setups/<id>/` and the cards of pages that run code in `code/<id>/`. No code is kept here. <!-- src: lib/library.mjs -->
- A described page and a code page never share an id, withdrawn ones included: Cortex hides a code page whose id a described page has. <!-- src: scripts/check.mjs -->
- `index.json` is `{ format, pages, setups }`, plus `code` while there is a code page, so a reader that knows only pages never takes one for a described page. It is generated, sorted by id and holds no timestamp, so a stale one differs. <!-- src: lib/library.mjs, scripts/check.mjs -->
- A page entry is `id`, `path`, `name`, `icon`, `summary`, `category`, `kind` (`described`), `author`, `version`, `change`, `access`, `hash`, `files`. A setup entry has `pages` in place of the page-only keys. A code page entry has `kind` `code`, with `repo` and `commit` in place of `access`. <!-- src: lib/library.mjs, test/samples/index.json -->
- `access` is `reads`, `hosts`, `sends` and `actions`, derived from the page file, not claimed by its author. <!-- src: lib/pageFile.mjs, lib/library.mjs -->
- `hash` is sha256 over each file's path, length and bytes in path order: for each, `path`, a zero byte, the length, a zero byte, then the bytes. Line endings are fixed to LF. <!-- src: lib/library.mjs, .gitattributes -->
- `retired.json` lists withdrawn ids. It only grows. <!-- src: scripts/check.mjs, retired.json -->
- `test/samples/` is a second library root holding the sample page and setup. <!-- src: test/library.test.mjs -->

## Auth

Publishing is a merged pull request. The workflow has read-only permission and uses no secrets. <!-- src: .github/workflows/checks.yml -->

The workflow that checks a fork comes from main, not from the pull request, and nothing from the fork is run. There is no `pull_request` trigger. <!-- src: .github/workflows/checks.yml -->

A workflow file a fork adds itself is outside this repo's control: GitHub's approval setting for outside contributors is what holds it back. <!-- src: .github/workflows/checks.yml -->

## External services

GitHub and GitHub Actions. The checks make no network call, so they do not prove a declared host exists or answers. <!-- src: .github/workflows/checks.yml, lib/library.mjs -->

## Unverified

None.
