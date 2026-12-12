# Profile onboarding

A record with no profile opens on "First, who this record is about", the profile form. Nothing else
opens until the author has saved a complete profile.

## Sub-features

- `onboard-redirect`: `/` sends a record with no profile to `/profile`.
- `onboard-form`: the Identity, Contact, Photo and "On your English résumé" groups render with
  their labelled fields.
- `onboard-save`: "Save and continue" saves a complete profile and unlocks the app.

## How to get to it (user POV)

- Sign in to an empty record. Any route lands on the form.
- "Edit profile" on the Career timeline screen, once a profile exists.

## Driving it with npm run verify

Preconditions: `npm run verify -- up` **without** `--seed`, so the record is empty.

- **Redirect.** `npm run verify -- drive / --allow "404 GET .*/api/profile$"`. The JSON's
  `finalUrl` ends in `/profile`, and the ARIA snapshot has heading "First, who this record is about".
  Proven 2026-12-12.
- **Save.** Write a journey that fills each labelled textbox with invented values (use `PROFILE` in
  `tests/e2e/fixture.ts` as the source) and clicks "Save and continue". It passes when the
  navigation link "Career timeline" becomes visible. Then drive `/record` and check that the profile
  region shows the saved name. Not yet driven.

## Gotchas

- The 404 on `GET /api/profile` is how an empty record answers, not a bug. Allow it, and only on
  this feature.
- "Nothing is saved until it is complete": a partly filled form saves nothing.
- With `--seed demo` the profile already exists, so the redirect can't be observed. Use an empty
  `up`.
