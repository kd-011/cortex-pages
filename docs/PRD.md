---
slug: cortex-pages-prd
name: Cortex pages PRD
repo: .
status: active
last_verified: 2026-12-29
---

# Cortex pages: product requirements

## Purpose

One public library of described pages that every Cortex can read. Strangers can send pages safely, and a Cortex can show what a page reaches before anyone adds it.

## Audience

People who run a Cortex and want to add or share a page. They reach it through GitHub, and later from inside Cortex.

## Features

- **[shipped]** One folder per page: the page file, its category, invented sample data and two previews. <!-- src: lib/library.mjs, README.md -->
- **[shipped]** Starter setups, one folder each, naming pages and carrying no data. <!-- src: lib/library.mjs -->
- **[shipped]** `index.json` lists each page's name, summary, category, kind, version, change note, the data, hosts and actions it uses, and a content hash. <!-- src: lib/library.mjs, index.json -->
- **[shipped]** Checks refuse undeclared hosts, changed ids, versions that did not go up, stray or oversized files, likely secrets and personal details. <!-- src: lib/library.mjs, scripts/check.mjs -->
- **[shipped]** Pull requests from forks are checked with read-only permission, no secrets and none of their code run. <!-- src: .github/workflows/checks.yml -->
- **[shipped]** A sample page and setup to copy, kept as test data and not published. <!-- src: test/samples/index.json -->
- **[shipped]** Eight daily pages: Notes, Journal, Habits, Reading list, Shopping list, Weather, Countdowns and Focus timer. Only Weather reaches outside, sending the typed town to wttr.in. <!-- src: index.json, test/daily.test.mjs -->
- **[planned]** What the block set cannot do yet, each needing a change in Cortex: search within a page (Notes, Journal), clearing every ticked row at once (Shopping list), a field that defaults to today or to a choice (Journal, Reading list), and newest-first order without a date field (Notes). <!-- src: lib/pageFile.mjs -->

## Non-goals

No payments, ratings, comments or accounts. No pages that ship code yet: every page here is described. No anyone's data.

## Unverified

Browsing, adding and sharing from inside Cortex are not part of this repo, and nothing here confirms them.
