# Applications

Applications lists every job the author is looking at or has applied for, newest activity first,
with each one's standing and attached documents. A status filter narrows the list. A row opens the
application's detail.

## Sub-features

- `apps-list`: one row per application, with company, role, documents, standing and age.
- `apps-filter`: the "Show" group of toggle buttons ("All", "Not applied", "Applied", "Interviews",
  "Rejected", "Gone quiet" and others), each with a count.
- `apps-detail`: a row opens `/applications/<id>`, whose H1 names the company.
- `apps-add`: the "Add a job" link opens `/applications/new`.

## How to get to it (user POV)

- The navigation link "Applications". Its name also carries the "gone quiet" count.
- A deep link to `/applications/<id>`.

## Driving it with npm run verify

Preconditions: baseline (`up --seed demo`).

- **List.** `npm run verify -- drive /applications`. The ARIA snapshot lists four links: "Open
  Aozora Analytics", "Open Northwind Clinics Cloud", "Open Harbor Ledger" and "Open Kumo Market".
  The "Show" group reads "All 4" and is pressed.
- **Detail.** `npm run verify -- drive /applications --script
  .claude/skills/verify-track-record/journeys/open-application.ts`. It passes when the URL matches
  `/applications/app_` and the H1 contains "Northwind Clinics Cloud". Proven 2026-12-12. Evidence: `after-1-list.png`,
  then the detail's `.png` and `.aria.txt`.
- **Filter.** A journey clicks the "Gone quiet 1" button. It passes when the button has
  `aria-pressed="true"` and exactly one link named `Open …` remains, "Open Harbor Ledger". This
  holds on the day `up` seeds; with `--seed-date 2026-06-20` it was "Gone quiet 2". Proven 2026-12-12.

## Gotchas

- The seed is dated from the day `up` runs, so ages ("Last change 2 days ago") and the gone-quiet
  count hold only for that day. Never assert on an age. With `--seed-date 2026-06-20` they grow
  every day after it instead.
- Application ids are random per seed. Find rows by their accessible name, never by id.
