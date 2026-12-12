# Career record

The career record (`/master`) is a read-only view of everything in the record, Private facts
included, built fresh each time it opens. One tab switches the names and headings to English and
the other to Japanese. It can be downloaded as Markdown.

## Sub-features

- `master-view`: the English tab is selected by default and shows the record.
- `master-language`: the "日本語" tab switches headings and names. Achievements stay as written.
- `master-download`: "Download Markdown" saves a file.
- `master-private`: lines marked Private or Not confirmed are labelled, and stay out of every
  generated document.

## How to get to it (user POV)

- "Read it as one document" in the Record's header, or "Open" on Home's career record card. The
  sidebar has no row of its own for it since #212; "Record" is active on it.

## Driving it with npm run verify

Preconditions: baseline (`up --seed demo`).

- **View.** `npm run verify -- drive /master`. The ARIA snapshot has heading "Record, as one document", a
  tablist "Career record language" with "English" selected, and a tabpanel "English".
- **Language.** A journey clicks the tab "日本語". It passes when that tab has `aria-selected="true"`
  and a tabpanel "日本語" is visible. Proven 2026-12-12.
- **Download.** A journey waits for `page.waitForEvent("download")` while clicking "Download
  Markdown". It passes when the file name ends in `.md` and the file isn't empty. Save it into
  `evidence.dir`. Proven 2026-12-12, with the 日本語 tab selected: `<Name>-Career-Record-JA-<date>.md`.

## Gotchas

- The page can't be edited. An achievement is changed on its own card, so an edit isn't a proof
  path here.
- The download includes Private facts. With demo data that's fine, but never run this against a
  real record.
