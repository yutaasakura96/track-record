# Documents

Documents lists every imported file and its versions, each filed under a project or employer.
Importing a file reads it and adds the facts it finds, for review. Re-importing makes a new version.
Nothing is extracted in place.

## Sub-features

- `docs-list`: one entry per file, with its filing, version count and last import.
- `docs-file`: the "File <name> under a different project or employer" button changes the filing.
- `docs-import`: "Import a document" uploads a file and starts an import.
- `docs-reimport`: "Re-import" adds a version.

## How to get to it (user POV)

- The navigation link "Imported files" (it was "Documents" until #212).
- The Home screen's next steps, when an import is waiting.

## Driving it with npm run verify

Preconditions: baseline (`up --seed demo`).

- **List.** `npm run verify -- drive /documents`. The ARIA snapshot has heading "Documents", the
  button "Import a document", and an entry such as `kanjigrid-oss.md` with "1 version" and a
  "Re-import" button.
- **Import.** `npm run verify -- drive /documents --label import --script
  .claude/skills/verify-track-record/journeys/import-document.ts`. It uploads the invented
  `meridian-settlement.md` from `tests/e2e/fixture.ts` through the file chooser. With a record that
  already has documents, the file is staged first in the region "Import a document", with "File it
  under" and "Employer" comboboxes; the journey presses "Import". It passes when the review at
  `/imports/<id>` shows its H1 and `/documents` lists the file. Evidence:
  `import-1-staged.png`, `import-2-review.png` (the document on the left, the Facts panel on the
  right). Proven 2026-12-12.

## Gotchas

- Never import anything from `local/`. Imports must be invented text only.
- There is one file input per "Re-import" button as well, so `locator('input[type="file"]')` matches
  several. Use the file chooser from the button you mean.
- The review opens on "Opening the document…" first. Wait for its H1 before taking a screenshot, or
  the evidence shows only the placeholder.
- The Facts panel starts at "Reading the document 0%". Facts arrive after the review opens, so
  don't treat an empty list at that moment as a failure.
- This journey changes the record. Run it last, or run `up --seed demo` again afterwards.
- Imports run inline in the verify Worker (no Workflows binding), so a large file blocks the
  request until it finishes.
