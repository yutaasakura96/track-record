# 11 — Testing Plan

**Status:** Phase 4 · written 2026-08-12
**Trigger:** long-term maintenance expected — the brief calls this a permanent system of record
intended to grow over years.

**The governing principle: test what fails *silently*.** A misaligned button is visible the moment
you look at it. A leaked private fact, a fabricated number, a 履歴書 missing a conventional field,
and one user's record shown to another all look completely normal. Those are what a machine has to
check, because a human cannot.

**All fixtures are invented.** Nothing is sampled from `local/` — `AGENTS.md` requires this, and a
test fixture containing a real client name would be committed to a public repo forever.

---

## 1. Tooling

| Layer | Tool |
|---|---|
| Unit and integration | **Vitest** |
| API integration | Vitest against the Hono app, with a real Postgres |
| Server-side tests | **`@cloudflare/vitest-pool-workers`** — runs tests *inside* the Workers runtime via Miniflare, with bindings and isolated per-test-file storage |
| Test database | **`track_record_test`, the suite's own** — Docker Postgres + a Neon HTTP proxy, see below |
| Client screens | **A second Vitest project, `client`**: jsdom, React Testing Library and user-event. The real router mounts over a memory history and `fetch` is stubbed and recorded (`tests/client/harness.tsx`). No database. See `tests/client/` for covered screens. |
| Model calls | **Always stubbed.** No test ever calls Anthropic |
| Sign-in | **A local OIDC issuer run as a fixture** (`tests/helpers/oidc-issuer.ts`, wired to the suite by `tests/helpers/oidc.ts`). Better Auth's own path runs end to end; there is no authentication bypass in `src/server` |
| Coverage target | **None.** A percentage would be gamed; the must-have list below is the target |

**Why a real Postgres and not an in-memory fake:** the isolation guarantee this project depends on
is enforced by SQL. A fake that does not run the query proves nothing about the query.

**Why Docker Postgres alone is not enough.** The application speaks to Postgres over **Neon's HTTP
protocol**, which plain Postgres does not implement. Local and CI runs therefore need **Neon Local**
(the official Docker image) or the community `local-neon-http-proxy` Compose file in front of
Postgres. Without it, every database test fails at connection time — this was found during
verification, not during the build.

**Every run starts from nothing.** `tests/global-setup.ts` drops `public`, recreates it, and applies
the committed migrations in order — so a migration that does not apply cleanly fails the suite there
rather than in an unrelated assertion later.

**Why the suite has a database of its own.** That drop is total, and for a while it landed on the
database the dev worker was using: three times during the 2026-09-01 walk, running the suite
destroyed the signed-in session, the profile, the imported documents and the accepted render
versions (issue #4). The docker-compose Postgres now holds three databases: `track_record_dev`, which
`.dev.vars` points at, `track_record_test`, which is the suite's alone, and `track_record_e2e`, the
browser smoke test's (§2.9). `npm run db:up` creates whichever is missing. One proxy serves all three: its `PG_CONNECTION_STRING` is an *auth* backend, and
the database each query runs against comes from the connection string the client sends.

**Two guards make that real rather than assumed** (`tests/database-guard.ts`). Before the suite
connects, it refuses to run if `TEST_DATABASE_URL` names `track_record_dev`, or names the same
database on the same server as a dev `DATABASE_URL` — read from `.dev.vars` and from the
environment, since a shell can export one in front of `wrangler dev`. After it connects, it asks
`current_database()` and refuses if the answer is not the database it aimed at: the URL says where a
query was sent, the proxy decides where it lands. Both failures are silent and total without a
guard, which is what makes a cheap check worth having. The browser smoke test's setup (§2.9) runs
both guards on `E2E_DATABASE_URL`, aimed at `track_record_e2e`.

**The guards fail closed.** A `TEST_DATABASE_URL` that cannot be parsed, or a `DATABASE_URL` that is
set but unreadable, is a refusal rather than a shrug — a drop cannot be undone, and the run nobody
could explain is the one to stop. The single silence is a dev URL that is genuinely absent, which is
CI, where there is nothing to lose.

---

## 2. Must have automated tests

These block the build. Each one guards a failure that is invisible.

### 2.1 Isolation — every query filters by `user_id`

**The single most important test in the project**, and the only one whose absence would be a
security defect rather than a bug.

```
Given two users, each with employers, projects, facts, renders and imports
When user A calls every read endpoint the API exposes
Then no response contains any record belonging to user B
And requesting user B's record by its ID returns 404 — never 403, never 200
```

Plus a **route-enumeration test**: read the project's own route registry (a module-level array
populated by the registration wrapper — *not* Hono's undocumented `app.routes`, see
`08-auth-and-permissions.md` §4), call each route without a session, and fail if any returns anything
other than `401`. **A newly added unprotected endpoint breaks the build rather than shipping.** This
is what makes deny-by-default real rather than aspirational.

### 2.2 Quote verification — a fact's evidence must exist

