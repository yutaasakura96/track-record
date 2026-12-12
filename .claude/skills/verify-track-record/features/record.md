# Record

The one screen for the record (#212): the profile summary, each job with its roles, projects and
achievements (folded, editable in place), the schooling and certifications, and Skills as its last
section. `/master` is its read-only "one document" view; `/skills` stays a screen of its own for
phones.

## Sub-features

- `record-jobs`: each job's card, its roles and projects, Edit and Delete (Delete asks first, #210).
- `record-achievements`: "Achievements: N" under a job opens its achievements; "Edit: <claim>"
  opens a form with "What you did", "Who may read it", "Is it stated in the source?", "Job",
  "Reject", "Cancel" and "Save".
- `record-skills`: the region "Skills", the curation that was its own page.

## How to get to it (user POV)

- The navigation link "Record".
- `/skills` and `/master` highlight "Record" in the sidebar.

## Driving it with npm run verify

Preconditions: baseline (`up --seed demo`).

- **View.** `npm run verify -- drive /record`. The ARIA snapshot has heading "Record", an article per
  employer ("Solaris Health Inc." and the rest), and a region "Skills".
- **Edit an achievement.** A journey clicks "Achievements: N" in "Solaris Health Inc.", then
  "Edit: <a claim>", changes "What you did", and clicks "Save". It passes when the line shows the
  new words, and the same words appear on `/master` (re-read the stored value from a second view).
  Proven 2026-12-12 in the built-in browser.

## Gotchas

- The achievements come from the career record's read (`/api/master-document`), in the language tab
  Home last used. A job with none shows no toggle.
- The demo marks most facts Restricted, so most lines read "In your documents, client unnamed".
