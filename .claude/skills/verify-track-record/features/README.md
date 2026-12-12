# Track Record verification map

This folder is the maintained source for checking Track Record's user-facing behaviour. Read this
index before driving the app, then use the matching feature file as the recipe.

## Baseline preconditions

- `npm run db:up` is running.
- `npm run verify -- up --seed demo` printed `ready`. The invented author is Kenji Moriyama, with
  four applications: Aozora Analytics, Northwind Clinics Cloud, Harbor Ledger and Kumo Market.
- `npm run verify -- doctor` prints `ok`.
- Only the instance `up` started is ever driven, at `http://localhost:8789`.

## Driving conventions

- Start every recipe from a fresh `up --seed demo` unless its preconditions say otherwise. A
  mutation changes the record for later recipes.
- Use ARIA roles and accessible names. The left navigation's links are "Home", "Record",
  "Imported files", "Flagged" and "Applications", and its footer is the link "Account: <name>" (#212, #215).
- Write steps as journeys (`../journeys/*.ts`) and run them with `drive <path> --script <file>`.

## Proof and skip reporting

- Keep the `.aria.txt`, `.png` and `.json` that `drive` writes for each step that matters.
- Mutation proof includes a second view that reads the stored value back.
- Report a path you couldn't reach with the command you tried and the precondition that was
  missing. Never report it as verified through a different path.

## Feature entry contract

Each file has an H1 title, one paragraph, and four H2 sections: `Sub-features`,
`How to get to it (user POV)`, `Driving it with npm run verify`, `Gotchas`.

## Features

- [Profile onboarding](./profile-onboarding.md): an empty record opens on the profile form.
- [Applications](./applications.md): the list, the status filters, and an application's detail.
- [Record](./record.md): the timeline, each job's achievements edited in place, and Skills (#212).
- [Account](./account.md): Sign out, Sign out of every device, connecting Claude, and this month's model use.
- [Career record](./career-record.md): the read-only master view in English and Japanese, and its
  Markdown download.
- [Documents](./documents.md): the imported files, their versions, and import.
