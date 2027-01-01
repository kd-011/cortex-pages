# Cortex pages: decisions

One bullet per decision, newest first. Entries are records: supersede, never delete.

- 2027-01-01: A page that runs code is a card with a repository and a full commit, in its own `code/` folder and index list. Why: what people install is then exactly what was reviewed, no stranger's code sits in this repo, and a Cortex that knows only described pages never sees one.
- 2027-01-01: The Cortex pages show no times: not when a limit resets, nor when a job or backup last or next runs. Why: a query gives them as ISO text in UTC and Cortex draws it as written, and its date blocks take the UTC day, which is a day out for part of every day. Costs' renewals are plain dates and are shown.
- 2027-01-01: Uptime, Jobs and Backups have no figure, so their card is the list. Why: a page cannot filter or sort a query's rows, so a count would hide which one is down or failed.
- 2027-01-01: Meals has no tabs: this week sits above every meal. Why: a connected service may send meals with no date, which the week leaves out, and a page that opened on an empty tab would look broken.
- 2027-01-01: Bills and balances are money rows with the category Bill or Balance, and Health's tabs are the measures Weight, Steps and Sleep. Why: the money and health kinds have no field that says which a row is. Any source that uses the same words fills the same tabs.
- 2027-01-01: Weather reads wttr.in. Why: it needs no key and takes a town name in one request, which is all a page file can make. It publishes no terms of use. Open-Meteo has written terms (no key, non-commercial only) but takes coordinates, not a town.
- 2026-12-29: A fork is checked under `pull_request_target`, from main's workflow and code, with its files only read. Why: `pull_request` takes the workflow from the proposed merge, so a fork could replace its own check.
- 2026-12-29: The sample page and setup are test data, not published pages. Why: everything in `pages/` is offered to every Cortex.
- 2026-12-29: Category sits in `listing.json`, not `page.json`. Why: Cortex refuses a page file with a key its format lacks.
- 2026-12-29: Previews must be plain PNGs with no extra chunks. Why: text and EXIF chunks can carry personal details that nothing would scan.
- 2026-12-29: A fork is checked by the base branch's code under `pull_request`, not `pull_request_target`. Why: read-only and no secrets matter more than a tamper-proof tick, and every page is reviewed anyway. Superseded 2026-12-29: see above.
- 2026-12-29: A published id is only removed through `retired.json` and is never reused. Why: a new author could otherwise ship an "update" to everyone who added the old one.
- 2026-12-29: The validator is copied, not fetched. Why: Cortex's repo is not public, so a public workflow cannot read it; the drift check runs where both are cloned.