This is the mechanism that makes invented facts impossible. If it silently stops working, the facts
still *look* right.

```
Given a source document whose text is known
When the stubbed extractor returns a candidate whose quote is NOT a verbatim substring
Then the candidate is discarded before it reaches the database
And the discard is counted, and the count is reported, and the content is not

When the extractor returns a candidate whose quote IS verbatim
Then quoteStart/quoteEnd are derived, and text.substring(start, end) === quote exactly
And the derived line number matches the line the quote appears on
```

Cases: quote absent entirely · quote present but with altered whitespace · quote appearing **twice**
in the document (first occurrence wins, deterministically) · quote spanning a line break ·
full-width vs half-width digit variation in Japanese text.

### 2.3 Render gating — Generated and Private never reach output

The leak the entire confidentiality model exists to prevent.

```
Given a record containing:
  - a Measured/Public fact
  - an Attested/Restricted fact
  - a Generated/Public fact   (accepted into the record, deliberately)
  - a Measured/Private fact
When any render is generated
Then the Generated fact does not appear in the output
And the Private fact does not appear in the output
And the Private fact was never included in the request sent to the model
And the Restricted fact appears in generalised form, with the client not named
```

The third assertion matters as much as the first two: Private facts are filtered **before the
request is built**, so they never leave the database — not filtered out of the response afterwards.

Plus: **the 履歴書 PII appears in 履歴書 and in no other render.** Its address, phone and date of birth
are asserted absent from the résumé, 職務経歴書 and both career stories. A separately entered
`resumePhone` may appear in the English résumé header; a blank one adds no phone (`04` §3.2).

### 2.4 履歴書 conventional correctness

Violations here are invisible to the author and obvious to a Japanese hiring manager.

```
Missing required field  → generation is BLOCKED with 428, and the missing fields are NAMED
Gap of 3+ uncovered months      → a WARNING, not a block; a gap with a ※ note (docs/04 §4) does not warn
学歴・職歴 ordering       → chronological ascending, 学歴 block before 職歴 block, terminated by 以上
Employer with ended_on   → produces BOTH an 入社 row and a 退社 row carrying the leaving reason
education outcome        → 'withdrawn' renders 中退, never 卒業
Age                      → 満N歳 computed against the SUBMISSION date, not today
連絡先                    → renders 同上 when contactSameAsAddress
Day precision            → the day never appears in any rendered date
```

The `withdrawn` case is a misrepresentation if it regresses, not a formatting slip.

### 2.5 Japanese diffing produces phrase-level marks

Most likely thing to regress silently when a dependency updates.

```
Given two Japanese paragraphs differing by one phrase
When the diff is computed
Then every mark spans a BudouX phrase boundary
And no mark covers a single character
And unchanged paragraphs produce zero changes

Given an inserted sentence in the middle of a document
Then paragraphs after it are still reported as UNCHANGED
   (this is the paragraph-alignment pass; without it the whole document reads as changed)
```

### 2.6 Re-import suppresses already-judged facts

```
Given a document imported once, with some facts accepted and some rejected
When an edited version of the same document is imported
Then only changed and added passages are sent to the model
And no accepted fact is re-offered
And no rejected fact is re-offered
And an unchanged re-import extracts zero candidates and is NOT reported as a failure
```

### 2.6b A restatement is flagged, and never across an employer or a user

