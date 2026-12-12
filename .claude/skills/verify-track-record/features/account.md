# Account

Who is signed in, the way out, and what can read the record (#215, #208, #220).

## Sub-features

- `account-sign-out`: "Sign out" ends this browser's session and loads the sign-in screen.
- `account-sign-out-everywhere`: "Sign out of every device" asks once ("Keep me signed in" has the
  focus), then "Sign out everywhere" revokes every session.
- `account-connect`: Connected apps, and with none, the connector address `<origin>/api/mcp` and
  "Copy the address".
- `account-usage`: "This month's model use", by kind, with an estimated cost.

## How to get to it (user POV)

- The sidebar's footer, the link "Account: <name>".

## Driving it with npm run verify

Preconditions: baseline (`up --seed demo`).

- **View.** `npm run verify -- drive /account`. The ARIA snapshot has heading "Account", the region
  "Connected apps" with the connector address, and "This month's model use".
- **Sign out.** A journey clicks "Sign out". It passes when the page is the sign-in screen and
  `/api/overview` answers 401. **This ends the verify session**: run `down` and `up` again before
  driving anything else. Proven 2026-12-12.
- **Usage.** The e2e model reports no usage, so a fresh `up` reads "No model calls this month." To
  see rows, insert invented `model_calls` rows into `track_record_verify` for the verify user.

## Gotchas

- The verify build is a production build: with nothing connected, "Write it in Claude" is a link to
  Account, not the prompt panel.
