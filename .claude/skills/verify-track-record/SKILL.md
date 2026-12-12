---
name: verify-track-record
description: Start Track Record on a disposable database with an invented record, drive its screens in a headless browser the way the author would, and keep screenshots, ARIA snapshots and error reports as proof. Use after any UI or API change in this repo, before calling it done, or to check a screen, journey or bug fix.
---

# Verify Track Record

`npm run verify` runs the real app (the built SPA and the Worker, with the model stubbed so nothing
reaches Anthropic) against its own database, `track_record_verify`, on port 8789. It doesn't touch
the dev worker (8787), the e2e suite (8788) or any of their databases.

**Never:** `track_record_dev` holds the author's real record. The CLI refuses any database not named
`track_record_verify`, by code, before anything connects. Don't work around that, and never
screenshot or drive the dev worker for verification.

## Launch

```bash
npm run db:up                        # Postgres and the Neon proxy, if not already up
npm run verify -- up --seed demo     # rebuild track_record_verify, sign in, seed, build, start
```

- `--seed demo` loads the invented demo record (Kenji Moriyama and four applications) in about 15
  seconds. Leave it out to get an empty record that starts on the profile form.
- The demo is dated from the real today, so ages and "gone quiet" read as the fixture means them.
  `--seed-date 2026-06-20` pins the day the e2e seed uses, for a check that needs fixed dates.
- `--keep` reuses the database as it is (no rebuild, no seed).
- `--no-build` skips `vite build`. Use it only when no client code changed since the last `up`.

Ready means `up` printed `verify: ready at http://localhost:8789`. Its own readiness check has
passed by then.

## Doctor

```bash
npm run verify -- doctor
```

Checks four things: the Worker was started by `up`, `/` serves this build (the git SHA, `-dirty`
included), `/api/overview` answers 401 without a session, and answers 200 with the verify session.
Run it first, and after anything surprising.

- A **build mismatch** means you changed code after `up`. Run `down`, then `up` again.
- **Nothing answers** means the Worker died. Read `.verify/worker.log`.

## Drive

```bash
npm run verify -- drive /record                     # one page
npm run verify -- drive /applications --script .claude/skills/verify-track-record/journeys/open-application.ts
npm run verify -- drive /profile --label before     # then change code, down/up, and:
npm run verify -- drive /profile --label after
npm run verify -- drive /record --viewport 390x844  # phone, only when the change is about phones
```

- Each drive opens a **new desktop-size (1440x900) browser context** and signs in with the verify
  session. Nothing carries over between drives.
- Drive refuses any origin but `http://localhost:8789`.
- It exits 1 if the journey fails or if there is a console error, page error, or a request that
  answered 400 or above.
- Pass `--allow "<regex>"` for a response the app gives on purpose. For example, an empty record's
  profile: `--allow "404 GET .*/api/profile$"`.

**Journeys** are files inside the repo, because `@playwright/test` resolves only from here. Keep
reusable ones in `journeys/`, and throwaway ones in `.verify/`. A journey's default export receives
the Playwright `page` (already at the path) and `{ dir, label }` for extra screenshots. Use roles
and accessible names, as in [journeys/open-application.ts](journeys/open-application.ts).

## Evidence

Each drive writes `.verify/evidence/<time>-<page>/` (gitignored):

| File | Contents |
| --- | --- |
| `<label>.png` | full-page screenshot |
| `<label>.aria.txt` | the ARIA snapshot. Read this first; it's cheaper than the image |
| `<label>.json` | final URL, viewport, build, and every error |

Proof rules:
- Drive the real user path: buttons and links, not API calls.
- Capture the action and the resulting state.
- For a mutation, re-read the stored value from a second view.
- For a visual change, take a `before` and an `after`.

The data is invented, but treat screenshots as private anyway, and don't attach them to public PRs
without looking first.

## Cleanup

```bash
npm run verify -- down
```

`down` stops the Worker group that `up` started, by its recorded process ID. Evidence stays. Run it
after every failed attempt too.

## Feature map

[features/README.md](features/README.md) has one recipe per user-facing feature. A proof that
drives one convenient entry point is incomplete when the map lists others. When routes or screens
change, run `maintain-verification-skill`.