`tests/overlap.test.ts` over HTTP, `tests/overlap-matcher.test.ts` on the matcher alone (#36).

```
Given an accepted fact at one employer, and a candidate from another document restating it
When the candidate is read
Then it carries the accepted fact as a likely match, with its claim and document and no quote
And a match whose number differs is marked as a conflict
And a fact at another employer, or another user's fact naming this employer, is never a match
And an exact repeat is still suppressed by dedupe before it becomes a candidate
And Accept and Reject behave as they do without a flag, and a rejected match drops off the card
```

**Since 2026-10-08 (#57)** the same holds for a fact accepted on arrival: one that likely restates
another is given a `repeat` flag, and carries the pair while that flag is open. Covered in the same
file: within a version it is not flagged against its own neighbours, a dismissed flag is not raised
again, the flag is settled when the other fact is rejected or the claim or employer changes, and it
is raised late when a document is refiled under the employer that makes the pair.

### 2.6c An accepted fact is re-graded, and only that is written

`tests/regrade.test.ts` over HTTP, `tests/client/fact-review.test.tsx` on the card (#37).

```
Given an import whose facts were accepted before grades were recorded, and another user's the same
When its listing is read with status=accepted and graded=false
Then it holds exactly that import's accepted facts with no grade, and none of the other user's
When one is re-graded, to its own provenance or another
Then its provenance and grade change, and no other column of any fact does
And it leaves the listing, as a rejected one does
And re-grading a candidate or a rejected fact is refused, Measured without evidence is refused,
  and another user's fact is not found
```

### 2.6d A document is filed under an employer, and its facts read it through

`tests/document-employer.test.ts` over HTTP, `tests/client/documents.test.tsx` and
`tests/client/overview.test.tsx` on the two rows (#35).

```
Given a document imported under an employer
Then every candidate resolves to that employer, and none carries a copy of it
And the document's employer wins over its project's
And a re-import keeps the document's employer, whatever the upload names
When the document's employer changes
Then every fact reading through it follows, and a hand-set one stays, No employer included
And the change is not refused while a version extracts, as a project change is
And another user's employer is a 404, at import and at refile alike
And the fact list, the render, Version Edit and the attribution check name the same employer
And a document with no employer behaves as it did before #35
```

### 2.6e Automation never drops a fact, and never loosens who may read one

`tests/flags.test.ts` over HTTP, `tests/flag-rules.test.ts` on the rules alone, and
`tests/client/fact-review.test.tsx` on the card (#57). **This is the test of point 7 of the issue**,
and the first place to look when an import seems to have lost something.

```
Given a document whose candidates the importer grades plainly, reads as confidential, is unsure of,
  gives no grade at all, and one whose quote is not in the document
When the import finishes
Then every candidate but the last is an accepted fact, with the importer's grade, and none is waiting
And none is Public, and the confidential ones are Private, by the importer's reading or by shape
And the ungraded one is kept as Generated and flagged, not dropped
And the one with no verbatim quote is discarded and counted, as before
And every flag has a reason, and a confidential reason names the kind of identifier, never the identifier
When the next résumé is generated without any fact having been opened
Then the model is given the usable facts within the generation budget (`03` §6),
  including number-flagged ones, and no Private or Generated fact
```

The sort of the facts that were waiting is held to the same: every fact in a batch is accepted
unless the author ruled on it or edited it during the call, twenty-five a call, a disclosure the author set is never loosened, an unavailable model changes
nothing, and only the reader's own facts are sorted.

### 2.6f A flag is advice, and `Explain this` is the only model call

`tests/flags.test.ts`, `tests/client/flagged.test.tsx` (#57).

```
Given a record with open flags
When the list is read, any number of times
Then no model call is made, and no item carries a passage from a source document
When a flag is marked checked
Then it leaves the list and nothing about its fact changes: a Private fact is still Private
When Explain this is pressed
Then exactly one model call is made, about that flag and its fact, and the answer is stored
And a second press reads the stored answer and makes no call
And a model failure answers 503, stores nothing, and the next press tries again
And another user's flag is a 404 on every route
```

### 2.6g The master document holds everything, and is stored nowhere

`tests/master-document.test.ts`, `tests/client/master-document.test.tsx` (#57).

```
Given accepted facts that are usable, Private and Generated, a rejected fact and a waiting one
When the master document is read
Then it holds every accepted fact with its labels, under the employer it resolves to and its project
And it leaves out the rejected and the waiting, and counts the waiting
And it carries no passage from any source document, and no model call was made
When it is downloaded
Then the file is Markdown, in full, Private facts included, and says so in its first lines
And another user's record is never in either
```

**One per language** (#59), in the same two files:

```
Given a record whose employer, role, project, school and certification each have two names
When the master document is read with language=ja
Then each is called by its Japanese name, and by its only name where the record holds one
And it holds the same facts, claims and counts as the English one, and no model call was made
When it is downloaded
Then the file is named for its language, headed and dated in Japanese, and says nothing is translated
And an unknown language is the English one
```

### 2.6g-2 Home separates the two languages

`tests/client/overview.test.tsx`, `tests/client/master-document.test.tsx` (#59).

```
Given the five documents
When Home is opened
Then the English tab is open, and lists the English master document, the résumé and the career story
When 日本語 is chosen, by a press or by the arrow keys
Then it lists the 日本語 master document, 履歴書, 職務経歴書 and 職務経歴ストーリー, and the choice is kept
And the line above the rows speaks for the rows of the tab that is open
When the master document is opened from a tab
Then it is the one of that language, and its download is that language's file
```

### 2.6h A tailored résumé is the main résumé's rules with a job description

`tests/tailored.test.ts` and the prompt in `tests/prompt.test.ts` (#57). The résumé under test is
seeded with its application, as migration 0017 leaves one: since #70 no route creates one.

```
Given a named job description
When a tailored résumé is created
Then nothing is generated, and the five main documents are as they were
When it is generated
Then the model is given the job description and exactly the facts the main résumé is given
And the result is a proposal, read as a diff and accepted, with versions apart from the main résumé's
And a version asked for under another document's ref is not found
And its file is withheld once a fact it cites is made Private, as the main résumé's is
And another user's tailored résumé is not listed, and is a 404 on every route addressed by its id
```

### 2.6h-2 A tailored 履歴書 is the main 履歴書's form, with two drafts the author confirms

`tests/tailored-rirekisho.test.ts`, the prompt in `tests/prompt.test.ts`, the notices in
`tests/rirekisho.test.ts`, the checks in `tests/japanese.test.ts`, the layout in
`tests/rirekisho-layout.test.ts`, the screens in `tests/client/application-resume.test.tsx` and
`tests/client/diff-review.test.tsx`, and the browser path in `tests/e2e/resume-layout.spec.ts`
(decision log 2026-10-26). The model is the stub throughout.

```
Given an application with a posting
When a tailored 履歴書 is made from it
Then it is stored, generates nothing, and sits beside the application's tailored résumé
And asked again it is the same one, put back if it was taken off, and any other kind is refused
And before Applied it takes the main 履歴書 off, says so, and the main one cannot be ticked while it is on
And from Applied onward either 履歴書 can be recorded as sent, and its file names no company

When it is generated
Then the model is given exactly the main 履歴書's facts and record, its own register, the posting,
  the confirmed position and requirements, and the author's notes as their words
And without a reason of the author's, the prompt says so and the review notes the 志望動機 is drafted
And the 志望動機 the model marked, an uncited 志望動機 paragraph and the 本人希望欄 are drafts
And Accept is refused until each draft is confirmed as written or edited, and no version holds a draft
And a draft is refused empty, with 御社, or once the proposal is decided
And 貴社 in its 志望動機 is no advisory, while the company's name there is one, quoting nothing
And a main 履歴書 never has a draft, whatever the model marked
And its cell lays out on page 2 of two at the 300-character bound and at four times it
And the notes and the drafts never reach a log, and another user's is a 404 on every route
```

### 2.6i An application's dates are saved, corrected and counted from

`tests/applications.test.ts`, `tests/applications-migration.test.ts` and
`tests/client/applications.test.tsx` (#70). The clock is set, so every day count is exact.

```
Given a job added by hand
Then it is at Not applied, with today as the day it was added

When a step is set
Then today is saved under it, and a step passed over has no date until one is added
When a date is corrected
Then the figures that count from it follow, and the date it replaced is kept, superseded

When nothing has changed for 14 days and it is waiting to hear back
Then it has gone quiet, and at 13 days it has not
And a step entered late, or one not waiting to hear back, is not quiet
And correcting the company or the position does not count as a change

When a move is undone
Then the standing from before it is put back whole

Given a tailored résumé made before migration 0017
When the migration runs
Then it is an application at Not applied holding its job description, and the résumé row is unchanged
And running it again adds nothing, and the down script removes only what it added

And another user's application is not listed, and is a 404 on every route addressed by its id
```

### 2.6i-2 A posting is read into a proposal, and adding a job never depends on it

`tests/applications.test.ts`, `tests/client/applications.test.tsx` and the prompt in
`tests/prompt.test.ts` (#73). The model is stubbed; the postings and the readings it answers with
are invented, in English and in 日本語 (`tests/fixtures/postings.ts`).

```
Given a job description pasted into Add a job
When Read it is pressed
Then the model is given that text and nothing else, and its company, position and requirements fill the check step
And no application exists until Save application is pressed
And what is saved is the fields as the author left them, not what was read

When the reading fails, or the server cannot be reached
Then the check step opens with the fields empty and says so, and what is typed there is saved
When the text states no company and no position
Then both fields are empty and the screen says they were not found

When the text is missing, under 40 characters or over 20,000
Then nothing is read, on the screen or by the route, and the model is not called
And what was read is held to the limits a saved application has
And going back to the text and on again reads it again, and what is read replaces the fields
And a reading that fails after one that succeeded leaves the fields empty, not the earlier reading
```

### 2.6j An interview entry keeps its questions apart, and dates skipped earlier rounds

`tests/interviews.test.ts`, `tests/interview-rules.test.ts` and `tests/client/interviews.test.tsx`
(#72). The clock is set, so every day count is exact.

```
Given an application
When an interview entry is added
Then it holds the day, the round, who it was with and how it went
And each question is a row of its own, numbered in the order given, the blank ones dropped
And an entry with neither how it went nor a question is refused, and so is a future day

When the entry is for a round later than the status
Then the status moves to that round with the entry's day, and the first-interview figure follows
And the rounds passed over have no date
And undoing the move puts the standing back and keeps the entry

When the entry is for an earlier interview round whose date was skipped on an open application
Then that date is filled with the entry's day, the current status stays put, and the figure follows
And a second entry for that round does not replace the date; Undo removes the filled date, not the entry

When the round already has a date, is not a round, or the application is closed
Then the status and its dates are left alone, and the entry still counts as a change

When the application was changed after a save read it, by a move or by a date alone
Then the save is refused as changed somewhere else, and nothing of it is written

On the screen
Then several pasted lines become several questions; a leading number, `-` or `*` is dropped only with following whitespace, while `•` and `・` are dropped with or without it
And a draft typed before the paste is saved before the pasted questions
And the question still in the field is saved with the rest, in one write
And clearing the date prevents the save and shows a message
And a move is said where a status change is said, with its Undo

And another user cannot add an entry to an application, and reads none of its entries
```

A saved entry corrected or deleted (#81), in the same three files:

```
Given an application with an interview entry
When the entry is corrected
Then its day, round, who and how it went are overwritten, at once and after a reload
And a question that stays is the same row in its new place, one left out is stamped and hidden but kept in the export, and live questions including new ones are numbered from 0 with no gap
And a correction that changes nothing writes nothing, and one that changes anything counts as a change
And it is refused for what a new entry is refused for, for a question that is not the entry's, and for one given twice

When its day is corrected and the step for its round still carried the old day, with no other live entry in that round sharing the day
Then that step's date and the first-interview figure follow, and Undo puts the date back and keeps the correction
And another live entry in that round sharing the old day leaves the step date unchanged; a deleted entry does not count
And a date set by hand to a different day is left, but one set by hand to the same day follows the edit
And words alone never move the status; a later round moves it on; a closed application stays

When the entry is deleted
Then it is off the application, at once and after a reload, and the status and its dates are as they were
And its row and its questions are kept, and its recording links are emptied for good
And it cannot be corrected, deleted again or given a recording

On the screen
Then Edit opens the form in place of the card with what was saved, each question in a field
And saving is one write, a kept question under its id and a new one without
And a followed date is said where a status change is said, with its Undo
And Delete asks once in the card, writes nothing until answered, and says when recording links go with it

And another user cannot correct or delete an entry, through its application or their own
```

### 2.6k A recording is a link, only an http or https one, and can be removed for good

`tests/recordings.test.ts` and `tests/client/recordings.test.tsx` (#74).

```
Given an application with an interview entry
When a link is attached to the entry
Then the entry reads back the link and what it is, in the order attached, and no other entry does
And a link that is not http or https is refused and nothing is stored: no scheme, javascript:, data:, file:, ftp:, a bare https://, one with a space in it
And an entry of another application, or one that is not there, is a miss

When a recording is removed
Then its link and label are gone from the database, and the entry keeps a line with the day in Japan
And the line stays in its place among the entry's other recordings
And removing it a second time is a miss

Then attaching and removing each count as a change to the application, and neither moves the status
And no recording is in the exported record
And another user can neither attach, remove nor read one

On the screen
Then a link is drawn with its label or `Recording kept elsewhere`, its address, and Open in a new tab
And an address that is not http or https is never drawn as something to open
And a link that is not one is refused without a request, with what was typed kept
And Remove asks once in place of the row; Keep it writes nothing; Remove it makes one DELETE for that recording
```

### 2.6k2 An uploaded recording is stored whole, plays by range, and reaches only its owner

`tests/uploads.test.ts` and `tests/client/uploads.test.tsx` (#76). The bucket is Miniflare's,
in memory; no test reaches R2.

```
Given an application with an interview entry
When an audio file is uploaded as the body of one request
Then the file is in the bucket under the owner's id and the recording's id, byte for byte, and the entry lists it
And it is stored as the type its first bytes say, whatever the browser claimed
And a file over 90 MB, an empty one, one with no name, and one that is not MP3, M4A, AAC, WAV, FLAC or Ogg are refused, and nothing is stored
And a body that stops short of its declared length stores nothing

When it is played
Then the whole file is answered privately, uncached, saying it takes ranges
And one range is answered 206 with exactly those bytes, a suffix and an open end included; one past the end is 416
And ?download offers it as an attachment under its own name

Then signed out it is a 401, and to another user, or through another entry or application, a 404, to play, remove or upload to
And a link is never played as a file

When it is removed, or its entry is deleted
Then the file is gone from the bucket, the row keeps only a line with the day, and the table refuses a removed upload that keeps its name
And a removal refused with 409 leaves the file playable
And no log line carries the file's name

On the screen
Then an upload reads its name, size, length and day, with Play, Download and Remove
And a file too large or not audio is refused before any request, with its name, its size or type and the limit
And an MP4 with a video track, its moov before or after the media, or an Ogg Theora file is refused as a video; an M4A with a generic brand and only a sound track is not
And an upload shows its progress, is listed only once the server answers, and one cut off says so with Try again
```

### 2.6l A sent copy is the file of the day, and nothing later reaches it

`tests/application-documents.test.ts`, `tests/applications-migration.test.ts` (0020) and
`tests/client/application-resume.test.tsx` (#71). The clock is set.

```
Given an application at Not applied
Then the main résumé, 履歴書 and 職務経歴書 are offered, and one with no version cannot be ticked
And several can be on it at once, beside a tailored résumé made from its job description
And an application has one tailored résumé: asked again, it is the same one

When it moves out of Not applied, to Applied or straight to a later step
Then every document on it with a version and no sent copy yet is frozen as sent, with that step's date
And a document that cannot be frozen refuses the move, and nothing is saved
And an interview entry that takes it out of Not applied freezes the same way, and its Undo takes the copies back

Given a sent copy
When the document gets a later version, the author's name and address change, or the record changes
Then the copy's file and its page are byte for byte what they were
And the company renamed later does not rename the copy
And no route changes the copy's file or page

When the date of the step that froze a copy is corrected
Then the copies that move froze follow it, and a copy from an earlier move does not
When the move is undone
Then the copies it froze are gone from every read, and a copy recorded by hand stays
When the status is moved back and forward again
Then the copies stay and the same document is not frozen twice
When a document is attached at Not applied and Undo puts back Applied or a later step
Then that document is frozen, the Undo says which, and the copies already there are left alone
When a move or an Undo arrives at Applied from a later step, with a document that has no copy
Then nothing is frozen

When another sent copy is recorded, from Applied onward
Then each ticked document is frozen again, always, and the latest is the one most recently recorded
And it takes a document not on the application, and a tailored résumé made after Applied
And before Applied it is refused

Given tailored résumés linked by migration 0017
When migration 0020 runs
Then each is listed as a document of its application, and the down script removes only what it added

And another user's application, document or sent copy is a 404 on every route here
```

### 2.7 Failure never destroys a stored version

```
When the model is unavailable during generation
Then the current render version is byte-identical afterwards
And the error names a reason and is retryable

When the model fails on chunk 7 of 12 during import
Then chunks 1–6 keep their candidates
And retry resumes from chunk 7, not from chunk 1

When .docx assembly throws
Then the stored RenderContent is unchanged and the next download can succeed
```

### 2.8 Logs never contain record content

```
Given a run that imports a document, generates a render, and fails a model call
When the captured log output is searched
Then it contains no source text, no fact claim, no quote, and no render content
```

Otherwise the logs become a second, un-governed copy of NDA-bound material.

**Extended 2026-10-12 (#73)** to a posting read and a reading that fails: the log carries the
text's length and counts, never the company, the position or a requirement.

**Extended 2026-10-08 (#57)** to the four new sources of a log line: grading and flagging an import,
the sort, `Explain this`, and creating and generating a tailored résumé. The search also covers flag
reasons, explanations and the job description, which names a company.

### 2.9 One end-to-end smoke test — the critical path

**Playwright. One test, one happy path, in CI.** It exists to catch **wiring breakage**, which every
other test in this plan is blind to: auth middleware misconfigured, static assets not served, a route
not mounted, the download endpoint returning HTML instead of a file. All of those pass unit and API
tests and fail the instant the app is opened.

```
Sign in (stubbed OIDC)
  → import a fixture document
  → wait for extraction to finish (stubbed model)
  → accept one fact          (until 2026-10-08. Since #57 the fact arrives accepted with the
                              importer's grade: the walk reads its card and presses Done)
  → generate the English résumé
  → accept the proposal
  → download the .docx
Assert: the response is a valid zip with the .docx MIME type and a non-trivial byte length
```

**Deliberately not extended beyond this.** A broad E2E suite at three screens and one developer rots
faster than it catches anything. If a second smoke path is ever justified it will be 履歴書
generation, because that render can fail in ways the résumé cannot.

> **Status, 2026-09-02: sign-in is real; the Playwright half was not built then. It is now — see the 2026-09-30 note below.**
> `tests/smoke.test.ts` walks the whole path above through the real Hono application. **The session
> resolver is no longer stubbed** — the walk signs in through `POST /api/auth/sign-in/social`, a
> local OIDC issuer run as a fixture (`tests/helpers/oidc-issuer.ts`), Better Auth's own callback, and the
> session cookie that callback sets. Only the model seam is stubbed, as §1 requires. So *a route not
> mounted*, *auth middleware misconfigured*, *the download endpoint returning HTML instead of a
> file*, *the path breaking between stages* and now *the sign-in path itself* all fail it today.
> **Not covered: static assets not served, and the SPA failing to mount.** Both are single-request,
> browser-only failures and both stay on §3. The fixture, and what it does and does not close, are
> in the decision log — 2026-08-30 for the shape, 2026-09-02 for the build.

> **Decided 2026-09-28: how the browser half signs in** (decision log, 2026-09-28; issue #33). The
> browser clicks the sign-in button and the test asserts that the redirect goes to Google with
> exactly `openid email profile`. It then loads a Playwright storage state made by the code behind
> `npm run dev:session` and walks the rest of the path signed in. The model is stubbed through a
> test-only worker entry under `tests/`, with no Workflows binding so imports run inline, and
> nothing is added to `src/server` (§1). The test runs against the built SPA served by the Worker's
> `ASSETS` binding. Once it passes, §3 item 8 is covered by it.

> **Built 2026-09-30** (issue #33; decision log, 2026-09-30). `tests/e2e/smoke.spec.ts` under
> `playwright.config.ts`; `npm run test:e2e` locally, and a step after the build in CI. It has its own
> database, `track_record_e2e`, which `npm run db:up` creates. §3 item 8 is now covered by it.
> Since #109 its last step presses the résumé's default `Download` and asserts a PDF; the `.docx`
> step above stays in `tests/smoke.test.ts`.

---

## 3. Tested manually, from a written checklist

Run before each milestone is called done.

For signed-in local browser checks, follow `docs/12-deployment-devops.md` §8.

| # | Check | Why not automated |
|---|---|---|
| 1 | **Open every generated `.docx` in real Microsoft Word.** Not LibreOffice, not a preview | PRD §8 rates an unopenable render as severe as data loss. No library can assert "Word will open this" |
| 2 | **履歴書 printed to A4** — grid alignment, photo cell, no row splitting across pages | Layout fidelity is visual |
| 3 | 職務経歴書 register reads as native Japanese business writing, not translated English | A judgment call |
| 4 | Career stories: EN and JA chapters correspond one-to-one | Structure is asserted; equivalence is not |
| 5 | Fact-review scroll sync in both directions; selected mark lands ~34% from the top | Interaction feel |
| 6 | Design-system conformance: no off-scale spacing, no new colours, mixed font stack on every Japanese surface | Visual |
| 7 | Full keyboard pass through fact review | Interaction |
| 8 | **The application loads**: static assets served, the SPA mounts, the sign-in button reaches Google | Covered by the browser smoke test (§2.9) since 2026-09-30; kept as the fallback if it is ever removed. The *server's* sign-in path is now automated (§2.9); what is left here is the browser: the bundle, the SPA mount, and the button that starts the redirect |

**Checklist item 1 is a release blocker.** If it fails, nothing ships.

For the English résumé, firstmate imported the demo-record file
`Kenji-Moriyama-Resume-2026-10.docx` into Google Docs on 2026-10-18 without an
import error. Every section, job header, bullet list and the Languages line
(`TOEIC Listening & Reading 865`) remained intact. The real Microsoft Word
opening check is pending the owner; item 1 is not yet complete.
On 2026-10-22 the issue #109 worker opened the same demo-record résumé in Microsoft Word 16.114 on
macOS and saved it as a PDF from Word, with no error or repair prompt; the comparison with the app's
own PDF is in `docs/06` that day. The owner's own check of item 1 is still outstanding.

**Item 2 was run on 2026-12-12** against the accepted production 履歴書: opened in Microsoft Word
on macOS with no error or repair prompt, page setup 595.3 × 841.9 pt (A4), two pages, saved as PDF
from Word and read page by page. The grid's columns line up on both pages, the photo sits inside its
cell, the 学歴・職歴 header repeats at the top of page 2, and no row splits across the break. What a
physical printer does to the margins is not covered; the PDF is what a printer is sent.

**Item 3 was read on 2026-12-12** against the accepted production 職務経歴書 and Japanese story (#117):
the 職務経歴書 keeps its two voices apart and reads as Japanese business writing, but both documents told
finished work with 〜ています. That is now a register rule (`docs/06`, that date).

**Item 4 is runnable, and its structural half was run on 2026-09-13** against the first generated
pair. Both stories became `buildable` that day. The structure is not a judgement and is not read by
hand: both are generated from one computed chapter plan and a generation whose chapters do not match
it is refused (`src/render/chapters.ts`, `docs/06` 2026-09-13). The pair came back with identical
section keys in identical order, nine chapters each, block counts within one of each other in six of
the nine, and the Japanese half running 9,558 characters to the English half's 22,003, which is the
ratio the register asks for. Neither carries 貴社 or 御社; 98% of Japanese sentences end です・ます.

**What is left of item 4 is the judgement, and only the author can make it**: whether the two
chapters under one key tell the same story, and whether the Japanese one reads as Japanese rather
than as the English one translated. Read the pair side by side, chapter by chapter.

**The judgement half was run on 2026-09-19**, and item 4 is now done for the first pair. The author
read the two stories chapter by chapter and accepted both; each is version 1 of its render. The
pair read was the second generation of each story, the first of each having been superseded and
dismissed. As a reading aid, each chapter was shown with the fact ids its two halves cite: four
chapters cite identical sets, and the other five share between 35% and 74% of their facts, which is
where drift would show first if there were any. The attribution check reported nothing on either
story.

**Item 3 was run on 2026-09-12, against the second 職務経歴書 generated that day.** The register
holds: no bullet ends in です・ます, no bullet uses a first-person pronoun, 体言止め is consistent
across the experience bullets and the skills rows, and です・ます体 holds in 経歴要約 and 自己PR. It
reads as Japanese business writing rather than translated English, which is what the item asks.

Running it found two faults the automated checks did not. The first generation headed all four
employers in Latin while the record held 株式会社… for every one, and filled three 事業内容 rows the
register says to omit. Both are fixed and both are in the decision log under 2026-09-12; the second
is now caught by a fourth attribution invariant rather than by a person reading. That is the value of
a judgement item: it is the only check that reads the document as a document.

**Item 2 is runnable and has not been run.** 履歴書 became buildable on 2026-09-11, so it has
something to print. It is in the state "never been run" rather than "cannot be run yet".

**Item 1 was run for the 履歴書 on 2026-10-24** (#117, the two-page layout). The issue worker
downloaded the demo record's 履歴書 from the app, and again after adding four invented employers to
make eight, and opened both in Microsoft Word 16.114.1 on macOS, saving each to A4 PDF from Word.
Both opened with no error or repair prompt. Both are two pages: page 1 ends inside 学歴・職歴, page 2
opens with its 年 / 月 header repeated, then 免許・資格, and 志望動機 and 本人希望欄 are on page 2. No
row splits across the break. The same check passed on 66 records built from the template with none to
eight employers, zero to six certifications, one- and two-line addresses and a 志望動機 four times the
usual length. This is the paper half of item 2 done on screen; printing to A4 is still not run, and
the owner's own check of item 1 is still outstanding.

**Item 1 was run for the Japanese PDFs and the 職務経歴書's new `.docx` on 2026-10-25** (#117). The
issue worker generated the demo record's 履歴書 and 職務経歴書 with an invented scripted model,
accepted both, and pressed each card's `Download` and `Word`: the files saved as
`履歴書_森山健二_20261025.pdf`, `職務経歴書_森山健二_20261025.pdf` and the two `.docx`. Both `.docx`
opened in Microsoft Word 16.114.1 on macOS with no error or repair prompt and were saved to PDF from
Word. That Mac has no BIZ UDPGothic; Word set the 職務経歴書 in 游ゴシック for Latin and Japanese alike,
with no Times New Roman, and on the same three pages as the app's PDF. Select All and Copy in
PDFKit (what Preview uses) gave each app PDF's text whole and in reading order: the 職務経歴書's
header as `会社名 雇用形態 期間`, the 履歴書's cells row by row. The owner's own check of item 1 is
still outstanding.

The employer-name fault above did NOT reach it. The 履歴書 builds its 学歴・職歴 rows from its own
input builder in `src/server/services/rirekisho.ts`, which reads `nameJa` directly and always has;
`collectRenderInputs` supplies only the prompt behind 志望動機. So the table a reader sees was correct
in both accepted versions, and what the fix changed for this render is the employer names the
motivation prompt was shown.

**Two of these items need a browser that the Claude Code Browser pane is not.** Item 7 needs
keystrokes the pane does not deliver — a capture-phase `keydown` listener there records nothing and
focus never moves — and the pane also renders the app's minimum-width gate. Item 5 needs a window
that is genuinely in front: a tab reporting `document.visibilityState === "hidden"` does not animate
smooth scrolling, so `scrollTo({behavior: "smooth"})` is a silent no-op and a scroll that appears not
to happen proves nothing. Both want real Chrome, wider than 1280px, visible, and clicked into once
before the first key — see the 2026-09-03 decision-log entry.

**Items 5, 6 and 7 may be driven by an agent** — Claude Code's browser tooling can open the app,
interact with it and report what it sees, which is faster and more consistent than the author doing
it by hand. This is **exploratory verification, not testing**: it is non-deterministic, it costs
tokens per run, and it does not run in CI. It replaces part of the manual pass; it replaces nothing
in §2. Items 1–4 stay human — they are judgement calls about a document a person will read.

---

## 4. Deliberately untested in v1

| Not tested | Why acceptable |
|---|---|
| Model output *quality* | Not assertable. This is what the by-eye comparison against the hand-produced documents is for |
| A broad end-to-end suite | One smoke test exists (§2.9). Beyond that, E2E suites rot fastest and catch least at three screens and one developer |
| Visual regression / screenshot diffing | One developer and two themes whose contrast `npm run lint` already holds to a number (`05` §8b). The setup cost exceeds the bugs it would catch |
| Load and performance | One user. Revisit at the first invited second user |
| Better Auth internals | Testing a maintained library's own behaviour. **Our allowlist and session middleware are tested; its storage, crypto and cookie attributes are not.** Since 2026-09-02 the sign-in *path* is walked end to end against a local issuer fixture (§2.9) — that asserts our wiring through Better Auth, not Better Auth |
| Browser compatibility beyond current Chrome and Safari | One known user on those browsers |
| `.docx` byte-level output | Brittle and meaningless. Structure is asserted; fidelity is checklist item 1 |

**One end-to-end test exists and no more** (§2.9). The flows in `09-user-flows.md` are otherwise
verified by API integration tests plus the manual checklist.

---

## 5. When tests run

| Trigger | What runs |
|---|---|
| Pre-commit | Type check, lint |
| Every push, every PR | Full suite against Docker Postgres |
| Before a milestone is called done | Full suite **plus** the §3 manual checklist |

**A failing §2 test is never skipped or marked pending to unblock a merge.** Each one guards a
failure that is invisible in production, which is precisely why it would be tempting.
