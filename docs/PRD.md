---
slug: cortex-pages-prd
name: Cortex pages PRD
repo: .
status: active
last_verified: 2027-01-01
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
- **[shipped]** Notes and Journal have search, Notes lists newest first, a new Journal entry is dated today, a new book starts on To read and Shopping list clears what is ticked. These need a Cortex with cortex#1436; an older one refuses the four pages. <!-- src: pages/notes/page.json, pages/journal/page.json, pages/reading-list/page.json, pages/shopping-list/page.json, test/daily.test.mjs -->
- **[shipped]** Six pick-a-source pages: Money, Health, Meals, Smart home, 3D printers and Watchlist. Each asks for a kind of data, works on the person's own entries alone and contacts nothing itself; Smart home can also turn a connected thing on or off. <!-- src: index.json, test/sources.test.mjs -->
- **[shipped]** Money's Bills lists upcoming bills, soonest first, and Meals leads with this week's meals. Bills and balances are found by the category word, Health's tabs by the measure and Watchlist's by the status. Every page also lists all its rows. These need a Cortex with cortex#1438; an older one refuses Money and Meals. <!-- src: pages/money/page.json, pages/meals/page.json, pages/health/page.json, pages/watchlist/page.json, test/sources.test.mjs -->
- **[shipped]** Six Cortex pages: Costs, Usage and limits, Uptime, Bugs, Jobs and Backups. Each reads one named Cortex query, changes nothing and contacts nothing, and with the fourteen above makes the 20 the library opens with. Where there is nothing to show, the page says what would appear and how to start. <!-- src: index.json, test/cortex.test.mjs -->
- **[shipped]** A page that runs code can be listed by a card naming its public repository and one commit, for a Cortex to install through its own trust step. None is published. <!-- src: lib/library.mjs, test/library.test.mjs -->

## Non-goals

No payments, ratings, comments or accounts. No page's code kept or run here. No anyone's data.

## Unverified

Browsing, adding and sharing from inside Cortex are not part of this repo, and nothing here confirms them.
