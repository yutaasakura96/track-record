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
- **Filter.** A journey clicks the "Gone quiet 2" button. It passes when the button has
  `aria-pressed="true"` and exactly two links named `Open …` remain. Proven 2026-12-12.

## Gotchas

- Ages ("177 days ago") depend on today's date against the seed's fixed 2026-06-20, so they grow
  every day. Never assert on them.
- Application ids are random per seed. Find rows by their accessible name, never by id.
