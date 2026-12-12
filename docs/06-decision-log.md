# Decision Log

Append-only. The answer to every future "why is it like this?"

---

### [2026-08-11] Name: Track Record

- **Decision:** The project is called **Track Record**; repo `track-record`.
- **Alternatives considered:** `career-ledger` (the working name it replaced), Dossier, Provenance, Throughline, Rireki (履歴), Ashiba (足場).
- **Reason:** Naming principle agreed in the kickoff session — *name the record, not the output*. The résumé is one render out of five, so a résumé-derived name would lock the product to its least interesting layer.
- **Revisit if:** Domain, npm or GitHub-handle availability turns out to be blocking — availability is **unverified**, and "track record" is a common phrase. Check before any public use.

---

### [2026-08-11] Build for one user, do not foreclose multi-user

- **Decision:** Serious side project, built for the author first. No multi-tenancy, roles, or settings surfaces in v1 — but no schema decision that assumes exactly one person exists, either.
- **Alternatives considered:** Single-user by construction (simplest, cheapest); multi-tenant from day one (product-shaped, speculative).
- **Reason:** This line is what keeps speculative complexity out while leaving the product option open. The likely wedge if it ever becomes a product is **bilingual** — very little on the market handles 履歴書 and 職務経歴書 properly alongside Western résumés.
- **Revisit if:** A second real user appears, or the project is explicitly abandoned as a product.

---

### [2026-08-11] The app owns all five renders

- **Decision:** Track Record stores career facts as structured data **and generates all five outputs itself** — English résumé, 履歴書, 職務経歴書, and the two career stories (EN/JA). AI generates the prose portions in-app. The current workflow of leaving the record and hand-prompting an assistant against the raw corpus is replaced, not wrapped.
- **Alternatives considered:**
  - *Record only* — app stores structured facts, rendering stays a manual prompting step outside the app. Rejected: the record would be all input and no output, unrewarding to maintain, and none of the three stated pains (slow updates, non-repeatable output, wholesale rewrites) would actually be fixed.
  - *Record + deterministic renders only for structured formats* — app generates 履歴書 (a rigid form) and feeds the rest. Rejected: leaves the highest-frequency artifacts (résumé, 職務経歴書) outside the system, so the loop stays half-manual.
- **Reason:** The outputs are the reason the record exists. An app that produces the record but not the documents moves the work rather than removing it.
- **Revisit if:** Generating publication-quality 職務経歴書 prose proves to need more hand-tuning than it saves — in which case the fallback is app-owned structure with a human-edited prose layer, not a return to raw prompting.

---

### [2026-08-11] All five renders are AI-generated, but every change lands through a reviewed diff

- **Decision:** The app generates all five documents, **including both career stories**. No generated output ever replaces the stored version silently. Each regeneration produces a *proposed* version; the author sees a diff against the current version, and accepts or rejects it. Every accepted version is retained and restorable.
- **Alternatives considered:**
  - *Human-authored stories, app fact-checks only* — recommended during the interview on the grounds that the stories' value lies in admitting failures an AI wouldn't volunteer. Rejected on a factual correction from the author: **the existing career stories were themselves AI-generated** from the other documents, so the premise that they are irreplaceable hand-written work was wrong.
  - *Generated first draft, then human-owned forever* — rejected as unnecessary once diff review exists; the review gate provides the same protection without freezing the document.
  - *Full regeneration with no review* — rejected: this is exactly the current pain (wholesale rewrites that silently discard prior hand-tuning).
- **Reason:** The risk was never generation itself, it was **unreviewed overwrites**. A diff-and-accept gate removes that risk while keeping the app's full authorship of all five outputs. It also converts the kickoff's third pain into a solved problem rather than a tolerated one.
- **Prior art to draw on:** Word Track Changes / Google Docs Suggesting mode (per-change accept/reject granularity, and the closest fit since three renders are `.docx`); GitHub pull-request review (the review-a-proposed-version model); Google Docs / Notion version history (restore as the safety net).
- **Known hard part, deferred to Phase 4:** diffing Japanese prose. Japanese has no inter-word spaces, so word-level diffs require a segmenter; character-level diffs on Japanese are unreadable.
- **Revisit if:** Review friction makes the author stop regenerating altogether — at which point the fix is coarser granularity (accept whole sections), not removing the gate.

---

### [2026-08-11] Capture is document ingestion, not repository access

- **Decision:** New material enters Track Record by **importing a document** — the long per-project technical case study the author already generates by running a standing prompt inside a work repository — plus **short manual capture** for work that leaves no repository trace. The app reads the imported document and proposes structured facts; the author accepts or rejects each one. **The app does not connect to any work repository, ticket system, or git host in v1.**
- **Alternatives considered:**
  - *Git / ticket integration* — automatic harvesting from commits and issues. Rejected on three grounds: (1) the repositories are client-owned and private, on a corporate network, so pointing a personal side project at them is an NDA and credential-handling problem rather than an engineering one; (2) the strongest career material (a vendor negotiation, a network diagnosis, an enterprise migration runbook) left almost no commits, so automated harvest would over-represent the least interesting work; (3) the author already has a working generator, so the app would be rebuilding it.
  - *Manual structured data entry only* — rejected: it is data entry, and data entry is what gets skipped on a busy week.
  - *The app owns the case-study generation prompt itself* — deferred, not rejected. It requires repository access, so it inherits problem (1).
- **Reason:** Capture is not actually missing today. What is missing is the step **after** capture: nothing distils the long document into reusable facts, so every render re-reads the whole corpus. Ingestion is the smallest change that closes that gap.
- **Revisit if:** The author's own repositories (personal projects, open source) become a significant share of the record — those carry no NDA constraint and could be read directly.

---

### [2026-08-11] Facts carry provenance; impact framing happens at render time

- **Decision:** Every fact in the record stores a **provenance tag** with three possible values — **Measured** (an observed number, with a pointer to the passage that proves it), **Attested** (true and done by the author, but not numeric), **Generated** (inferred or estimated by a model, not yet confirmed). **A Generated fact is never used in any render** until the author promotes it to Measured or Attested. Facts are stored plainly; résumé-style impact phrasing is applied **at render time**, not baked into storage.
- **Alternatives considered:**
  - *Store facts as already-optimised résumé prose* — which is what the author's existing generation prompt produces (it explicitly instructs the model to "sound amazing" and write like a Staff engineer). Rejected: it launders confident phrasing into the permanent record, and months later there is no way to tell which numbers were measured and which were generated.
  - *A single verified/unverified boolean* — rejected as too coarse. Most of the author's strongest material is true but non-numeric, and a binary flag pushes it into the same bucket as model invention.
- **Reason:** A résumé claim that cannot be defended under interview questioning is worse than no claim. Provenance makes each rendered bullet traceable back to the passage that proves it. Separating storage from phrasing also lets one fact render in two registers — a strong action-verb bullet for the English résumé, and the flatter factual register that 職務経歴書 convention actually rewards, where "sound amazing" would hurt.
- **Revisit if:** The three-value tag proves to be friction at capture time — the fallback is defaulting more aggressively to Attested, not removing the distinction.

---

### [2026-08-11] Confidentiality model: private sources, three-level fact disclosure, scrub-by-default

- **Decision:** Confidentiality is enforced on two separate objects.
  1. **Source documents are always private.** An imported case study is never rendered, exported, or included in any output. It exists solely to prove facts. No per-document decision exists.
  2. **Facts carry a disclosure level** — **Public** (renderable as-is to any employer), **Restricted** (renderable only in generalised form — the client becomes a category, the system becomes a description), **Private** (never renders under any circumstance: other people's names, internal identifiers, tenant/subscription/app IDs, hostnames, IP ranges, employee numbers).
  - **Ingestion scrubs by default.** On import, anything categorically Private by shape — GUIDs, IP addresses, email addresses, employee numbers, personal names other than the author's — is flagged Private without asking. Promotion is possible but never accidental.
  - **The author's own PII is a separate axis, not a tier.** Home address, phone number and date of birth are required by 履歴書 convention and must never appear in any other render. This is a per-render field rule.
  - **Client identity is not named by default.** Where the author's employer was a vendor or SI and the work was for a named client, renders describe the client by category rather than naming it, with a per-render override available.
- **Alternatives considered:**
  - *A single confidential/not-confidential flag* — rejected: it collapses "cannot be said at all" and "can be said in generalised form", and the second category covers most of the author's strongest material.
  - *Classify at render time instead of at capture* — rejected: it re-litigates the same judgment on every render and makes leaks a function of attention rather than of stored state.
  - *Name clients by default* — rejected: it is simultaneously the most impressive-sounding and least defensible detail, the most likely to be NDA-covered, and the one a hiring manager cares least about relative to what was actually built.
- **Reason:** The failure mode is asymmetric. An over-cautious résumé costs a sentence; a leaked client identifier costs a career. Defaults therefore point toward secrecy in every ambiguous case.
- **Revisit if:** A specific client relationship is confirmed in writing as disclosable, in which case the override is used for that client rather than the default being changed.

---

### [2026-08-11] v1 scope: five renders only

- **Decision:** v1 produces the **English résumé, 履歴書, 職務経歴書, and both career stories (EN/JA)** — nothing else. LinkedIn is `LATER`. The portfolio site is out. The legacy master document is **retired**, not supported.
- **Alternatives considered:** Including LinkedIn in v1 (genuinely cheap as a copy-paste text render, and the only one worth arguing about); including the portfolio site; keeping the master document in sync.
- **Reason:** Each render is a format the app must get *conventionally* correct, and 履歴書 alone is a rigid grid with non-negotiable rules. Five is already ambitious; six is where the schedule breaks and the result is five mediocre documents instead of five good ones. Maintaining the legacy master document alongside the new record means running both systems, which is how migrations die.
- **Revisit if:** All five renders reach M2 quality — LinkedIn is the first thing to add, and it should cost very little at that point.

---

### [2026-08-11] Milestones instead of dates, with one review checkpoint

- **Decision:** Success is defined by three ordered milestones (M1 one document end-to-end → M2 all five renders → M3 old workflow retired) rather than calendar targets. The operative success criterion is behavioural: **the date the author stops hand-editing the work-summary corpus.** One calendar entry exists — a **review checkpoint on 2026-11-11** — which is a scheduled question ("is this still moving?"), not a deadline.
- **Alternatives considered:**
  - *The template's 30-day / 6-month targets* — rejected: the author has no fixed weekly time budget and explicitly intends to work on this until it is right. A fantasy date in the brief is worse than no date, because the document stops being believed.
  - *No dates at all* — rejected: the project's stated shape ("until I feel it's perfect", "will continue to grow and evolve") makes *never actually used* a realistic failure mode. The checkpoint is the countermeasure.
- **Reason:** The existing hand-run workflow already produces documents today. Track Record only wins once it is in use, so every scope decision is aimed at making M1 small enough to reach. M1 deliberately excludes four of the five renders and all but one employer.
- **Revisit if:** M1 is incomplete at the November checkpoint — the response is to cut M1 smaller, not to extend it.

---

### [2026-08-11] Six record entities, only one of them expensive

- **Decision:** The record holds **Profile, Employer, Role, Project, Fact, Credential**. Only **Project** uses the heavy document-import-and-distil path; the other five are small forms. **Credential covers certifications and education together** (both are an institution, a name and a date). **Skills are not an entity** — they are derived from facts as candidates, with the author curating which appear and in what order. **Career stories are renders, not entities.**
- **Refinements added after reading the actual render contract in `local/`:**
  - **Employer** must carry 資本金 (capital) and 従業員数 (headcount) alongside a business-description paragraph and 職種 — conventional required fields of 職務経歴書 with no English-résumé equivalent, and therefore easy to omit and discover late.
  - **Project** needs an **employed vs independent** flag. The English résumé renders `PROJECTS` as a section separate from `PROFESSIONAL EXPERIENCE`, so a model that requires every project to hang off an employer cannot render it.
  - **Employment and education entries need a per-render inclusion rule.** 履歴書 convention requires the complete chronological 学歴・職歴 with no unexplained gaps, including non-software employment; the English résumé is free to be selective. The rule is explicit inclusion per render — not deletion, not hiding.
  - **Prose sections are render output, not stored entities** — `PROFILE`, 経歴要約 and 自己PR are generated from facts. 自己PR and 経歴要約 are different registers and need separate generation instructions rather than one shared summary.
- **Alternatives considered:**
  - *Skills as a first-class hand-maintained list* — rejected: it drifts immediately from the work that proves it, which is the exact problem this project exists to solve. Pure derivation was also rejected on its own, because two renders need grouping and ordering that derivation cannot supply.
  - *Separate Certification and Education entities* — rejected as an unnecessary split of identical shapes.
  - *Running all six entities through the import pipeline* — rejected: the author's stated cadences show only project work is frequent and effortful. Certifications, education, roles and employers change a few times a year and are a one-minute form.
- **Reason:** The entity list follows the update cadence, and the cadence is wildly uneven. Modelling the cheap entities as if they were expensive is the obvious over-engineering trap here.
- **Deferred to Phase 4:** the exact 履歴書 field-by-field contract, to be extracted from the actual file in `local/JAPANESE/` when the schema is written. It is a non-negotiable conventional format and guessing at it now would surface as a compliance bug late.
- **Revisit if:** A render turns out to need a field no entity carries — the field is added to an existing entity before any new entity is introduced.

---

### [2026-08-11] Renders are dated versions; applicant tracking is LATER

- **Decision:** Each render is a **dated, versioned document**. Generating a 履歴書 stamps it with the date and keeps it in version history; a later generation with different emphasis is a new version, not a replacement. v1 does **not** track which company a document was sent to, application status, or per-company tailoring rules.
- **Alternatives considered:** An **Application** entity (target company, submission date, status, per-application 自己PR and résumé variants). Deferred, not rejected.
- **Reason:** In Japanese practice 履歴書 is an artifact submitted to a specific employer on a specific day, and 自己PR is usually tuned per application — so the pressure toward per-application tracking is real. But that is applicant-tracking, a different product bolted onto this one. Dated versions retain the essential benefit (the sent document can always be found) at a fraction of the cost.
- **Revisit if:** The author starts a real job search and finds themselves tracking applications outside the app anyway.

---

### [2026-08-11] LLM provider choice deferred to Phase 4

- **Decision:** Whether the generation layer runs on Anthropic or OpenAI models is **deliberately not decided in Phase 1**. It will be settled in `03-technical-design.md`.
- **Alternatives considered:** Picking now to unblock design work.
- **Reason:** Nothing in the brief or PRD changes based on the answer. The requirement is "the app generates prose from structured facts"; the provider is an implementation detail behind that requirement.
- **Revisit if:** A Phase 1 requirement turns out to be provider-specific (e.g. a hard dependency on a feature only one vendor offers).

---

### [2026-08-11] English interface, bilingual content

- **Decision:** The application interface is in **English**. The record holds Japanese content and generates Japanese documents, but interface chrome, labels and actions are English only.
- **Alternatives considered:** A Japanese interface; a bilingual interface with a language toggle.
- **Reason:** When the chrome is also Japanese it becomes visually hard to separate interface from content — and that separation is precisely what the fact-review screen depends on. A language toggle is multi-user product scaffolding for an app with one bilingual user.
- **Revisit if:** The project acquires non-English-speaking users, at which point interface localisation is a product feature rather than a preference.

---

### [2026-08-11] Design references: one aesthetic source, two interaction sources

- **Decision:** **Linear** is the sole aesthetic reference — palette, density, typography, restraint. Every screen inherits its look from Linear and nothing else. Two products are referenced for **interaction mechanics only**, each scoped to one screen: **Grammarly's editor** for the fact-review screen (document with highlighted spans on the left, per-span cards with accept/dismiss on the right), and **GitHub pull-request review in split view** for the diff-review screen (two versions side by side, word-level marks, accept as one decision).
- **Alternatives considered:**
  - *Notion* — proposed initially and rejected: its strength is authoring long documents, and this app reviews generated output rather than authoring it. Adopting its affordances would pull in a prose editor that no requirement asks for.
  - *Three whole-app references treated equally* — rejected: mixing three aesthetics produces three apps. Separating "what it looks like" from "how it behaves" keeps one visual direction while still borrowing proven mechanics.
- **Reason:** Grammarly's editor is the closest existing analogue to the fact-review interaction, but its visual language is not what this project wants. Naming the split explicitly prevents the prototype from inheriting the wrong half.
- **Revisit if:** A render turns out to need genuine in-app prose editing — then Notion's editing surfaces become relevant again.

---

### [2026-08-12] Diff acceptance is all-or-nothing — corrects the Track Changes precedent

- **Decision:** A proposed render version is accepted or rejected **as a whole**. There is no per-change accept/reject.
- **Supersedes:** the "Prior art to draw on" note in the 2026-08-11 diff-gate entry, which cited Word Track Changes / Google Docs Suggesting mode for **per-change granularity**. That precedent is withdrawn; the review-a-whole-proposal model (GitHub pull requests) and version history as a safety net both still stand.
- **Reason:** Accepting 9 of 11 proposed changes leaves the document no longer matching the record. That is precisely the hand-tuning drift this project exists to eliminate, and the rejected changes would be re-proposed on every future regeneration. If a proposed line is wrong, the correct fix is to fix the **fact**, not to edit the render.
- **Alternatives considered:** Per-change accept (rejected, above); per-section accept (rejected — same divergence at coarser grain).
- **Revisit if:** Whole-proposal rejection becomes common because one bad line keeps blocking twenty good ones — the fix would be better fact-level editing from within the diff, not partial acceptance.

---

### [2026-08-12] Dismissed proposals are retained, but are not versions

- **Decision:** Rejecting a proposal retains it as a **dismissed proposal**, visibly distinct from the version history of accepted versions. The stored current version is left byte-identical.
- **Alternatives considered:** Discarding rejected proposals entirely (rejected — generation is not deterministic, so a dismissed draft may contain phrasing worth recovering); storing them in version history alongside accepted versions (rejected — conflates "what my résumé was" with "what was once suggested").
- **Reason:** Cheap to keep, confusing to mix.
- **Revisit if:** Dismissed proposals accumulate to the point of noise — then age them out rather than removing the concept.

---

### [2026-08-12] No confidence scores in the interface

- **Decision:** The interface displays **no model confidence score, percentage or certainty value**. Provenance (Measured / Attested / Generated) is the only trust signal shown. A confidence value may exist internally for ordering candidates; it is never rendered.
- **Alternatives considered:** Displaying the per-fact confidence the prototype introduced (`p 0.96`).
- **Reason:** It is self-undermining — a model-generated certainty number sitting beside a provenance system whose entire purpose is *not* trusting model certainty. It also adds a third trust axis to a screen that already asks the author to set two.
- **Revisit if:** Candidate ordering proves insufficient without exposing the score — expose ordering, not the number.

---

### [2026-08-12] A Generated fact can be accepted into the record; it is blocked at render time

- **Decision:** Accepting a fact whose provenance is **Generated** is permitted. It enters the record flagged and is excluded when any render is produced. The block lives at **render time**, not at review time.
- **Alternatives considered:** The prototype's stricter behaviour — the accept button disabled until the fact is promoted to Measured or Attested.
- **Reason:** At review time the author often lacks the evidence needed to verify a claim. Forcing the choice then means either discarding a useful lead or promoting something unverified — both worse than parking it. The render-time block delivers the same safety.
- **Revisit if:** Generated facts accumulate unreviewed in large numbers — the answer is better surfacing (the overview's amber "Review N →" row), not a harder gate.

---

### [2026-08-12] Dark theme only; desktop only

- **Decision:** v1 ships a **dark theme only** and is **desktop only**, minimum supported width 1280px. Below 1024px the app states that a wider window is required rather than reflowing.
- **Alternatives considered:** Light mode (rejected for v1 — the prototype has none, and a half-built one is worse than none); responsive/mobile support (rejected — the two core screens are irreducibly two-pane: source beside facts, current beside proposed).
- **Reason:** Making only the overview screen responsive would invite use on a device where the very next click fails.
- **Revisit if:** Quick capture (M3) turns out to be something the author wants to do from a phone — that single screen could ship as a separate narrow surface without making the whole app responsive.

---

### [2026-08-12] Hosted, not local-first — the LLM egress argument decides it

- **Decision:** Track Record is a **hosted web application**, not a local-only tool. The record — including NDA-bound client material and the author's PII — lives in a managed Postgres, not on the author's laptop.
- **Alternatives considered:**
  - *Local-only* — one process on the author's machine, SQLite on disk, nothing exposed to a network. Recommended in Phase 4 initially, then **withdrawn**.
  - *Local-first with encrypted sync* — deferred, not rejected. It solves backup, which is a real problem; the v1 answer to backup is Time Machine plus the S15 export.
- **Reason:** The initial local-only recommendation rested on keeping NDA material off third-party disks. That argument does not survive contact with the product: **the import pipeline sends the same case-study text to a commercial LLM API for fact extraction**, which is the core of the application and happens regardless of where the database sits. Once that egress is accepted, a managed Postgres behind authentication is the same category of exposure, not a new one. The risks that remain and are actually addressable are (1) leaking a connection string from the public repo, (2) the LLM provider's data-retention policy, and (3) weak single-user auth — all of which are handled in `03-technical-design.md` rather than by refusing to deploy.
- **Revisit if:** a future capability makes on-device extraction viable at acceptable quality, at which point local-first stops costing the product anything.

---

### [2026-08-12] Stack: Cloudflare Workers · Neon Postgres · Drizzle · Vite + React + Hono

- **Decision:** **Cloudflare Workers (paid, $5/month)** for compute and static hosting, **Cloudflare Workflows** for the import pipeline, **Neon Postgres** (free tier) for data, **Drizzle** as the ORM, and a **Vite + React SPA served as Workers static assets with a Hono API on the same Worker**. Local development runs Postgres in Docker.
- **Alternatives considered:**
  - *Next.js on Vercel* — recommended first and rejected. Vercel Hobby is $0 and zero-config, but the app has no public surface, no SEO, and nothing to server-render, so Next.js's core value does not apply; and Vercel's function-duration limits fight the requirement that extraction be incremental.
  - *Next.js on Cloudflare via the OpenNext adapter* — rejected. A translation layer between a framework built for one platform and a runtime that is not that platform, bought for framework features this app does not use.
  - *AWS or Azure* — rejected on cost shape rather than capability. Both offer a generous 12-month free tier followed by a bill for an always-on managed Postgres, which is the worst possible shape for a database used a few times a month. Avoiding that by keeping Neon means paying a hyperscaler for compute while maintaining IAM, networking and a deploy pipeline for a three-screen single-user app. Azure was additionally defensible on the author's Microsoft certifications; familiarity was judged not scarce enough to buy the complexity.
  - *Cloudflare Workers free tier* — rejected. 10 ms CPU per request is fine for I/O-bound work but not for Japanese segmentation, word-diffing, and `.docx` assembly, all of which are real CPU. It would work until it abruptly did not.
  - *Cloudflare D1 instead of Neon* — rejected. Postgres gives `jsonb`, arrays and full-text search that the fact model wants, and the author already runs a Neon project.
- **Reason:** Cloudflare is the only one of the three candidate platforms whose cost stays flat and low forever rather than expiring after twelve months, and **Cloudflare Workflows is a better answer to this application's hardest runtime problem than anything the alternatives offer**: the import pipeline is roughly 95% waiting on an LLM, Workflows bills only while code executes so waiting on a third-party API costs nothing, and durable multi-step execution survives a redeploy mid-import, retries a failed chunk without redoing the rest, and produces the incremental progress that `10-screen-specifications.md` requires. Drizzle was chosen over Prisma because its migrations are readable SQL and its TypeScript schema can be kept literally in sync with `04-database-schema.md`, so the document cannot drift from the code.
- **Known cost of this choice:** a Vite/Hono SPA is less defaulted-to by coding agents than Next.js. Judged smaller than the complexity of the OpenNext adapter.
- **Revisit if:** the app acquires a public surface (the portfolio site is explicitly a separate product), or Workers CPU limits become binding on `.docx` generation.

---

### [2026-08-12] No object storage in v1

- **Decision:** Source documents, extracted text and generated `.docx` renders are stored **in Postgres** — original bytes in `bytea`, extracted text alongside. No S3, Azure Blob or R2.
- **Alternatives considered:** Object storage for uploaded documents and generated files, which the author's initial infrastructure list assumed.
- **Reason:** The PRD puts the entire existing corpus at roughly **2.4 MB of prose**. Source documents, extracted text and generated renders together are single-digit megabytes for years. Object storage would add a second credential, a second failure mode and a second thing to back up, in order to store less data than a phone photo.
- **Revisit if:** the record starts holding binary assets that are genuinely large — scanned certificates, portfolio images. Moving to object storage is then a one-table migration.

---

### [2026-08-12] Local development shares the schema, never the data

- **Decision:** Migrations are applied to both local and production databases, so the **schema** stays in sync. **Data does not.** Local development runs Docker Postgres seeded with invented data; production is the only place the author's real record exists.
- **Alternatives considered:** Cloning production into local development, or using a Neon branch of the production database for local work — the obvious reading of "local dev should sync with the deployed stuff".
- **Reason:** The real record is NDA-bound client material plus the author's home address, phone number and date of birth. Copying it into a development database multiplies the number of places it exists for no benefit, and `CLAUDE.md` already requires that test fixtures and seed data be invented rather than sampled.
- **Revisit if:** a production data bug proves impossible to reproduce against invented data — in which case the answer is a better anonymised fixture, not a copy.

---

### [2026-08-12] Generation layer: Anthropic `claude-opus-5`, behind a two-function provider seam

- **Decision:** The generation layer runs on **Anthropic, model `claude-opus-5`**, for both fact extraction and render generation. This settles the choice deliberately deferred on 2026-08-11. The provider is reached through a **two-function seam** — `extractFacts(sourceText, context) → CandidateFact[]` and `generateRender(facts, renderSpec) → string` — and nothing else in the application knows a model exists.
- **Alternatives considered:**
  - *Claude Opus 4.8* — rejected outright. Previous generation at an identical $5 / $25 per million tokens, so choosing it buys nothing.
  - *GPT-5.6 Sol* ($5 / $30, rising to $10 / $45 on long-context requests) — rejected: costs more per output token than Opus 5 with no capability this product can name in exchange.
  - *GPT-5.6 Terra* ($2.50 / $15) — **not rejected; queued for the M2 bake-off.**
  - *Kimi K3* ($3 / $15, 1M context) — **not rejected; queued for the M2 bake-off, and the challenger most worth beating.** Moonshot published its weights publicly, which is the same insurance one layer down that story S15 (export the record) provides at the data layer — relevant because the brief intends this to be a permanent system of record maintained over years.
  - *Grok 4.5* ($2 / $6) — rejected on two concrete grounds: per-call tool billing ($5 per 1,000 calls) is a poor fit for a pipeline built on function calls, and xAI's current API data-retention and training terms have not been read by either the author or the agent. Routing NDA-bound client material through unread terms is not acceptable.
- **Reason:** At this workload the entire cost spread between the cheapest and most expensive candidate is roughly **$15 per year** — extracting the whole 2.4 MB corpus once costs about $3.00 at Opus 5 rates — so cost decides nothing and the best available output should simply be bought. Long context and strict-schema function calling are available on every candidate, so they decide nothing either. What genuinely differentiates them is **Japanese generation quality in two specific registers** (the flat factual voice 職務経歴書 rewards, and the persuasive voice of 自己PR and キャリアストーリー), which no public benchmark measures. That question is answered empirically, not by specification — and the ground truth already exists in `local/JAPANESE/`.
- **Consequence — the M2 bake-off:** when the Japanese renders are built, generate 職務経歴書 from identical facts on `claude-opus-5`, Kimi K3 and GPT-5.6 Terra, and compare each against the author's existing hand-produced document. Cost of the experiment is roughly $2.
- **Standing rule before committing to any provider:** read that provider's current API data-retention and training policy. Anthropic does not train on API inputs by default; the others must be verified rather than assumed.
- **Revisit if:** the M2 bake-off shows a challenger writes materially better Japanese — the seam makes the swap a config value and one adapter file.

---

### [2026-08-12] BudouX resolves the Japanese word-diff problem

- **Decision:** Japanese prose is segmented for diffing with **[BudouX](https://github.com/google/budoux)** (Google, ~15 KB, no runtime dependencies), which splits text at 文節-scale phrase boundaries — the exact unit `10-screen-specifications.md` §Japanese variant specifies for diff marks.
- **Alternatives considered:**
  - *`Intl.Segmenter` with `granularity: 'word'`* — built into Node and every modern browser, zero dependencies, and therefore the first thing tried. **Rejected on measured evidence:** it over-splits badly, breaking `そごう` into `そご`/`う` and `レイテンシ` into `レイ`/`テン`/`シ`. Marks on those boundaries would be close to unreadable.
  - *kuromoji.js (MeCab/IPADIC port)* — morphologically accurate, but ships a ~15 MB dictionary, which is a poor fit for a Worker and far more precision than a diff needs.
  - *Character-level diffing* — already forbidden by the PRD and the design system.
- **Reason:** Verified against the author's real 職務経歴書 in `local/JAPANESE/` — 62 long paragraphs parsed. Chunks average 7–9 characters, boundaries land at phrase scale, mixed Latin/Japanese runs stay intact, and parenthesised technology lists segment cleanly. The one observed flaw is an occasional split of `〜に|よる` where `による` is a single unit; an over-split boundary yields a slightly smaller changed span, never an unreadable one.
- **Consequence:** the "hardest known technical problem" flagged on 2026-08-11 is a library call plus a token-level diff, not a research task.
- **Revisit if:** review of real diffs shows the `〜による` class of over-split is actually distracting — the fallback is a small post-processing rule that merges known particle-plus-auxiliary pairs, not a different segmenter.

---

### [2026-08-12] Better Auth with Google OIDC; no Cloudflare Access

- **Decision:** Authentication is **Better Auth**, with **Google as the OIDC provider**, running in the Hono API on Workers with the Drizzle adapter against Neon. The application is **publicly reachable**. Cloudflare Access is not used.
- **Alternatives considered:**
  - *Cloudflare Access (Zero Trust, free to 50 users)* — recommended first and **withdrawn**. It is the stronger pure-security answer, because no unauthenticated request reaches application code at all. Rejected on two grounds: it is an internal-tools gate priced at $7/user that **cannot become product authentication**, so it would have to be ripped out precisely when the author had other priorities; and the author has shipped Better Auth with Google OIDC repeatedly, which defeats the generic "hand-rolled auth is a liability" argument that motivated the recommendation.
  - *Hand-rolled email-and-password* — not seriously considered once Better Auth was on the table.
- **Reason:** Better Auth supplies the `user` table that PRD §1's "no design decision may assume exactly one person exists" requires — every Employer, Role, Project, Fact and Credential foreign-keys to `user.id` — so the constraint is satisfied by a library that was going to be installed anyway rather than by an invented parallel table. It is also the only option of the two that survives the brief's stated product wedge.
- **Accepted cost, and its mitigation:** a publicly reachable app means an unprotected route is a real leak rather than an inconvenience. Mitigation is **deny-by-default routing** — Hono middleware requires a valid session on everything except the auth callback routes, so a forgotten route fails closed. This is asserted by test, not by convention.
- **Revisit if:** never expected; the fallback if the app is compromised is to put Access in front temporarily, which requires no code change.

---

### [2026-08-12] Publicly reachable, allowlisted sign-up, isolation tested from day one

- **Decision:** The application is reachable by the public, because the author may ship it for other users in future. **Sign-up is allowlisted to the author's Google account.** Multi-user features are not built. Every data query filters by `user_id`, and that filtering is covered by tests from the first query written.
- **Alternatives considered:** open sign-up (rejected — the database holds NDA-bound client material today, and a stranger creating an account against that deployment is not a risk worth carrying for an option that may never be exercised); keeping the app private and revisiting later (rejected by the author).
- **Reason:** "Reachable by the public" and "supports other users" are different decisions, and the brief puts the second firmly out of scope while naming perfectionism as the risk most likely to kill the project. The schema and auth layer never assume the author is alone; nothing else is built for anyone else. The one thing that genuinely changes engineering *today* is row-level isolation: a missing `where user_id = ?` is invisible in a single-user app and hands one person's career record to another in a multi-user one. Enforcing it from the first query costs nothing; retrofitting it means auditing every query ever written.
- **Revisit if:** a second real user is actually onboarded — at which point removing the allowlist is a config change and the isolation tests already exist.

---

### [2026-08-12] Re-import extracts only from changed passages; fact identity is anchored to the source quote

- **Decision:** Every import is stored as a **version of a source document**, retaining full text. On re-import, the new text is diffed against the previous version and **only changed or added passages are sent to the model**. Untouched passages are never re-read, so no fact drawn from them is ever re-proposed. As a secondary guard, every fact stores a normalised hash of the **verbatim quote** it was extracted from; a candidate whose quote and claim both match an already-judged fact is dropped before the author sees it.
- **Alternatives considered:**
  - *Compare candidate claim text against existing facts* — rejected. The model rephrases, so `Cut deploy time by 40%` and `Reduced deployment time 40%` are one fact and two strings; the author would be re-asked constantly.
  - *Semantic deduplication by embedding similarity* — rejected. It would work, but requires a vector column, an embedding model and a similarity threshold to tune, in order to answer probabilistically a question that document diffing answers **exactly**. "Which parts of this document are new" has a correct answer, not a likely one.
- **Reason:** This satisfies all three clauses of PRD §8's re-import row at once — accepted facts are not duplicated, only genuinely new content is proposed, and previously rejected facts stay rejected — without the app needing to reason about fact identity at all. It reuses the diff machinery the review screen requires anyway, and re-importing a 15%-changed document costs roughly 15% of a fresh extraction.
- **Deferred to M2 as a named open problem:** PRD §8 also requires that **two documents asserting different numbers for the same thing** be surfaced as a conflict. That needs a notion of "the same thing" across documents, which is a harder modelling problem than anything above. It is **impossible in M1** (one document, one employer), so it is recorded in `03-technical-design.md` as an open problem rather than half-solved now.
- **Revisit if:** authors of the same document reorder passages wholesale, making the diff report near-total change — in which case the quote-hash guard carries more weight and may need to become the primary mechanism.

---

### [2026-08-12] Renders are stored as structured content; `.docx` is built on download

- **Decision:** A generated render is stored as **structured content** — an ordered list of sections, each holding blocks, and **every block carries the IDs of the facts it was generated from**. `.docx` is assembled from that structure **on demand at download time** and never stored. Markdown is generated from the same structure for on-screen reading. The two career stories are stored as an ordered list of **chapters**, not as a prose blob.
- **Alternatives considered:**
  - *Store the generated `.docx` as the canonical version* — rejected. Two Word files cannot be meaningfully compared, so the entire diff-review gate (S5) would not function.
  - *Store renders as Markdown* — the obvious choice, and rejected for one specific reason: a Markdown bullet is a line of text with nowhere to record which facts produced it. Story S6 requires every rendered line to resolve to exactly one fact, and the diff screen's rationale bar must state *"From 2 measured facts · <source>, L63 and L79"*. Markdown cannot carry that mapping.
  - *Store career stories as two Markdown documents* — rejected. S11 requires EN and JA chapters to correspond one-to-one; two blobs make that unenforceable, while two chapter lists make it checkable.
- **Reason:** The author raised this as a cost question — that Word generation is token-heavy and regenerating during early iteration would be expensive and slow. **The premise does not hold in this architecture: the model never produces the `.docx`.** The model produces content; the application assembles the file deterministically in code, which costs zero tokens and takes milliseconds. What costs money is generating the words, once per regeneration, regardless of output format. For reference, a résumé regeneration is roughly 7k tokens in / 3k out — about **$0.11** — so a hundred regenerations while tuning prompts costs around **$15**, and the `.docx` assembly across all hundred costs nothing. The conclusion the author reached is correct; the reason is that a binary rebuildable in 20 ms is not worth storing, not that it saves tokens.
- **Revisit if:** a render needs formatting that cannot be expressed in the block structure — in which case the structure gains a block type, not a change of storage format.

---

### [2026-08-12] Two `.docx` strategies, because 履歴書 is a form and the others are documents

- **Decision:** The **English résumé and 職務経歴書 are built programmatically** with the `docx` npm library. **履歴書 is filled into a blank template** using `docxtemplater`, whose open-source core covers the table-row loop the 学歴・職歴 table needs. The two career stories are **not `.docx` at all** — they are read on screen.
- **Alternatives considered:**
  - *One strategy for all three* — rejected in both directions. Building 履歴書's grid programmatically means recreating dozens of table cells and hoping the result passes, against an acceptance criterion that is literally "submit it without a Japanese hiring manager noticing anything off". Templating the résumé and 職務経歴書 is worse, because their length and section count vary with the record.
  - *HTML or Markdown converted via pandoc/LibreOffice* — rejected: not runnable in a Worker.
- **Reason:** 履歴書 is a **form** — a fixed grid whose correctness is conventional and non-negotiable — so the layout should be preserved rather than reconstructed. The résumé and 職務経歴書 are **flowing documents** with nothing fixed to preserve.
- **Confidentiality note:** the 履歴書 template committed to this public repo must be the author's real file **with every value stripped** — no name, address, date of birth, and empty tables. The populated file never enters the repo.
- **Scope:** only the English résumé is required for M1. 履歴書 and 職務経歴書 are M2; the direction is recorded now because it costs nothing and prevents a wrong assumption hardening.
- **Known unknown, recorded rather than guessed:** neither `docx` nor `docxtemplater` has been verified to run on Cloudflare Workers, which is a constrained runtime and both libraries assume Node. This is roughly an hour of testing and does not block M1. Fallbacks if either fails: generate the file in the browser, or move that one step to a Node-compatible runtime.
- **Revisit if:** the Workers spike fails for both libraries.

---

### [2026-08-12] Neon branching: dev branches copy production data

- **Decision:** Development uses **Neon branches created from `main`**, carrying a full copy of the production data. The earlier "local development shares the schema, never the data" entry is **narrowed**: it still forbids committing data to the repo and still requires invented fixtures for tests, but it no longer forbids a dev branch holding the real record.
- **Alternatives considered:** a long-lived `dev` branch seeded with invented data, plus ephemeral branches off `main` used only for migration dry-runs and deleted immediately. Recommended, and **overruled by the author.**
- **Reason (author's):** it is the author's own data and the author is the only developer, so a second copy under the same account is not a meaningful increase in exposure.
- **Standing constraint that survives this:** **no database dump is ever committed to the repo**, which is public. Test fixtures and seed data remain invented, per `CLAUDE.md`.
- **Revisit if:** a second developer joins, at which point dev branches must be reseeded rather than copied.

---

### [2026-08-12] Zustand for UI state, TanStack Query for server state

- **Decision:** **Zustand** is installed from the start for client UI state. **TanStack Query** owns all server data. The boundary is explicit: Zustand holds only ephemeral interface state — which fact card is selected, which filter pill is active, which diff change is highlighted. It never holds records fetched from the API.
- **Alternatives considered:** plain React state until a screen felt awkward, then adding Zustand. Recommended on the grounds that the app's client state is per-screen and shared only between sibling components. **Overruled by the author**, whose argument is that retrofitting state management once the screen count grows costs far more than installing it now.
- **Reason:** the author's reasoning is sound, and the risk it introduces is not the library but the boundary. Server data duplicated into a client store produces two copies of the same record with no rule for which is authoritative — the exact mess the decision is meant to avoid. Writing the boundary down is what makes the choice safe.
- **Revisit if:** Zustand ends up holding anything that came from the database.

---

### [2026-08-12] Diff engine: Myers over tokens, not over lines — two-pass

- **Decision:** Diffing uses the **`diff` library (jsdiff), `diffArrays` over a token list** — the same Myers algorithm git uses, applied at word and phrase granularity instead of line granularity. Two passes: **first align paragraphs between versions by similarity, then diff tokens inside each matched pair.** Tokens are words and punctuation for English, **BudouX phrases** for Japanese.
- **Alternatives considered:**
  - *Git-style line diffing* — rejected. Git compares lines because in code a line is a meaningful unit; in prose a paragraph is one very long line, so a two-word edit would mark the whole paragraph changed.
  - *Single-pass token diff with no paragraph alignment* — rejected. An inserted sentence shifts every following token out of alignment, so the rest of the document reads as changed. The alignment pass is what allows unchanged paragraphs to render identically at full opacity, which `10-screen-specifications.md` requires.
  - *`diff-match-patch` (character-level with semantic cleanup)* — rejected: character granularity is explicitly forbidden for Japanese by the design system.
- **Reason:** the author asked for GitHub's diff model. GitHub's *interaction* model was already adopted in Phase 3; this adopts its algorithm while correcting the granularity. Verified end to end on Japanese prose — BudouX tokens through `diffArrays` produce marks on phrase spans, with a changed figure rendered as one phrase replaced rather than a scatter of single characters.
- **Revisit if:** paragraph alignment produces poor matches on heavily restructured renders — the fallback is a similarity threshold tuned against real proposals, not a different algorithm.

---

### [2026-08-12] One `facts` table holds candidates, accepted and rejected facts

- **Decision:** Candidate facts, accepted facts and rejected facts are **one table** distinguished by a `status` column (`candidate` / `accepted` / `rejected`). Rejected rows are **retained forever**.
- **Alternatives considered:** a separate `fact_candidates` table promoted into `facts` on acceptance (rejected — the quote, offsets, provenance and disclosure would have to exist on both, and deduplication would need to query two tables); deleting rejected candidates (rejected — retaining them is precisely what stops a re-import re-proposing something already judged).
- **Reason:** review is a state change on one object, not a move between two. A single table makes the unique `(user_id, dedupe_hash)` index a one-lookup answer to "have I already judged this?"
- **Revisit if:** rejected candidates grow large enough to affect index performance — the answer is a partial index, not a second table.

---

### [2026-08-12] `credentials` gains `started_on` and `expires_on`; still no seventh entity

- **Decision:** `credentials` carries `kind` (`education` / `certification`), **`started_on`** and **`expires_on`** in addition to the Phase 1 shape of institution, name and date.
- **Reason:** the 履歴書 学歴 section requires **two** dated rows per education entry — 入学 from `started_on` and 卒業 from `awarded_on` — which a single-date shape cannot produce. `expires_on` drives the overview tile's `1 expires Mar 2027` sub-note. This is exactly the case the 2026-08-11 entity decision anticipated: *"a render turns out to need a field no entity carries — the field is added to an existing entity before any new entity is introduced."* Education stays in `credentials`; no seventh entity is created.
- **Revisit if:** education acquires fields certifications cannot share at all.

---

### [2026-08-12] No separate `person` table — `users.id` is the person

- **Decision:** PRD §1's "no design decision may assume exactly one person exists" is satisfied by every record-bearing table carrying `user_id` referencing Better Auth's `users`. **No parallel `person` or `profile_owner` table is created.**
- **Alternatives considered:** a `persons` table separate from auth identity, so the record could outlive an auth provider change (rejected — it duplicates identity across two tables with no rule for which is authoritative, and an auth migration is a data migration either way).
- **Reason:** the constraint is about foreign keys existing, not about a particular table name. `profiles` holds the 履歴書 identity fields and is 1:1 with `users`, which keeps PII in one governed place.
- **Revisit if:** the app ever needs to represent a person who cannot sign in.

---

### [2026-08-12] Education and certifications are separate tables — supersedes the Phase 1 combination

- **Decision:** `credentials` is split into **`educations`** and **`certifications`**.
- **Supersedes:** the 2026-08-11 entity decision, which rejected *"Separate Certification and Education entities … as an unnecessary split of identical shapes."* The shapes turned out not to be identical. `02-product-requirements.md` §2's row *"Credential — one shape covers both"* is stale as of this entry; the PRD is a Phase 1 document and is left as written, with this entry as the correction.
- **Reason:** the split was already visible as strain in the combined table — `started_on` was meaningful for only one kind, `expires_on` for only the other, and a `kind` enum gated which columns were legal. The fields genuinely diverge: education carries faculty (学部・学科), degree, field of study and an **outcome**; a certification carries an issuing organisation, a credential ID and a verification URL. Two tables with honest columns beat one table with half its columns conditionally null.
- **`educations.outcome`** (`graduated` / `completed` / `withdrawn` / `expected`) is a correctness requirement, not decoration: 履歴書 convention requires a withdrawal to read **中退**, not 卒業. Rendering it wrong is a misrepresentation rather than a formatting slip.
- **Two LinkedIn certification fields deliberately not adopted:**
  - *Skills association* — LinkedIn attaches skills directly to a certification. Rejected: it creates a second, hand-authored source of skills alongside the derived one, which is the drift PRD §9.8 exists to prevent. `certifications.technologies` feeds the **same** candidate pool as `facts.technologies` instead, so there is still exactly one place skills come from.
  - *Media attachments* — rejected: there is no object storage, and no render displays them.
- **`credential_id` and `credential_url` are stored but not rendered in v1** — useless to the five renders, useful to the author at renewal time, and two nullable columns.
- **Consequence:** the record now has **seven** entities rather than six. The overview screen's Credentials tile counts both tables together, so no interface change follows.
- **Revisit if:** never expected.

---

### [2026-08-12] Month precision, not day precision, on every calendar column

- **Decision:** Every calendar column in the schema stores a `date` **with the day always `01`**, and the day is **never rendered**. Forms collect month and year only.
- **Alternatives considered:** full `date` precision (rejected — it implies a precision no render uses and forces the author to invent the day they started a job in 2016); a `year`/`month` integer pair (rejected — loses ordinary Postgres date sorting, comparison and arithmetic for no gain).
- **Reason:** noticed while reviewing LinkedIn's certification form, which collects month and year only. 履歴書's 学歴・職歴 and 免許・資格 tables have `年` and `月` columns and nothing finer, and the English résumé and 職務経歴書 are the same. The first draft of `04-database-schema.md` used full dates throughout, which was wrong in a way that would have surfaced as awkward data entry rather than as a bug.
- **Revisit if:** a render ever needs a day. None of the five does.

---

### [2026-08-12] Bootstrap flow: entity extraction from documents the author already holds

- **Decision:** A second extraction target is added — **entity extraction** — which proposes `employers`, `roles`, `educations`, `certifications` and `profiles` fields from an existing 履歴書, 職務経歴書 or résumé. It reuses the same import pipeline and the same card-review interaction as fact extraction; only the target schema differs. **M2.** Added as `09-user-flows.md` Flow 7.
- **Reason:** every flow written before this one assumed an empty record, which is not the author's actual starting position. The existing 履歴書 already contains four employers with industries and dates, seven education entries with 入学 and 卒業, and eighteen certifications. Typing that into forms is an hour of data entry that will be deferred and then skipped; extracting it from a file that already exists is one import. This is the difference between M3 taking an afternoon and taking a month.
- **Rules that fall out of it:**
  - **Entities carry no provenance or disclosure.** Those belong to facts — claims about what the author did. An employer is not a claim.
  - **PII extracted from a 履歴書 populates `profiles` and never becomes a fact.** The author's address is a per-render field rule, not a career claim.
  - **An ambiguous 卒業 / 中退 is never guessed** — `outcome` stays unset until the author chooses. Rendering a withdrawal as a graduation is a misrepresentation.
  - **The bootstrap document is a source document like any other** and, per PRD §6.1, never renders or exports. Importing one's own 履歴書 does not make it emittable.
- **Alternatives considered:** manual forms only (rejected — data entry is what gets skipped on a busy week, which is the same reasoning that produced the import pipeline in the first place).
- **Revisit if:** entity extraction proves less accurate than typing, in which case it becomes a pre-fill for the forms rather than a review flow.

---

### [2026-08-12] An existing hand-written render is never adopted as version 1

- **Decision:** The app does **not** import the author's existing résumé, 履歴書 or 職務経歴書 as `v1` of the corresponding render. Every render version is generated from facts. Existing documents are only ever imported as **source documents** (for entity or fact extraction), never as render versions.
- **Alternatives considered:** seeding `render_versions` with the author's current hand-tuned documents, so the first proposal diffs against the real thing rather than against nothing.
- **Reason:** a seeded version would not be derived from facts, so **no line in it would have a supporting fact**. The rationale bar is required on every change, and it would read *"Removed — no fact in your record supports it"* across the entire document. The first diff the author ever saw would be noise, on the screen the whole review gate depends on. M1's success criterion is a **by-eye** comparison of the generated résumé against the existing one — a better test that requires no feature.
- **Revisit if:** never expected. If the first generated résumé is worse than the hand-written one, the fix is a richer fact model (per the brief's riskiest assumption), not adopting the old file.

---

### [2026-08-12] Sign-up is invite-only — as the model, not as a temporary restriction

- **Decision:** Registration is **invite-only, permanently.** Open sign-up is not a later default that invite-only is holding back; opening it would be a separate decision gated on three concrete preconditions. Today the invite list is a single-address environment variable (`ALLOWED_SIGNUP_EMAILS`); when a second user exists it becomes an `invites` table at the same enforcement point, returning the same `403` and creating no `users` row.
- **Alternatives considered:**
  - *Open sign-up once the app is stable* — rejected. Every user spends the operator's Anthropic budget, so one account importing a 500-page PDF is an unbounded bill against a personal credit card. Growth here is a cost and a legal exposure before it is validation.
  - *A waitlist* — rejected as a product surface for demand that does not exist.
- **Reason (author's, verbatim in substance):** *"I don't want to suddenly have hundreds of users."*
- **Gates that must exist before open registration is even discussable:** (1) a hard per-user spend cap on model calls; (2) per-user rate limiting on the import and generate endpoints; (3) a privacy policy, terms, and an account-deletion path that actually deletes — a legal obligation once strangers store their own PII and their employers' confidential material. A fourth, product-level gate: 履歴書 and 職務経歴書 are currently assumed rather than optional, so a user with a purely Western career would be shown two renders they cannot use.
- **Revisit if:** all four gates are met **and** the author actively wants growth. Meeting the gates alone is not a trigger.

---

### [2026-08-12] One end-to-end smoke test, not an E2E suite — and agent browsing is not testing

- **Decision:** **One** Playwright test in CI, covering the critical path end to end: sign in → import → accept a fact → generate the résumé → accept the proposal → download the `.docx`, asserting a valid zip with the correct MIME type. No broader end-to-end suite. Separately, **Claude Code's browser tooling may drive manual-checklist items 5–7** as exploratory verification.
- **Supersedes:** the first draft of `11-testing-plan.md`, which stated *"explicitly acceptable for v1: no end-to-end browser tests."*
- **Alternatives considered:**
  - *No E2E at all* — recommended first and **withdrawn on the author's challenge.** It left a real hole: nothing would catch **wiring breakage** — auth middleware misconfigured, static assets not served, a route not mounted, the download endpoint returning HTML instead of a file. Every one of those passes unit and API tests and fails the moment the app is opened.
  - *Agent-driven browsing instead of Playwright* — the author's suggestion, and **rejected as a substitute** while adopted as a complement. Three different activities were being conflated: automated regression tests in CI (deterministic, free, every push), agent-driven verification during development (interactive, exploratory, costs tokens per run), and human manual checking. Agent browsing does the second well and part of the third; it cannot do the first, because CI needs determinism and zero marginal cost.
  - *A full E2E suite* — rejected: at three screens and one developer, broad E2E rots fastest and catches least.
- **Reason:** the smoke test is the cheapest possible proof that the deployed application actually works, and it fails for reasons no other test in the plan can see.
- **Revisit if:** a second smoke path is justified — it would be 履歴書 generation, which can fail in ways the résumé cannot.

---

### [2026-08-12] No test coverage target

- **Decision:** The project sets **no coverage percentage**. The eight must-have suites in `11-testing-plan.md` §2 are the target.
- **Alternatives considered:** a conventional 80% line-coverage gate.
- **Reason:** coverage measures lines executed, not failures prevented. It is possible to reach 90% while never asserting that a Private fact stays out of a résumé — which is the single assertion this project most needs. A named list of silent failures is a target that cannot be satisfied by executing code that checks nothing.
- **Revisit if:** a second developer joins, where a coverage floor has value as a social norm rather than as a quality measure.

---

### [2026-08-12] Deploy on merge to `main`; rollback and restore rehearsed before M1 is done

- **Decision:** GitHub Actions deploys on every merge to `main` — type check, tests, migrate, build, deploy, smoke-check `/api/health`. Manual `wrangler deploy` remains available. **The rollback procedure and a database point-in-time restore are each executed once, deliberately, before M1 is called done.**
- **Alternatives considered:** manual deploys only (rejected — the value of CI here is that the tests run, not that the deploy is automated); leaving rollback documented but unrehearsed (rejected — a rollback procedure nobody has run is a hypothesis, and it is exercised for the first time during the incident it was written for).
- **Reason:** migrations run before the Worker deploys, which makes backward-compatible migrations mandatory and makes rollback safe by construction — but only if the path has actually been walked once.
- **Revisit if:** CI outages start blocking urgent fixes; the manual path already exists for that case.

---

### [2026-08-12] A consolidated deferred-work register replaces scattered "later" notes

- **Decision:** `03-technical-design.md` §12 holds a **single register of every deferred item**, each with the trigger that unblocks it, grouped as M2 / M3 / gated-on-second-user / indefinite-with-a-named-fallback. Items leave the table when they ship or when a decision-log entry retires them.
- **Reason:** requested by the author when deferring rate limiting. Deferrals scattered across eight documents are functionally forgotten, and "later" without a trigger is indistinguishable from "never". The register also makes the second-user gates legible as a **group** — rate limiting, spend cap, account deletion, legal documents, error alerting and optional Japanese renders are six items that must land together, and reading them in one block makes clear that inviting a second person is a project rather than a config change.
- **Revisit if:** the register grows past roughly 30 items, at which point it wants to become GitHub issues rather than a table.

---

### [2026-08-12] Styling: Tailwind v4 with `@theme`, plus shadcn/ui used selectively

- **Decision:** **Tailwind v4**, with its `@theme` block generated from `05-design-system.md` and containing nothing else. **shadcn/ui** for a small set of components — Button, ToggleGroup (the provenance and disclosure segmented controls), ScrollArea, Progress, Tooltip, and Dialog at M2 — each **restyled to doc 05 on the day it is added.**
- **Supersedes:** the Phase 4 recommendation of CSS Modules plus a hand-written `tokens.css`, which rested on **two assumptions that are both wrong for Tailwind v4 and current shadcn**:
  1. *"Tailwind duplicates the design system into a JS config, creating a second source of truth."* False in v4. `@theme` registers CSS custom properties **as** design tokens, so `--color-card: #101113` yields both `var(--color-card)` and the `bg-card` utility from one declaration. There is no second source.
  2. *"shadcn is a component library that arrives with opinions to override."* False. shadcn **copies components into the repository**, where they are owned and edited like any other file. It is a code generator, not a runtime dependency, and it fully supports Tailwind v4 and React 19.
- **Reason (author's, and the decisive one):** most of this code will be written by agents, and models write plain CSS less reliably than Tailwind. The mechanism is concrete rather than impressionistic — plain CSS requires inventing class names, managing a separate file, avoiding collisions and remembering what already exists, which is cross-file state, and cross-file state is where models drift. Tailwind colocates styling with the element and constrains the available values.
- **The three guardrails, without which this choice is unsafe:**
  1. **`@theme` is generated from doc 05 and holds nothing else** — a utility cannot exist unless the design system defines it.
  2. **Arbitrary values are lint-banned** (`no-arbitrary-value` in `eslint-plugin-tailwindcss`, off by default and needing tuning for a known false positive on square brackets used in attribute selectors). `p-[13px]` and `text-[#fff]` are how the forbidden list dies quietly.
  3. **A shadcn component is restyled to doc 05 the day it is added.** Its defaults ship a palette and radii that contradict the design system; deferring the edit produces a half-Linear, half-shadcn interface.
- **Not taken from shadcn:** cards, panels and badges. `05-design-system.md` specifies those completely and shadcn's versions would fight it.
- **Alternatives considered:** CSS Modules + tokens + stylelint (the withdrawn recommendation); vanilla-extract or StyleX, where an off-scale value is a **type error** — the strongest possible enforcement, rejected on setup cost and kept as the escalation if drift becomes real; a conventional component library such as MUI, rejected outright.
- **Revisit if:** the interface starts reading as a generic shadcn application rather than the Linear-derived design in doc 05 — the countermeasure is the manual design-conformance checklist item, not a change of tooling.

---

### [2026-08-12] File-to-text extraction: Markdown only in M1, OOXML parsed directly, and versions are never re-extracted

- **Decision:** `.md` and `.txt` in M1, handled by `await file.text()` with **no library**. `.docx` at M2, by unzipping with `fflate` and walking `word/document.xml` directly. `.pdf` **deferred, possibly permanently.** `source_document_versions` gains an **`extractor_version`** column, and **an existing version is never re-extracted in place.**
- **Alternatives considered:**
  - *Supporting all four formats in M1* — rejected. The author's case studies are Markdown, produced by a standing prompt inside each work repository, so M1 never encounters the other three. Supporting them would mean carrying three Cloudflare Workers compatibility risks for documents M1 does not see, and it inflated the pre-M2 spike unnecessarily.
  - *`mammoth` for `.docx`* — rejected, and not on dependency weight. Parsing OOXML directly means **we control paragraph boundaries**, and paragraph boundaries are what line numbering is built on. A library that changed its paragraph handling in a minor release would silently move every line number in the record. The direct approach was verified against the author's real 履歴書 and 職務経歴書 during Phase 4.
  - *`unpdf` for `.pdf` in v1* — deferred. Every document the author holds exists as `.docx` or Markdown.
- **The `extractor_version` rule, and why it is not optional:** fact quote offsets index into `extracted_text`. If the extractor ever changes how it emits paragraphs or whitespace, every stored offset points somewhere subtly wrong — and **nothing surfaces the problem**, because the offsets still resolve to *some* text. Storing the extractor version and forbidding in-place re-extraction means a parser upgrade produces a **new** document version with fresh offsets, while the old version keeps the text its facts were verified against. Asserted by test.
- **Revisit if:** a document arrives that exists only as a PDF.

---

### [2026-08-12] Backups: accept a 6-hour restore window; export is promoted to M1

- **Decision:** Stay on Neon's **free** plan. `GET /api/export` (story S15) is promoted from `SHOULD` · M3 to **`MUST` · M1** and becomes the project's disaster-recovery mechanism.
- **What prompted it:** verification against Neon's own documentation, not a search summary. The Free plan retains **6 hours** of change history capped at 1 GB, and point-in-time restore is supported on **root branches only** — so dev branches have none. `12-deployment-devops.md` had implied an open-ended window.
- **Alternatives considered:**
  - *Automating exports off-platform* — a Cron trigger writing a weekly JSON snapshot somewhere durable. Rejected for now: it reintroduces the object storage `03-technical-design.md` deliberately removed, for a record measured in single-digit megabytes.
  - *Upgrading Neon to Launch* for a 7-day window — rejected: real monthly cost against a stated free-tier-first preference.
- **Residual risk, accepted explicitly:** six hours covers a mistake noticed immediately. Anything older is recoverable only from the most recent export, which means **the backup is worth exactly what the habit of running it is worth.**
- **Revisit if:** the record starts feeling irreplaceable — the first move is automating the export, not upgrading the database.

---

### [2026-08-12] Zero data retention declined for now, and gated on the second user

- **Decision:** **No ZDR arrangement is requested from Anthropic.** Standard API retention applies to extraction and generation requests, which carry NDA-bound client material.
- **Reason (author's):** the record is the author's own data, and the author accepts the risk on their own behalf.
- **Correction this entry records:** Anthropic's structured-outputs documentation is labelled "ZDR Eligible", which is easy to misread as meaning requests using structured outputs are automatically zero-retention. They are not — **ZDR is an organisation-level arrangement requested from Anthropic's sales team.** `claude-opus-5` is eligible; Claude Fable 5 and Claude Mythos 5 are designated Covered Models requiring 30-day retention and **cannot** use ZDR, which is a further point in favour of the model already chosen.
- **Gate:** requesting ZDR moves onto the second-user checklist in `03` §12. At that point the material sent to the model belongs to someone who has not accepted this risk, and the author's own tolerance stops being the relevant standard.
- **Revisit if:** a specific client relationship imposes a written data-handling obligation that standard retention does not satisfy — that would make ZDR a requirement rather than a preference, before any second user.

---

### [2026-08-12] Design-system enforcement is structural: `@theme { --*: initial }`

- **Decision:** The Tailwind theme is declared with **`--*: initial`**, which disables every default Tailwind theme variable, followed by the values from `05-design-system.md` and nothing else.
- **Reason:** verification found this documented capability, and it converts the design system's forbidden list from a review convention into a structural impossibility. With the default theme switched off, **`bg-red-500`, `p-7` and `rounded-xl` do not exist as utilities.** Rule 1 ("no new colors") and rule 7 ("no off-scale spacing or radii") can no longer be violated, rather than merely being caught. This directly answers the concern that motivated the earlier plain-CSS recommendation — that agents drift from a design system nobody is checking.
- **What remains human-enforced**, because no tool can check it: three font weights per screen, no emoji, green/amber/red never decorative, no disabled control without a stated reason, no confidence scores, and border style carrying meaning. These sit on the manual design-conformance checklist.
- **Revisit if:** never expected.

---

### [2026-08-12] Route enumeration for the deny-by-default test uses a project-owned registry, not Hono internals

- **Decision:** Routes are registered through a **thin project-owned wrapper** that records each route in a module-level array. The deny-by-default test reads that array.
- **Supersedes:** the original description in `08` §4 and `11` §2.1, which said the test would walk "the Hono router's registered routes".
- **Reason:** verification found that **`app.routes` is not part of Hono's documented API** — the documented surface is `get`/`post`/`all`/`on`/`use`/`route`/`basePath`/`notFound`/`onError`/`mount`/`fetch`/`request`, and `hono/dev`'s `showRoutes` is a development utility. Resting one of this project's two load-bearing security controls on an undocumented property is how a guarantee quietly stops working after a minor upgrade — **and it would still pass, because an empty route list trivially satisfies "every route returns 401".** A test that cannot fail is worse than no test, because it is believed.
- **Secondary benefit:** registering a route without going through the wrapper becomes a reviewable mistake rather than an invisible one.
- **Revisit if:** Hono documents a stable public route-introspection API.

---

### [2026-08-12] Import pipeline uses the 1-hour prompt cache TTL, not the 5-minute default

- **Decision:** Extraction requests set a **1-hour** `cache_control` TTL on the source document and system prompt.
- **Reason:** verified figures — cache reads cost 0.1× base input, 5-minute writes 1.25×, 1-hour writes 2×, and the default cache lifetime is 5 minutes. Import chunks run as separate Workflow steps and can easily span more than five minutes, especially after a retry, so the default TTL would expire mid-import and every chunk would pay a fresh cache write. **Paying 2× once beats paying 1.25× repeatedly on a cache that keeps expiring.**
- **Also recorded:** the minimum cacheable prompt for `claude-opus-5` is 512 tokens, and the cache is invalidated by changes to breakpoint position, `tool_choice`, thinking configuration, `output_config.effort`, presence or absence of images, and **key ordering inside `tool_use` blocks** — all of which must stay byte-identical across the chunks of one import.
- **Revisit if:** imports routinely complete inside five minutes, where the 5-minute TTL is cheaper.

---

### [2026-08-12] Why TypeScript and Hono rather than Go or another compiled language

- **Decision:** The API stays **TypeScript on Hono**. Go — or any compiled language — is not adopted.
- **Honest framing first:** this was **never a Hono-versus-Go comparison.** Hono followed from choosing Cloudflare Workers, which runs JavaScript and WASM; the router was a consequence, not a decision. This entry exists because the question was asked and the answer had never been written down.
- **Reason — performance is not a constraint this application has:**
  1. The import pipeline is roughly **95% waiting on an LLM**. That is I/O, and no language waits faster. The genuine CPU work is BudouX segmentation, a token diff, and `.docx` assembly over documents of a few hundred kilobytes — milliseconds either way, for one user.
  2. **V8 isolates are not the slow option.** The instinct favouring a compiled language is about steady-state throughput; what dominates real latency is cold starts, and Workers isolates start in single-digit milliseconds — faster than a containerised Go service waking on Cloud Run or Fly. Hono is a thin router and is not where time goes.
  3. **Adopting Go means reopening the hosting decision and losing what decided it.** Go on Workers means TinyGo to WASM: awkward, larger bundles, thin ecosystem. Realistically Go means Fly, Railway or Cloud Run — which forfeits **Cloudflare Workflows** (durable steps, unbilled waiting, resume after redeploy), forfeits the flat $5 with scale-to-zero, and splits one deployable unit into two. The import pipeline would be rebuilt as a job queue with a retry table, or on Temporal.
  4. **The library story is materially better in JavaScript here.** BudouX's reference implementation is JavaScript. `docx` and `docxtemplater` have no clean Go equivalent — the main Go OOXML library is commercially licensed and the alternative is hand-rolling OOXML. Go's strongest Japanese option, kagome, is a dictionary-based morphological analyser — the heavier class of tool already rejected in favour of BudouX.
  5. **One language means one type contract.** The Drizzle schema, the API and the React client share types end to end. Two languages means maintaining that boundary by hand, which for a solo developer is a standing tax.
- **Alternatives considered:** Go on Cloudflare Workers via TinyGo/WASM (rejected — ecosystem and bundle cost for no gain); Go on Fly / Railway / Cloud Run (rejected — forfeits Workflows and the cost shape, and reopens a settled decision); Rust (same objections, plus a steeper cost to a solo maintainer).
- **Revisit if:** this becomes a genuinely multi-tenant product with sustained traffic, **or** profiling shows CPU rather than model latency as the bottleneck. Neither is plausible at one user — and if it ever happens, the two-function model seam and a Postgres database mean the API layer is the **cheapest** component to rewrite.

---

### [2026-08-12] Multi-statement writes use `db.batch()`; `db.transaction()` throws on `neon-http`

- **Decision:** Every multi-statement write goes through **`db.batch([...])`**. **`db.transaction()` is never used** while the application is on the `neon-http` driver.
- **How this was settled:** by reading the **shipped driver source**, not documentation — which had left the question open. In `drizzle-orm@0.45.2`, `neon-http/session.js:151` is literally `throw new Error("No transactions support in neon-http driver")`. The same file's batch path (line 131) calls the Neon driver's `client.transaction(builtQueries, queryConfig)`, so **`db.batch([...])` executes as a genuine single non-interactive Postgres transaction and is atomic.**
- **Why this is a non-event for the design:** the constraint `db.batch` imposes — a fixed statement list decided up front, with no read-then-decide-then-write step inside the transaction — is the same constraint already recorded when the HTTP driver was chosen. The two places it matters, accepting a proposal and finishing an import, both satisfy it. Only the API call changes, not the architecture.
- **Alternatives if it had gone the other way:** the underlying `sql.transaction([...])` from `@neondatabase/serverless` directly, bypassing Drizzle; or moving to the `neon-websockets` driver, which supports interactive transactions but whose `Pool`/`Client` **cannot outlive a single request handler** in Workers.
- **This finding is version-specific.** Recheck if Drizzle's `neon-http` driver ever gains transaction support.
- **Revisit if:** a feature genuinely requires reading inside a transaction and deciding what to write next — at which point the driver, not the query, is what changes.

---

### [2026-08-21] Next.js reconsidered and rejected again — on corrected grounds

- **Decision:** The client stays a **Vite + React SPA with a Hono API**. Next.js is not adopted, in any configuration.
- **Why this entry exists:** the 2026-08-12 stack entry rejected Next.js partly on grounds that **have since been withdrawn as inaccurate**, and a decision resting on a bad argument is worth re-deciding even when the outcome is unchanged.
- **What was withdrawn:** that entry described the OpenNext adapter as "a translation layer … and a standing source of works-locally-breaks-deployed." **That is not supported by the current state.** Cloudflare publishes an official Next.js framework guide, and the support matrix is nearly complete — App Router, Pages Router, Route Handlers, React Server Components, SSR, SSG, ISR, Server Actions, response streaming and middleware are all supported; only Node.js middleware is not. Next.js 15 and 16 are supported. "It does not work well on Cloudflare" is no longer a valid objection.
- **A middle option was raised by the author and taken seriously: Hono mounted inside Next.js**, at a catch-all route handler. It is coherent, and it **removes the strongest objection** — the route registry and deny-by-default middleware survive intact, because they depend on Hono owning the API surface, not on Vite. It was briefly recommended.
- **Why it was rejected anyway, on the author's instinct that it "feels weird" — which was correct:** it means running a server-rendering framework whose entire value proposition is bypassed twice. The API is bypassed because Hono owns it; the UI is bypassed because every screen is client-side interactive behind authentication. The result carries Next.js, the OpenNext adapter, and a custom worker wrapper for the Workflow exports, in order to ship what is functionally a single-page application.
- **The fluency argument, weighed properly rather than assumed:** the flip to Next.js rested on "agents write Next.js better", the same argument that won for Tailwind. Measured, the delta here is **roughly twenty lines of routing setup instead of file-system conventions** — React components, the Hono router and the data layer are identical either way. That is not comparable to plain CSS versus Tailwind, where the gap was large *and* the tool actively enforced the design system. The precedent was over-applied.
- **Also corrected:** shadcn/ui is not a reason to choose Next.js. It is a code generator that works with Vite + React.
- **The governing principle, recorded because this question will recur:** *choose the smallest thing that spans the requirements.* Every gap between what a framework assumes and what is being built resurfaces later as configuration, and configuration is where "works locally, breaks deployed" lives. More importantly — the hard parts of this project are Japanese phrase-level diffing, quote-anchored extraction, 履歴書 fidelity and four-point confidentiality. **None of them is a frontend framework problem.** The stack should be boring so that attention goes to the parts that are not.
- **Revisit if:** the portfolio site (explicitly a separate product) is ever merged into this application, which would introduce a genuine public, SEO-sensitive surface.

---

### [2026-08-21] TanStack Router for client routing

- **Decision:** **TanStack Router** handles client-side routing.
- **Note on provenance:** this had **not** been decided before. `TanStack Query` (server state) was chosen on 2026-08-12 and is a different library; the two were briefly conflated. Recorded here so the log does not imply a decision that was never made.
- **Alternatives considered:** React Router v7 (equally fine; the choice is close to arbitrary at three screens); Next.js file-system routing (see the entry above).
- **Reason:** type-safe, Vite-native, and small. Three screens plus the M2 forms do not need more.
- **Revisit if:** never expected.

---

### [2026-08-21] The stack is frozen

- **Decision:** The stack below is **settled**. Changing any part of it now requires a decision-log entry naming a **triggering problem** — something that does not work, or a requirement that cannot be met — **not a preference, a comparison, or a newer alternative.**

  Cloudflare Workers (paid) · Cloudflare Workflows · Hono · React + Vite · TanStack Router · TanStack Query · Zustand · Tailwind v4 · shadcn/ui · Neon Postgres · Drizzle · Better Auth with Google OIDC · Anthropic `claude-opus-5` · BudouX · jsdiff · `docx` · `docxtemplater` · `fflate`

- **Alternatives surveyed and closed:** Next.js in three configurations (see above); Go and other compiled languages (2026-08-12); Python with Django or FastAPI — **rejected because it forfeits the entire infrastructure plan**: Python does not run on Cloudflare Workers with these libraries, so leaving Cloudflare means losing Workflows (which is why the import pipeline is nine steps rather than a job queue, a retry table and a dead-letter mechanism), losing $5/month flat with scale-to-zero, and reopening roughly twenty settled entries plus two verification rounds — in exchange for a better `.docx` library. Svelte, Vue, Nuxt and Astro — rejected as frontend-only changes that alter nothing about the API, data, pipelines or infrastructure; Astro is additionally built for content sites, while the two core screens are heavy stateful interaction. VoidZero — not a framework; it is the company behind Vite, Rolldown, Oxc and Vitest, all of which this stack already uses.
- **Reason:** `01-project-brief.md` names **perfectionism as the second-order risk most likely to kill this project** — "never actually used" as a realistic failure mode. Re-evaluating an already-verified stack is precisely what that failure looks like from the inside, and the cost of continuing to choose now exceeds the difference between the options. Two verification rounds, 53 prior decisions and two resolved spikes all rest on this stack; each re-litigation risks invalidating work that is finished.
- **This freeze is not permanent and not bureaucratic.** Its only function is to convert "I could use X" from an open question re-litigated late at night into a closed one that needs a reason to reopen.
- **Revisit if:** a triggering problem appears. The November 2026 checkpoint asks whether the project is still moving — **not** whether the stack is still optimal.

---

### [2026-08-29] The AWS alternative was surveyed and does not reopen the freeze

- **Decision:** A full AWS design — CloudFront + Lambda Function URL + Aurora Serverless v2 over the RDS Data API + Step Functions + S3 with versioning and Object Lock, and **no VPC anywhere** — was worked out in detail and is **closed**. The stack frozen on 2026-08-21 stands unchanged.
- **What motivated it:** immutable evidence storage (S3 Object Lock makes a source document physically incapable of being overwritten, and the S3 version ID becomes the anchor fact offsets reference), IAM-based credentials (no long-lived API key to leak from a public repo or rotate), and vendor API stability over a decade.
- **Why none of it clears the bar:** the freeze requires a **triggering problem** — something that does not work, or a requirement that cannot be met. Immutability is a *strengthening* of an invariant the code already holds (a source document version is never re-extracted in place), not a repair of a broken one. IAM is a better credential model, not a response to a leak. Stability is a comparison. All three are preferences, which is exactly what the freeze exists to exclude.
- **Cost was a tie, not a saving:** ~$6–26/month against the current $5 plus the same model tokens — bought at the price of roughly ten IaC components to maintain instead of one Worker, plus cold-start stacking (Lambda cold start on top of Aurora resume from zero) on a project whose named failure mode is *"never actually used."*
- **What to reach for instead, if immutability is the part worth having:** **Cloudflare R2 supports bucket locks** — retention policies preventing overwrite and deletion, for a period or indefinitely. Narrower than S3 (no governance/compliance split, no legal hold) but it covers the core requirement with no new vendor and no egress fees. That is the move, not a platform migration.
- **Two findings kept, independent of platform:** a monthly automated restore drill (see `12` §5) and splitting model calls by whether a human is waiting (see `03` §4). Both are recorded as separate decisions of the same date.
- **The exploration document** is archived outside this repository. It is not needed to act on this entry.
- **Revisit if:** the triggering-problem bar is met — not because the comparison is revisited.

---

### [2026-08-29] A monthly restore drill, because an untested export is not a backup

- **Decision:** A scheduled monthly job loads the most recent `GET /api/export` output into a scratch database and asserts per-table row counts and referential integrity across every foreign key. Failing loudly is the point. **Passing it once is an M1 exit criterion**, alongside the rollback rehearsal (`12` §4).
- **Reason:** the 2026-08-12 entry accepted Neon Free's **six-hour** restore window and promoted `GET /api/export` to M1 as the recovery path for anything older. That makes the export the *only* thing standing between a Wednesday discovery of a Monday corruption and total loss — and it had never been restored. The drill is what turns an accepted risk into a tested one.
- **Not decided:** automating the export itself nightly. The manual export plus a proven restore path is enough while the record is small; `12` §5 already names automation as the first thing to revisit if the record starts feeling irreplaceable.
- **Independent of platform.** This surfaced during the AWS survey (same date) and was kept when that was closed.

---

### [2026-08-29] The model seam distinguishes calls a human is waiting on from calls nobody is watching

- **Decision:** `ExtractionContext` carries that flag from the first commit, though M1 has only one setting for it. Interactive import **streams** so review cards appear incrementally (`09` Flow 2). Bulk work — the M2 bootstrap flow and post-parser-upgrade re-extraction — goes through **Message Batches at 50%**. **No batch path is built in M1.**
- **Reason:** the rule that a parser upgrade creates a new source document version rather than re-extracting in place makes full-corpus re-extraction a **recurring** cost, not a one-off, so Batch halves it permanently rather than once. Building it in M1 would be speculative — one document and one employer is not bulk — but a seam that cannot express "nobody is waiting" has to be reopened to add it later. The cost now is a parameter; the cost later is a signature change through every caller.
- **Independent of platform.** Surfaced during the AWS survey (same date) and kept when that was closed.

---

### [2026-08-30] Pure Next.js — Hono removed entirely — evaluated for the first time and rejected on a verified incompatibility

- **Decision:** The stack is unchanged: **Vite + React SPA with a Hono API**. The configuration examined here — **Next.js owning the API through Route Handlers, with Hono removed from the project entirely** — is closed.
- **Why this entry exists:** the 2026-08-12 and 2026-08-21 entries both compared Vite + Hono against *Hono mounted inside Next.js*. **Pure Next.js was never evaluated.** It is the strongest form of the Next.js case — one framework, one dev server, no second API layer, and none of the redundancy that correctly sank the hybrid — so citing the earlier rejections against it would have been answering a question that was not asked.
- **The finding that closes it: on Cloudflare, none of Better Auth's three middleware options satisfies deny-by-default.**
  - *`getSessionCookie()`* — an optimistic cookie check with no database call. Better Auth's own documentation annotates it `// THIS IS NOT SECURE!` and directs real checks to each page or route. That is **per-route opt-in**, which `07-api-design.md` §Authentication explicitly forbids.
  - *`auth.api.getSession()` inside middleware* — the correct check. It requires `runtime: "nodejs"` in the middleware config, and `@opennextjs/opennextjs-cloudflare` **fails the build** when it detects Node.js middleware — an explicit guard in `build.ts` that logs and calls `process.exit(1)`. Not a limitation to configure around.
  - *`betterFetch` to `/api/auth/get-session` from edge middleware* — supported, secure, and the remaining path. It is an HTTP round-trip from the Worker back to itself on **every protected request**, to validate a session the same isolate could have checked in process.
- **A second, quieter loss:** `11-testing-plan.md` §2.1 asserts deny-by-default by reading a **module-level route registry populated by a registration wrapper**. That works because Hono routes are *registered* — an interceptable function call. Next.js routes are *files*; there is nothing to intercept. The test degrades to walking the filesystem for `route.ts` and importing each to infer its methods — inference in place of registration, weakening the proof of an invariant `CLAUDE.md` lists as expensive to fix.
- **What pure Next.js does not remove:** Cloudflare Workflows still requires a custom Worker entry exporting the Workflow classes. The Worker does not go away; OpenNext is added above it.
- **How this rejection differs from the two before it:** those rested on redundancy and on the governing principle. This one does not. It is a **verified incompatibility** between the proposed configuration and an invariant already asserted by test — the triggering-problem bar the 2026-08-21 freeze asks for, met and pointing at staying.
- **Verification is version-specific.** Checked 2026-08-30 against Better Auth's Next.js integration documentation and the `opennextjs-cloudflare` build source.
- **Revisit if:** OpenNext Cloudflare gains Node.js middleware support. Pure Next.js would then be merely redundant rather than incompatible — at which point the 2026-08-21 reasoning governs again and the answer is still no, but for softer reasons.

---

### [2026-08-30] Import progress and chunk checkpoints are rows, not workflow-engine state

- **Decision:** `source_document_versions` gains `chunks_total`, `chunks_done`, `candidates_discarded` and `changed_region_share`; a new `import_chunks` table holds one row per chunk of changed text, carrying offsets into `extracted_text`, a status of `pending`/`done`/`failed`, and a reason on failure. `04-database-schema.md` §3.6 and §3.6b are updated to match.
- **Reason:** `07-api-design.md` §5 already specifies `GET /api/imports/:id` returning `chunksTotal`, `chunksDone`, `candidatesDiscarded` and `changedRegionShare`, and `11-testing-plan.md` §2.7 already requires that a failure on chunk 7 of 12 keeps chunks 1–6 and that retry resumes at chunk 7. Neither was expressible against the schema as written — the polling endpoint had nothing to read and the resume guarantee had nowhere to remember what had already succeeded. The columns are the contract catching up with the endpoints, not new scope.
- **Why rows rather than Workflow instance state:** the resume guarantee is then true of the *pipeline*, not of the engine running it, so it is asserted by the same over-HTTP tests as everything else rather than requiring a Workflow harness. It also holds when the Workflow binding is absent, which is the case in test and in local development.
- **The chunk body is not stored.** `import_chunks` carries offsets, so no step returns text and the 1 MiB step-result cap is structurally unreachable (`03` §5).
- **`candidates_discarded` is a count and stays one.** No column holds discarded candidate text, in the database or in a log line.

---

### [2026-08-30] The import pipeline is one function; the Workflow is an adapter over it

- **Decision:** The pipeline lives in `src/pipeline/import.ts` as `runImport(deps)`, taking a step-runner. `ImportWorkflow` (`src/pipeline/workflow.ts`) is the production adapter, wrapping each step in `step.do`. When the `IMPORT_WORKFLOW` binding is absent — tests, and local development without a Workflows-capable dev server — the same function runs inline behind `ctx.waitUntil`.
- **Reason:** every durability guarantee the pipeline makes is already a database row (see the entry above), so the step runner controls *retry and checkpoint granularity*, not correctness. Making it a parameter means the pipeline is exercised by ordinary API tests, and the Workflow adapter carries no logic that could drift from what is tested.
- **What is not claimed:** the adapter itself is not covered by an automated test. It is ten lines of `step.do` calls and is verified by the one end-to-end smoke path (`11` §2.9).
- **Revisit if:** a step ever needs to `sleep` or wait on an external event, which the inline runner cannot express.

---

### [2026-08-30] A render proposal row exists from the moment generation starts

- **Decision:** `render_proposals` gains `generation_status` (`generating` · `ready` · `failed`) and `generation_error`. The row is inserted when generation begins, with `content` as `{ "sections": [] }`, and `GET /api/proposals/:id` polls it. `04-database-schema.md` §3.10 is updated to match.
- **Reason:** `07-api-design.md` §7 already specifies `POST /api/renders/:kind/generate` returning `202` **with a `proposalId` to poll**, and `10-screen-specifications.md` already specifies a *Generating* state (proposed column skeletal, current column fully readable) and a *Generation failed* state that states a reason. Neither was expressible: the row did not exist until generation finished, so there was nothing to poll, and a failure had nowhere to record why.
- **`status` and `generation_status` are two different questions.** `status` is the author's decision — pending, accepted, dismissed. `generation_status` is whether the model has answered yet. Collapsing them would make "dismissed while still generating" unrepresentable and put a machine state into a column the author owns.
- **This is what keeps the failure rule true.** A failed generation writes `generation_status = 'failed'` and a reason on the proposal; it touches no `render_versions` row and does not move `renders.current_version_id`, so the stored version is byte-identical and readable afterwards (`11` §2.7).

---

### [2026-08-30] The arbitrary-value ban is a project-owned script, not `eslint-plugin-tailwindcss`

- **Decision:** `npm run lint` runs `scripts/check-design-tokens.mjs`. It fails the build on any arbitrary Tailwind value (`p-[13px]`, `text-[#fff]`) anywhere under `src/client`, and on any raw colour literal outside `theme.css`. Comments are excluded, so prose about the rules does not trip them.
- **Reason:** `05-design-system.md` §8b names `no-arbitrary-value` from `eslint-plugin-tailwindcss`, and that route does not open. The project is on **TypeScript 7**, and `typescript-eslint` declares a peer range of `>=4.8.4 <6.1.0` — installing it needs `--legacy-peer-deps`, which is a silent bet that a parser written for TypeScript 5 keeps handling TypeScript 7 syntax. Without that parser, ESLint cannot read a `.tsx` file at all, so there is no configuration in which the named rule runs. Separately, the plugin's Tailwind v4 support was not verified.
- **What is not lost:** the rule that matters is enforced, in CI, on every file — and it is enforced more strictly than the plugin would, because it also bans raw colour literals, which `--*: initial` cannot reach (an inline `style` attribute bypasses Tailwind entirely). The 2026-08-30 client work found exactly one legitimate exception, the 16px app mark's gradient, and it became an `@utility` rather than a suppression.
- **What is lost:** everything else ESLint would have caught. There is no linting of TypeScript itself in this repository; `tsc --noEmit` under `strict` plus `noUncheckedIndexedAccess`, `noUnusedLocals` and `noUnusedParameters` is what stands in its place.
- **Revisit when:** `typescript-eslint` supports TypeScript 7. At that point the script may stay — it costs nothing and covers the inline-style case — but the rest of ESLint becomes available.

---

### [2026-08-30] The M1 smoke test runs against the Hono app, not a browser — and the browser gap is named

- **Decision:** `tests/smoke.test.ts` walks the whole critical path — signed-out 401 → session → profile → employer → import → extract → promote → accept → generate → diff → accept → download `.docx` — through the real application, with only the session resolver and the model seam stubbed. **The Playwright test `11-testing-plan.md` §2.9 specifies is not built.**
- **Reason:** a browser-level test needs a signed-in session, and the only way to get one without a real Google round-trip is a test-only authentication path. In an application that is **publicly reachable**, holds the author's PII and NDA-bound client material, and whose entire access control is one allowlisted identity, a sign-in bypass that exists in shippable code is a worse risk than the wiring bug it would catch. It is precisely the shape of thing that survives into production because it is only used in CI.
- **What is covered anyway:** four of the six failures §2.9 names — a route not mounted, auth middleware misconfigured, the download endpoint returning the wrong content type, and the path breaking between stages — all fail this test.
- **What is not covered, stated plainly:** static assets not being served, and the SPA failing to mount. Both are single-request failures visible the instant the application is opened, and both are on the manual checklist (`11` §3) until the gap is closed.
- **How to close it:** run the OIDC provider as a fixture rather than bypassing authentication — a local issuer the deployed configuration points at only in a test environment, so the application's own sign-in path is exercised end to end and no bypass exists in the code. That is the shape to build; it was not built here.
- **Revisit before:** the first invited second user, at the latest. A wiring break that only the author would notice is tolerable while the author is the only user.

---

### [2026-08-30] An export restores the record, not the documents the record was read from

- **Decision:** `scripts/restore-drill.mjs` restores `source_document_versions` as **evidence stubs** — the row, its version number, its extractor version and its counts, with `import_status = 'failed'` and a stated reason where the text used to be. Facts keep `quote`, `quote_start`, `quote_end` and `line_number`. The drill reports how many stubs it made. `12-deployment-devops.md` §5 now says this in the document that promises the backup.
- **Reason:** two rules that were each obviously right pointed in opposite directions and had never been read together. PRD §6.1: *"An imported case study is never emitted, exported or included in any output."* PRD S15 and the 2026-08-12 promotion: the export *"is the project's actual disaster-recovery mechanism."* Building the drill is what forced the question — a `NOT NULL extracted_text` with nothing to put in it.
- **Which rule wins, and why:** §6.1. The corpus is not at risk in the way the record is. The case studies are the author's own files, written in the author's own repositories, and they can be re-imported; the record — the accepted facts, the promotions, the disclosures, the accepted render versions — exists nowhere else and is the thing six hours of Neon retention does not cover. Putting NDA-bound client prose into a JSON file the author saves to a laptop, to protect something that is not lost, would be a poor trade.
- **What this costs:** after a restore from export alone, a fact's quote cannot be re-verified against its source until the original file is re-imported. The offsets are preserved and index into the version they were derived from, so a re-import of the *same* file under the *same* extractor version re-establishes the evidence exactly.
- **Revisit if:** the corpus ever stops being reproducible from the author's own machines — for example if a case study is written only inside this application. That would make the source document a primary artefact rather than an input, and the trade above would change.

---

### [2026-09-01] The first real browser run found six bugs a green suite could not

- **Decision:** The M1 vertical tracer is only complete when a **browser** has walked it. `tests/smoke.test.ts` passing is necessary and not sufficient, and issue #1 stays open until a `.docx` has been downloaded from a signed-in session.
- **What happened:** the suite reported 80/80 green while the application could not be signed into at all, and while the render path had never once produced a document. Six defects were found in the first browser walk, every one of them invisible to the suite:
  1. The Vite proxy key `"/api"` matched as a prefix and swallowed `/api.ts`, the client's own API module, so the SPA never mounted. Fixed by anchoring on `"^/api/"`.
  2. The sign-in button submitted a GET form to `/api/auth/sign-in/google`, which Better Auth does not expose; social sign-in is `POST /sign-in/social`.
  3. The `accounts` table had no `issuer` column. Better Auth 1.7.1 looks an account up by `(issuer, accountId)`, and the Drizzle adapter mapped the unknown field to nothing, emitting `where ( = $1 …)` — a SQL syntax error surfaced as a generic 500 on the OAuth callback (migration `0003`).
  4. A `disabled` control without a `disabledReason` threw the `docs/05` §6 invariant during sign-in.
  5. `useProfile` modelled the first-run 404 as an error. React Query resets a query holding no data to `pending` on every refetch, so `isLoading` went true again, the gate unmounted the form, the form remounted and refetched — an unbreakable loop. A missing profile is now `null`, which is data.
  6. `generateRender` called `client.messages.create` with `max_tokens: 32000`. The SDK refuses a non-streaming request that could exceed ten minutes, so **every** generation failed before reaching the API — and `asModelError` reported it as "The model service could not be reached", which pointed at the network. Extraction had always streamed with the identical `max_tokens`.
- **Why the suite could not see any of them:** three are browser-only by nature (bundler config, module graph, React render loop). The other three sit behind seams the suite deliberately stubs — the session resolver and the model seam — which is exactly the gap the 2026-08-30 entry above named and accepted. That entry called the risk "a wiring break that only the author would notice"; the actual cost was that **no** stage of the product had been exercised by a real request.
- **What this changes:** nothing in the stubbing decision, which remains correct for the reasons given. What changes is the acceptance bar. A milestone that claims a path works is not closed on a green suite; it is closed on a walk. The manual checklist in `11` §3 is the mechanism and it was not run before #1 was first considered done.
- **Second-order finding:** error mapping that collapses distinct failures into one reassuring sentence cost roughly an hour. `asModelError`'s fallback branch reported an SDK-side refusal — a bug in our own call — as an unreachable service. A mapper that cannot distinguish "they are down" from "we called it wrong" sends every future debugger to the wrong place.
- **Revisit when:** the OIDC-provider-as-fixture work in the 2026-08-30 entry is built. That closes items 2–4 and 6 to automation; items 1 and 5 need a browser regardless.

---

### [2026-09-02] Development and the test suite get separate databases, and two guards keep them apart

- **Decision:** the docker-compose Postgres holds `track_record_dev` and `track_record_test`. `.dev.vars.example` points `DATABASE_URL` at the former; `TEST_DATABASE_URL` defaults to the latter. `npm run db:up` runs `scripts/ensure-databases.mjs`, which creates whichever is missing. `tests/global-setup.ts` refuses to run if `TEST_DATABASE_URL` and the `DATABASE_URL` in `.dev.vars` name the same database on the same server, and — once connected — if `current_database()` is not the database it aimed at.
- **Reason:** the suite drops and rebuilds `public` on every run (`11` §1), and it was pointed at the database the dev worker used. Running the suite therefore destroyed the signed-in session, the profile, the imported documents, the accepted facts and every accepted render version. This happened three times during the 2026-09-01 walk (issue #4). The drop is right; sharing one database was not.
- **What made it expensive beyond the lost rows:** it made "run the suite before committing" cost a Google sign-in and a re-entered profile, which is exactly the habit that has to be cheap. A guard that is annoying to satisfy is a guard that stops being run.
- **Why two guards and not one.** The first compares configuration and needs no connection, so it fires before anything can be dropped. It cannot see past the URL. The Neon HTTP proxy sits between the URL and the database, so the second asks the connection what it actually reached. Both failures are silent and total; both checks are one comparison and one round trip.
- **The proxy's `PG_CONNECTION_STRING` is an auth backend, not a query target.** The image creates `neon_control_plane.endpoints` in the database it names and looks roles up there; the database each query runs against comes from the connection string the *client* sends, so one proxy serves both. It now points at the `postgres` maintenance database: the proxy's own bookkeeping does not belong in an application database, and naming either of ours would mean the proxy could not start until the databases existed.
- **What this exposed:** the dev database had been getting its schema as a side effect of the suite running against it. Separating them removed that, so `npm run db:migrate:local` applies the committed migrations to `track_record_dev` over psql. `npm run db:migrate` (drizzle-kit) cannot: it drives the `@neondatabase/serverless` driver, which reaches a local Postgres only through the proxy's WebSocket port, and that port is not published.
- **Revisit if:** CI ever runs the suite somewhere a `.dev.vars` exists, which would make the first guard load-bearing rather than a local convenience. It is written to pass when the file is absent.
- **The guards fail closed, after review.** The first pass returned early on any input it could not parse — an unreadable `TEST_DATABASE_URL`, a `DATABASE_URL` set to a placeholder — and fell through to the drop. That is the failure mode the guard exists to prevent, reintroduced inside the guard. Unreadable input now refuses; only a genuinely absent dev URL is silent, which is CI. The suite also refuses to aim at `track_record_dev` by name, so an exported `TEST_DATABASE_URL` cannot walk past a missing `.dev.vars`.

---

### [2026-09-02] The OIDC provider runs as a test fixture, so the sign-in path is tested without a bypass

- **Decision:** `tests/helpers/oidc.ts` is a local OpenID Connect issuer — RSA keypair generated per run, JWKS, a discovery document, single-use authorization codes, PKCE `S256` verification and client authentication — that claims Google's endpoint origins inside the test isolate. `tests/smoke.test.ts` **no longer stubs the session resolver**: it walks `POST /api/auth/sign-in/social` → the issuer → `GET /api/auth/callback/google` → the session cookie, and every later request in the walk carries that cookie. `tests/allowlist.test.ts` runs the same path twice more, for an invited identity and for one off the list. `src/server` gained nothing; the switch is `vitest.config.ts`.
- **Why the origins are claimed rather than configured.** Issue #3 asked for "a local OIDC issuer the test configuration points at … the switch is configuration: issuer URL and client credentials". Better Auth 1.7.1's Google provider has no such switch: `google.mjs` hardcodes both the token endpoint (`https://oauth2.googleapis.com/token`) and the JWKS endpoint (`https://www.googleapis.com/oauth2/v3/certs`), and only the *authorization* endpoint is overridable through `ProviderOptions`. That left two options — a second, test-only provider registered through `genericOAuth`, which is exactly the bypass-in-shippable-code the 2026-08-30 entry refused, or claiming the origins inside the test process. The fixture claims the origins, and everything it does not own falls through to the real `fetch`, which is how the suite still reaches the Neon proxy.
- **The deployed configuration cannot reach it, by construction.** There is no URL, no port and no binding: the issuer is an object created in one test file and installed by a test-side call. A deployed Worker reaches Google, because Google is what the provider names. What *is* configuration is the client credentials and `BETTER_AUTH_URL` — which now names the origin the harness makes requests to, because Better Auth builds `redirect_uri` from it and the walk has to come back to the same application.
- **What this closes, precisely.** Of the six defects from the 2026-09-01 walk it closes **one** to automation: the missing `accounts.issuer` column (item 3), now asserted directly — after a sign-in, the account row must carry `https://accounts.google.com`. Around that it puts the whole Better Auth surface under test for the first time: the signed state cookie, the PKCE exchange, the callback, the session cookie, and `validateUserInfo` refusing an uninvited identity with **no `users` row left behind**.
- **What it does not close, contrary to the issue.** Items 2 and 4 — the sign-in form submitting a GET, and a `disabled` control with no `disabledReason` — are in `src/client` and need a browser. Item 6, `generateRender` refused by the SDK for being non-streaming, sits behind the model seam, which `11` §1 forbids any test from unstubbing. The issue expected four; one is what a server-side fixture can honestly reach. Naming it so the next reader does not assume coverage that is not there.
- **The three-scope rule now has a test.** The issuer records the `scope` parameter as the provider actually sent it, and the smoke test asserts the set is exactly `openid email profile`. That rule is a release blocker in `src/server/auth.ts` (`08` §1) and the authorization request is the only place it is observable.
- **Revisit if:** Better Auth gains a per-provider issuer URL. The fixture would then be pointed at by configuration, and the `fetch` claim could go.

---

### [2026-09-02] Checklist items 5–7 ran for the first time and found eight defects; item 8 and a green suite had said the path worked

- **Decision:** the M1 acceptance bar gains a second half. A green suite plus `11` §3 item 8 establishes that the path **runs**; items 5–7 establish that the screens can be **used**, and they are not optional. Issue #1 stays open until they pass. Five of the eight defects are fixed here (#5, #9, #10, #11, #12); #6, #7 and #8 are held because each needs a decision, not a patch.
- **What happened.** The 2026-09-01 entry closed on a walk that reached a downloaded `.docx`. That walk ran item 8 — the bundle serves, the SPA mounts, the button reaches Google — and item 8 passed. Items 5, 6 and 7 had still never been run. Running them on 2026-09-02, against the same session, produced eight issues (#5–#12), every one invisible to the 103-test suite:
  1. **#5 — `mark-base` never set a `color`.** Chrome's UA rule is `mark { background-color: Mark; color: MarkText }`, and `MarkText` computes to **black** even with `color-scheme: dark` on the root. Three of six mark variants set only a background, so every unselected evidence passage rendered at **1.05:1**. On diff review that meant 9 of 10 proposed résumé lines could not be read — on the screen whose only purpose is reading every change before accepting it.
  2. **#9 — the provenance label column was 60px** and `Generated` needs 67.33px, so two of three labels broke mid-word. `Attested` fits at exactly 60px, which is why the defect read as arbitrary rather than as a wrong width.
  3. **#10 — all three sidebar rows were `to: "/"`,** so two lied about where they went and the active test `path === to` marked **all three active at once**.
  4. **#11 — fact review requested `/api/source-documents//versions/1/text`** on every load, before the import status resolved. Four 404s per load in the console and the worker log, in the one place a real 404 would need to be noticed.
  5. **#12 — first generation promised a download that did not exist.** "Your current version is untouched and still downloadable" is true on a regeneration and false on the first one, which is the moment the author knows least about what the application is doing.
  6. **#6 — scroll sync is wrong in one direction and absent in the other.** `mark.offsetTop` is measured from `<body>`, since no ancestor of the pane is positioned, so every selection lands `pane.offsetTop` = 80px too high — 24% instead of the specified 34%. And clicking a passage never scrolls its card into view: the rail is 622px over 3410px of content, so the selected card is usually off-screen with nothing to say where.
  7. **#7 — the generated `.docx` carries the subject's name nowhere.** It opens, it is structurally sound, and the body has no contact block while `docProps/core.xml` reads `Un-named`. The router gates the entire application on collecting a name *because* "every render needs a name to put on it"; the name reaches the prompt and nothing else.
  8. **#8 — fact review is not keyboard-operable.** 0 of 11 marks and 0 of 11 cards are focusable, so the selection that drives the whole screen has no keyboard path. The `radiogroup`s have no roving tabindex and no `onKeyDown`, giving **104 tab stops** on one screen.
- **Why a green suite and a passing item 8 still left the review screens unusable.** They answer a different question. Item 8 and §2.9 ask whether the path *runs* — does the bundle serve, does the SPA mount, does a request reach the next stage. Every check in §2 asks whether the data is *correct* — is the quote verbatim, is the Private fact absent, is the 履歴書 field there. **Nothing in either asks whether the rendered result can be read, reached or operated**, and that is the entire content of items 5–7. #5 is the cleanest case: the pipeline extracted the right passages, stored the right offsets, and painted them in a colour no one could see. Every assertion in §2 was true of that screen.
- **Why no test could have caught these, specifically.** `11` §4 rules out screenshot diffing, so rendered colour has no automated home in this project at all. Contrast ratio, scroll offset as a fraction of a viewport, tab-stop count, and copy that contradicts the state it is shown in are all properties of the *rendered output*, and the suite stops at the DOM the components would produce. This is not the seam gap the 2026-08-30 entry named and accepted — unstubbing the session and the model resolver would have changed none of these eight.
- **The defect class, which is the transferable finding.** Three of the five fixed were an **omission**, not a wrong value: an absent `color`, an absent `enabled`, an absent second `to`. `scripts/check-design-tokens.mjs` was built on 2026-08-30 to ban values that are *written and wrong* — arbitrary utilities, raw colour literals — and a checker that matches on what is present is structurally blind to what is missing. `npm run lint` reported `design tokens: clean` against a screen rendering black on black. The script gains `mark-needs-color`, its **first rule asserting that a declaration exists**: `@utility mark-base` must declare a `color`. The rule is deliberately narrow — every `<mark>` in the client carries `mark-base`, so one declaration there puts the UA default out of reach whatever a variant forgets. The broader "every mark-targeting utility declares a colour" is the wrong shape twice: it would demand a colour from variants that correctly inherit one, and still miss the plain `bg-add-idle` the diff pane puts on a `<mark>`.
- **The fix for #5 is `color: inherit`, not a token.** A mark is a highlight, not a recolouring; it should take the colour of the prose around it unless a variant states otherwise, and the three variants that carry a colour of their own still win. `docs/05` §1 specifies a text colour for exactly those three, which is the same statement read the other way. Measured after: 1.05:1 → **8.75:1**.
- **#9 needed a new width, so it went into `docs/05` first.** `--spacing-label: 80px`, composed from the scale as 40 + 40, added to §3 with the measurement that forced it. The alternative — letting the column size to its content — loses the alignment the fixed width exists to create.
- **#10 is fixed by making `to` the thing that decides.** A row is navigable if and only if it has a route; the rows M1 has not built are disabled `<span>`s stating why (`docs/05` §6). The bug was two separate lies sharing one cause, and a row that cannot have a `to` cannot be marked active by a test on `to`.
- **What is held, and why it is not laziness.** #6 needs a decision about what the rail does when selection moves and whether the pane becomes its own offset parent; #7 needs a decision about *where the name lives* — fixed scaffolding the renderer writes, which `EMIT_RENDER_TOOL`'s `factIds: []` escape hatch already anticipates, or a prompt instruction the model may drop; #8 needs a decision about what the focusable unit on fact review is. Each is a design question with a wrong answer that would be expensive to unpick, and #7 in particular is the product's actual output being wrong.
- **Verification.** Every fix was confirmed in the browser against `track_record_dev`, not by reading the diff — computed colour and contrast, label box heights and note alignment, the rendered `href`/`aria-disabled` of each nav row, the network log showing one request per load instead of five, and both branches of the generating copy. That is what the 2026-09-01 entry asked for and it is the only reason these were found at all.

---

### [2026-09-03] The three held defects were decisions, and all three come down to who owns a thing

- **Decision:** #6, #7 and #8 are answered as follows. **#7 — the identity block is fixed scaffolding the renderer writes, assembled at download and never stored.** **#6 — scroll geometry stops depending on the offset-parent chain rather than being made to depend on it correctly, and a selection carries the half it came from; the originating half holds still.** **#8 — the card is the focusable unit and the rail is the keyboard surface; the document follows.** Each is recorded below with what was rejected. #5, #9, #10, #11 and #12 are closed on GitHub against 6d6b974.

#### #7 — where the name lives

- **The alternative was a prompt instruction**, and `EMIT_RENDER_TOOL`'s `factIds: []` escape hatch does anticipate a block written from no fact. It is rejected on two grounds. The weaker one is reliability: the identity gate in `router.tsx` promises that every render carries a name, and a promise a model may drop, translate or misspell is not a guarantee.
- **The stronger ground is the PII rule, and it is what settles it.** `docs/04` §3.2 makes `date_of_birth`, `phone`, `postal_code`, `address`, `contact_*` and `photo` readable only by the 履歴書 spec. For a model to *write* a contact block it must be *sent* the profile — so a prompt-written header means the four non-履歴書 renders receive PII they may never use, and the rule becomes something the model is asked to respect rather than something the code enforces. Composing the header in `src/render/identity.ts` means those columns never enter a generation request at all. That is the same discipline as enforcement point 2 for Private facts (`docs/03` §7): filtered before the request is built, not out of the response afterwards.
- **Read the other way, the same rule is why the English résumé carries an email and not a phone number.** `name_latin`, the kanji name and `email` are not on the restricted list; `phone` is. `HEADER_FIELDS` in `identity.ts` is that list expressed as code, and `renderIdentity` in `routes/renders.ts` selects exactly three columns, so a restricted column cannot reach a render even by a later mistake.
- **The header is assembled on download, not stored in `RenderContent`.** A version stores what was generated *from the record*, and a phone number or a corrected surname is not a claim about a career. Storing it would make every accepted version stale the moment the profile is edited, and the remedy would be a regeneration with nothing to review. Downloads are already built fresh on every request and never stored (`docs/03` §6); the header belongs on that side of the line. `toMarkdown` and `toDocx` take the same `RenderIdentity`, so the two formats of one version cannot disagree about whose document it is.
- **`docProps/core.xml` was the other half of the defect** and is fixed at the same seam: `new Document` now receives `title`, `creator` and `lastModifiedBy`. It read `Un-named` — the library's placeholder — on a file whose properties therefore disowned its author.
- **This one gets a test, and the other two cannot have one.** A missing name in an assembled document is a property of bytes, not of rendered pixels, so it has an automated home where contrast ratio and tab-stop count do not. `tests/renders.test.ts` gains two: the download carries the name and the email, and the résumé carries none of `phone`, `address`, `postal_code` or `date_of_birth` — which is the second half of `docs/11` §2.3, previously specified and never asserted.
- **What is deliberately not done.** 履歴書 takes the full conventional identity block — 氏名・ふりがな・生年月日・現住所・連絡先 — and it is `buildable: false`. It gets the name alone for now, and `identity.ts` says so rather than modelling a partial version of a block whose incompleteness is the whole defect it would introduce.

#### #6 — scroll sync in both directions

- **The pane does not become its own offset parent.** `position: relative` on the pane would fix the arithmetic today and would leave a scroll calculation silently depending on a declaration in a file that never mentions scrolling — and it would break again the moment any intermediate wrapper gained `position: relative`, because that wrapper would become the offset parent instead. `src/client/scroll.ts` measures with `getBoundingClientRect`, which is relative to the viewport and depends on no ancestor at all. Measured after: the specified **34.0%**, against 24% before; the old `offsetTop` formula wanted scroll 285 where 205 is correct.
- **What the rail does is: follow the other half, and only when it has to.** `revealInBand` leaves a card that is already fully visible exactly where it is and brings one that is not to the same 34% band the document uses. A reader scrolling the rail is therefore never overruled for a card they can already see, and there is one band rule on the screen rather than two.
- **The larger half of this decision is that a selection carries its origin.** `docs/10` already specified it and the implementation ignored it: "clicking a mark selects its card and scrolls the rail to it. Selecting a card scrolls the document." Each half follows the *other*. Scrolling the half that was just clicked in yanks the passage — or the Accept button — out from under the pointer that chose it, so `selectionOrigin` is now part of the selection in the store, and the originating half holds still. `null` means neither half asked, and both follow.
- **What this fixed that was not arithmetic.** The document → rail direction did not exist at all. On the 2026-09-02 data the rail shows 622px of 2663: clicking a passage left its card 898px below the fold with nothing to say where it had gone.

#### #8 — the focusable unit on fact review

- **The card, not the mark.** Choosing which passage to look at is a traversal of the fact list, and the fact list is the rail; the document is the evidence view and follows. Making all 11 marks focusable would have doubled the cost of reaching the same 11 facts and given the keyboard two routes to one selection. The marks stay a pointer shortcut and add no tab stops.
- **One roving tab stop for the rail, arrows to move between facts, and selection follows focus.** `onFocusCapture` rather than `onFocus`, so focus landing on any control *inside* a card selects it too — which is separately what the issue observed: tabbing to a card's Accept button never moved the source pane. Arrow keys move card to card only when the card itself holds focus; inside the claim editor they move the caret and inside a segmented control they belong to the radio group.
- **`SegmentedControl` becomes an actual radio group** — roving tabindex, Arrow/Home/End, selection following focus as the pattern specifies. It was `role="radiogroup"` with `role="radio"` children and neither behaviour, which is worse than no ARIA: it told a screen reader to expect arrow keys that did nothing.
- **Result: 103 tab stops to 60**, of which 44 came from the radio groups alone and the rest from collapsing the rail to one. The remainder is structural — eleven cards with a claim editor, two groups and two buttons each — and the fix for that is not more keyboard plumbing.
- **Resolved cards are now selectable too.** They had no `onClick` at all, so on the 2026-09-02 record — where all 11 facts are accepted — *no* card on the screen could select anything, by mouse or otherwise. The two card states now share one focus handle.

#### Also fixed here

- **#13, filed while closing #12.** `diff-review.tsx`'s `Failed` state carried the identical defect and was outside #12's scope: on a first generation it said "your current version is unchanged and still readable" and offered a **Download the current version** button, both false. It branches on the same `basedOnVersionNo === null`, and the download link is removed rather than relabelled — there is nothing to download.

#### Verification, and one honest gap

- **Every decision above was checked in the browser against `track_record_dev`**, per the 2026-09-01 entry: the intercepted scroll target and the resulting band as a percentage of the pane, the rail's scroll call and the selected card's rectangle inside it, `aria-checked`/`tabIndex` across a segmented control before and after a key, the assembled `.docx` unzipped in the page to read `docProps/core.xml` and the body runs, and both branches of the `Failed` copy.
- **The gap: this Browser pane does not deliver keystrokes to the page.** No `keydown` reaches the document from the pane's key action, fronted or hidden, so the key handlers were exercised with dispatched `KeyboardEvent`s — which genuinely run them and everything downstream — and the tab-stop count is computed from `tabIndex` and contenteditable rather than walked with 60 presses of Tab. Smooth scrolling is also unreliable there, so scroll targets were read from the intercepted `scrollTo` call and applied. **`docs/11` §3 item 7 is not signed off by this session**; what is established is that the handlers do what they are written to do.
- **Two hand edits to `track_record_dev`, both restored, both stated because the walk's data is the fixture.** All 11 facts were set to `candidate` to reproduce the open-card screen the tab-stop count was measured on, and restored from a `pg_dump` snapshot afterwards — provenance and disclosure included, since arrowing a radio group writes to the database. `render_proposals.generation_status` and `based_on_version_id` were flipped to reach the `Failed` state's two branches, and set back. This is the same technique #12 was verified with on 2026-09-03.
- **`docs/11` §3 items 5 and 6 now pass; item 7 does not, for the reason above. Issue #1 stays open.**

---

### [2026-09-03] `11` §3 items 1 and 7 ran on surfaces that could actually run them; issue #1 is reopened and the bar it now waits on is not a checklist item

- **Decision:** issue #1 is **reopened**, not superseded. `docs/11` §3 items **1 and 7 now pass**, so the checklist half of the M1 bar is met in full; **items 2, 3 and 4 are not part of the M1 bar at all** and this entry says why. What #1 now waits on is its own Further Notes — the generated English résumé beside the hand-produced one — which is a judgement the author makes and no agent can make for them.

#### The log and GitHub had been disagreeing for two days

- **#1 was closed 2026-09-01T12:47** — the day *before* the walk that found #5–#12 — and both entries since state plainly that it stays open. Neither noticed it was already closed. The disagreement was real and it was invisible from either side alone.
- **Reopening was the cheaper resolution, and it is not a stretch of the issue's terms.** The close rested on a green suite plus item 8, which is exactly the evidence the 2026-09-02 entry concluded does not establish what it was taken to establish; the close is a casualty of its own finding rather than a policy that later changed. Moving the bar to a second issue instead would have relitigated a decision taken twice in 48 hours on grounds of tidiness, and left two artifacts explaining each other. #1's Further Notes already set a bar no test can reach — "finished when a generated English résumé can be put beside the hand-produced one and judged" — so it was never a pure build ticket.

#### Items 2, 3 and 4 are not runnable at M1, and that is a property of the milestone

- 履歴書 (item 2), 職務経歴書 (item 3) and both career stories (item 4) are `buildable: false` in `src/render/spec.ts`, and the overview renders them as **Never generated** with Generate disabled. Those three items have nothing to open, print or read. They are not outstanding work against M1; they arrive with the renders. `docs/11` §3 gains a line saying so, because "never been run" and "cannot be run yet" are different states and the table did not distinguish them.

#### Item 7 — the keyboard pass, walked rather than computed

- **The 2026-09-03 gap is confirmed, not assumed.** A capture-phase `keydown` listener in the Claude Code Browser pane recorded `[]` for a Tab press and `document.activeElement` never left `BODY`. That pane also renders the app's minimum-width gate, so fact review is not even on screen there. It cannot run this item, and the reason is now measured rather than reported.
- **The surface that works is Chrome driven over CDP, with one precondition: a real click first.** Before any click, Tab produced nothing there either; after one click into the page, every key arrived with `isTrusted: true`. That precondition is the whole difference between this session and the last one.
- **All six checks pass.** Tab from the last filter pill lands on card 0's article and exactly one card is tabbable. Arrow moves card to card and the document follows to the specified band — **34.0%** measured at cards 0, 1, 4 and 5; card 2 lands at 47.2% because the pane is already at `scrollTop` 412 of a maximum 412 and the document is too short to place it lower, which is the clamp working rather than the band failing. Each of a card's five controls holds `aria-current` on its own card. Tab out of the Worth group lands on the Who group's checked radio, skipping the two unchecked siblings. Arrow inside a group moved Attested → Generated, carried `aria-checked` and the roving `tabIndex` with it, and **persisted to the database** — the write path is real, not just the ARIA.
- **60 tab stops, walked with 65 real presses.** The count matches the 2026-09-03 figure; the *composition* does not, and the difference is worth having. That entry accounted for the rail's one roving stop. In a continuous forward walk that stop never materialises — selection follows focus, so the tabbable card is always the one just passed — and the sixtieth stop is instead the **source pane's scroll container**, which Chrome makes focusable because it holds no focusable children. That stop is not a defect: it is the keyboard's only way to scroll the source document. The article stop is real on fresh entry into the rail, which is where it was observed. Same total, different sixty.
- **A first count of 62 was wrong and the error is instructive.** Three consecutive stops on one card's claim editor turned out to be `focusin` refiring at a tool-call boundary. Re-walking in a single uninterrupted run gave 60 with zero refocus events. A tab-stop count taken across batch boundaries is not a tab-stop count.

#### The standing constraint this session found, which will outlive it

- **A hidden tab does not animate smooth scrolling, and the app scrolls smoothly.** With `document.visibilityState === "hidden"`, `pane.scrollTo({behavior: "smooth"})` is a silent no-op: instrumenting the call showed the app asking for `top: 0` and `top: 762.27` — both arithmetically correct against the pane geometry — while `scrollTop` stayed at 169. Direct assignment and `behavior: "auto"` both worked on the same element in the same moment, which is what isolates it. **Any future check of scroll behaviour needs the window genuinely in front**, and a scroll that appears not to happen in a background window is evidence of nothing. This is the same root cause as React Query pausing its polling while the pane is hidden.

#### Item 1 — the release blocker, in real Microsoft Word

- **It opens clean.** A freshly downloaded `resume-2026-09-02.docx` (9,424 bytes) opened in Microsoft Word for Mac with **no repair prompt and no unreadable-content warning** — one page, 189 words, `Accessibility: Good to go`.
- **The identity block renders as specified**: a centred title, then the name centred and bold, then the email centred beneath it. `Résumé` renders with its accents intact.
- **Word's own Properties dialog reads `Title: Résumé (English)` and `Author: Taro Yamada`.** That is the half of #7 that mattered most and the only place it could be confirmed — the defect was that Word showed the `docx` library's `Un-named` placeholder, and a reader of `docProps/core.xml` would have believed the fix either way.
- **The PII rule holds in the artifact, not just in the type.** A scan of every `<w:t>` run in the body found no phone number, no `〒`, and no date of birth. `HEADER_FIELDS` is doing what `identity.ts` says it does.

#### What #1 still waits on, and why this session could not do it

- Every applicable checklist item now passes: **1, 5, 6, 7 and 8**. What remains is the comparison #1 calls its deliverable, and it is **not reachable from this data**. `track_record_dev` holds an invented fixture — an invented person at an invented employer — so the generated résumé has no hand-produced counterpart to sit beside. Reaching that comparison means importing the author's real case studies, which is an act with its own consequences and is the author's to start. The bar is no longer "can the screens be used"; it is the question the project was built to answer.

#### The dev database was changed and restored, and one column deliberately was not

- All 11 facts were set to `candidate` to reach the open-card screen the tab-stop count needs, and restored from a `pg_dump` snapshot taken first. A `pg_dump` diff afterwards is byte-identical across every business column — provenance, disclosure, status, `resolved_at`, claim, quote and offsets.
- **`facts.updated_at` on `fct_97DyfaC5mBYOOIoE` was left at its new value.** That row genuinely was written when its Worth control was arrowed from Attested to Generated and back. Resetting an audit column to hide a write that happened would put a false statement in the database to make a diff look tidy, which is the wrong trade.

---

### [2026-09-04] The comparison #1 was built to reach was run against real career material; the fact layer held the nuance and lost the shape

- **Decision:** issue #1 is **closed**. Its Further Notes set the bar — "finished when a generated English résumé can be put beside the hand-produced one and judged" — and that judgement has now been made against the author's real material rather than an invented fixture. The riskiest assumption in `docs/01` is **answered in the affirmative**, with one structural qualification recorded below that is M2 work already scoped, not a reopening.

#### What was run, and what the numbers were

- One real source document was imported through the real route, the real chunker, the real model seam and real `claude-opus-5` calls: **9 chunks, 112 candidates, 0 discarded**. The chunk count matched what `TARGET_CHUNK_CHARS` predicts for the file, so the planner has now been confirmed against a document nobody wrote for it.
- **Zero discards across 112 candidates is the result worth keeping.** Quote anchoring is the guard that stands between a model-invented claim and the record, and on real prose it never fired. The `docs/11` §2.2 cases are all still worth having — they are the adversarial half — but the base rate on genuine input is now measured rather than assumed.
- The ingestion scrub classified **112 `restricted`, 0 `private`, 0 client-identifying**. That is the correct answer for a first-person career narrative, and it is *not* evidence that the shape-based scrub works on the per-employer portfolios, which carry the embedded network and configuration material the `SHAPES` list exists for. That case is untested.
- The generated `.docx` is 13,574 bytes, passes a zip integrity check, and carries its title and author in `docProps/core.xml`. **A scan of every body run found the name and the email present and phone, postal code, date of birth and address absent** — so the `HEADER_FIELDS` rule from the 2026-09-03 entry now holds against a profile with real values in the restricted columns, not only against a fixture.

#### The judgement: nuance held, shape did not, and they fail in different places

- **The failure condition `docs/01` names did not occur.** The worry was that the record would keep a flattened outcome and lose "the reasoning, the false starts and the judgment". The generated résumé carries a multi-bullet account of a misattributed failure, its detection gap, the author catching it themselves, publishing the postmortem, and installing a structural check — an episode of professional judgement that the **hand-produced résumé does not contain at all**. On the one question the project exists to answer, the structured record outperformed the loop it replaces.
- **What degraded is editorial compression, and it is measurable.** Against the hand-produced document: **58 experience bullets versus 30, averaging 126 characters versus 192, with 33% carrying a number versus 57%.** Nearly twice the bullets at two-thirds the length and half the quantification rate.
- **The cause is a pair of rules pulling the same direction and nothing pulling back.** `EXTRACTION_SYSTEM_PROMPT` says "One claim per call. A sentence carrying two distinct outcomes is two calls." `RESUME_REGISTER` says "Keep each bullet to one sentence." So material is atomised on the way in and never re-fused on the way out; a hand-written bullet welding a diagnosis to its measurement to its consequence arrives as three thin ones. **The information survived. The welding did not.**
- **This matters because it aims the contingency plan at the wrong target.** #1 says "If the generated version is worse, the response is a richer fact model — not more renders, and not a better prompt." That prescription does not fit what was found: the facts are not impoverished, the composition is. A richer fact model would not close this gap.

#### The finding to act on first: the employer structure is inference, not architecture

- The generated résumé has correctly ordered, correctly titled, dated employer sections. **`employers`, `projects`, `roles`, `certifications` and `educations` are all empty, and no fact carries an `employer_id` or a `project_id`.** The grouping was reconstructed by the model from the claim prose, because this particular source happens to name its employers inside the sentences that became claims.
- **That is luck, and it is load-bearing.** `RESUME_REGISTER` asks for "one section per employer, most recent first"; `collectRenderInputs` supplies `spec.employers` as an empty array and every `RenderFact` without an `employer` key. A source that discusses one employer without renaming it in every claim gives that instruction nothing to stand on.
- **It is already cracking where the inference runs out.** The generated employment dates are less precise than the hand-produced ones at exactly the employer whose end date no row carries. Dates are a property of an employer entity; the model can only infer them from prose that mentions them.
- **The fix is entity extraction and the bootstrap flow**, both already out of scope for M1 by #1's own Out of Scope list. This entry does not move them; it records that the M1 output *looks* like it has employer structure and does not, so that a later reader does not mistake a working résumé for a working data model.
- The same root cause explains the two smaller gaps: certifications appear as a count rather than a list, and there is no education section. Those are unpopulated entity tables, not lost facts.

#### Two findings outside the comparison

- **The provider passes no `thinking` parameter, and on `claude-opus-5` that no longer means what it meant.** Omitting it on Opus 4.8 ran without thinking; on Opus 5 it runs **adaptive thinking at effort `high`**, which is the dominant cost term in every import. Nobody chose this — it changed under the code when `ANTHROPIC_MODEL` became `claude-opus-5`. It is left on deliberately for now, because lowering it to save money would degrade extraction quality and confound the very measurement this entry reports. **It wants an explicit decision before the first bulk import**, not a default inherited from a model migration.
- **The seam streams and discards `usage` entirely, so there is no cost telemetry anywhere in the system.** The 1-hour cache breakpoint on the extraction system prompt is a deliberate, reasoned choice in `providers/anthropic.ts`, and whether it pays off has never been observed. The fixed prefix measures **933 tokens** against Opus 5's 512-token minimum, so it should be caching — but that is arithmetic, not a `cache_read_input_tokens` reading. A pipeline whose only spending credential is the model key should be able to say what a run cost.
- **The Vite dev server serves `local/` over `/@fs/`.** This is documented Vite behaviour governed by `server.fs.allow`, it is dev-only, and it is not a production exposure. It is recorded because this repository's premise is confidentiality and the gitignored directory being fetchable from any page in the dev browser should be a decision rather than an accident.

#### The dev database now holds the real record, and the fixture moved to a snapshot

- **The fixture was not separable from the real record.** `track_record_dev` has one `users` row and it is the author's own; the invented name was a `profiles` value on that row and all 11 fixture facts carried that same `user_id`. Co-existence would have fed invented facts at an invented employer into the generation the comparison depends on, and printed the invented name on the document being judged — so "keeping the fixture" would have required mutating it anyway.
- A `pg_dump` snapshot was taken first and the record tables were then truncated, leaving `users`, `accounts` and `sessions` intact. **The fixture's home is the snapshot, not the live database**, and restoring it is how `docs/11` §3 items 5, 6 and 7 are re-run — the same technique the 2026-09-02 and 2026-09-03 entries used twice.
- **One caveat is recorded because it is a claim about truth, not a mechanical step.** All 112 facts were promoted to `attested` in one pass, on the reasoning that a self-authored case study asserts its own claims. `measured` was not used and the API would have refused it without evidence rows. The record therefore says Attested for facts the author has not personally graded, and the provenance of this import is an agent's default rather than the author's judgement until re-reviewed.
- **`docs/11` §3 is unchanged by this entry.** Item 1 remains signed off only for the file the 2026-09-03 entry opened; the document produced here has been checked for zip integrity and properties, which is not the same as Word opening it, and item 1 is a human check by the table's own terms.

### [2026-09-04] The seam reports what each call cost, and the cache breakpoint stops being arithmetic

- **Decision:** both model calls now report a `ModelUsage` — input, output, cache-creation and cache-read tokens — and both persist it. Extraction lands on the `import_chunks` row it already owns; generation lands on the `render_proposals` row that already exists from the moment generation starts. The previous entry recorded that the seam "streams and discards `usage` entirely"; that is no longer true.

#### Why this went first, ahead of the `thinking` decision

- The previous entry left four things open and named the `thinking` parameter as wanting "an explicit decision before the first bulk import". That decision cannot be made well without numbers. The question is not "is adaptive thinking at effort `high` expensive in principle" but "what is it costing per import here", and nothing in the system could answer it.
- Telemetry is also the cheaper half. Both call sites already had the data in hand: extraction iterates stream events and threw the final message away, generation already called `finalMessage()` and read only the tool block.
- **The two API facts this rests on were verified against the current documentation rather than recalled**, because the reason item 3 exists at all is that this behaviour changed under the code during a model migration. Confirmed: on `claude-opus-5`, omitting `thinking` runs adaptive — unlike Opus 4.8/4.7, where omitting it meant no thinking — and `output_config.effort` defaults to `high`. The previous entry's reading of the situation is correct.

#### What the shape of the change protects

- **`finalMessage()`, not a hand-rolled accumulation.** The totals could have been assembled from `message_start` plus `message_delta`, and that is the documented wire shape. It would also be reimplementing what the SDK already guarantees, in the one file that exists to keep provider detail out of everything above it.
- **The four columns are nullable, and null means "not recorded" — never "cost nothing".** A version is never re-extracted in place, so every chunk row written before today keeps a null forever. That includes all nine chunks of the real import the previous entry reports: **the 112-fact run stays unmeasured and cannot be measured retroactively.** These columns answer questions about future imports only.
- **Generation reports usage BEFORE the unusable-response check.** A call that returns the wrong shape still ran and is still billed. Reporting after the check would have made the broken imports look like the cheap ones.
- **A failed call reports nothing.** The SDK's error does not carry usage, and writing a zero row would understate the bill in exactly the situation — a retry loop — where the bill is worst.
- **`ModelUsage`'s four keys are deliberately the four column names**, so the mapping at both call sites is a spread and there is no translation layer to drift.
- Token counts are counts. They carry no claim, no quote and no source text, so `import_chunk_done` now logs them without touching the rule in `docs/03` §7.

#### One testing-plan exception, taken deliberately

- `tests/usage.test.ts` asserts on columns rather than through the API, which `docs/11` §2 otherwise rules out. **The exception is that here the stored row IS the deliverable.** No screen and no endpoint reports token counts, so there is no higher seam to observe, and asserting through the API would have meant inventing a surface for the test's benefit. What the test protects is narrow and real: the way this silently reverts is a refactor that drops the callback, and no other test would notice.
- Writing it surfaced the render-time provenance gate doing its job — an accepted fact still at the extraction default of Generated leaves nothing to generate from, and the request is refused with `precondition_failed`. That is `docs/02`'s block working, observed from the outside rather than asserted about.

#### What this does not do

- **It records tokens, not money.** No prices are stored and no cost is computed. Rate cards change and models change; the durable quantity is the count, and a price belongs wherever someone is reading a report, not in a row that will outlive the rate.
- **Nothing surfaces it yet.** Reading a run's cost today means a SQL query or the log line. Whether that earns a screen is a separate question and no screen specification calls for one.
- **The `thinking` decision is still open**, and is now answerable: the next real import produces the numbers it needs. The 1-hour cache breakpoint likewise stays a reasoned choice until a `cache_read_input_tokens` reading confirms it — the 933-versus-512-token arithmetic is unchanged, but arithmetic is what this entry exists to stop relying on.

---

### [2026-09-06] Three guards in front of the first bulk import, and the scrub finally met the material it was written for

- **Decision:** the `thinking` parameter is now stated in the code rather than inherited from a model default, the dev server no longer serves the repository root, and `SHAPES` gains four entries after a dry run measured what it was missing. None of these changes what the system produces. All three close a gap between what the code does and what anyone reading it would believe it does. Two ADRs were written alongside them, in a new `docs/adr/`.

#### Thinking and effort are written down, and the level is still open

- Both call sites in `providers/anthropic.ts` now send `thinking: {type: "adaptive"}` and `output_config: {effort: "high"}`. These are the values that were already running. On `claude-opus-5` an absent `thinking` runs adaptive and an absent effort runs at `high`, which is what the 2026-09-04 entry recorded and what the current API reference confirms.
- **The defect was never the cost. It was that nobody chose it.** Adaptive thinking at effort `high` arrived when `ANTHROPIC_MODEL` moved to Opus 5, silently, because the same absent parameter meant no thinking at all on Opus 4.8. Writing the values down costs nothing and stops the next model change from moving them the same way.
- **Lowering `effort` is still an open decision and still wants numbers.** The previous entry made it answerable by recording token counts per call. The next real import produces them. This entry deliberately does not pre-empt that.

#### The dev server's file scope, where the smaller finding led to a larger one

- `vite.config.ts` now names `server.fs.allow` as `src` and `node_modules`, by absolute path. Naming it turns off Vite's workspace search, so the repository root leaves the served scope entirely instead of being denied file by file. `server.fs.deny` is deliberately left alone, because overriding it would drop Vite's own defaults for `.env`, keys, certificates and `.git`.
- **`.dev.vars` mattered more than `local/` did.** The 2026-09-04 entry recorded that `local/` was fetchable over `/@fs/`. Fixing it surfaced the reason: Vite walks up for a lockfile, finds `package-lock.json` at the repository root, and serves everything under it. That includes `.dev.vars`, which holds `DATABASE_URL`, `ANTHROPIC_API_KEY` and `BETTER_AUTH_SECRET`. Vite's default deny list covers `.env` and `.env.*` and has never heard of `.dev.vars`, which is a Cloudflare convention.
- **Verified in the browser rather than reasoned about.** With the dev server running, `.dev.vars`, `local/README.md` and `docs/06-decision-log.md` all return 403 over `/@fs/`, `src/shared/calendar.ts` still returns 200, and the application loads with every module served and no console error. The only failing requests are the two API calls, because the Worker was not running.

#### The scrub, run against the portfolios it exists for

- The 2026-09-04 entry recorded that 112 restricted and 0 client-identifying was the correct answer for a first-person narrative and was not evidence about the per-employer portfolios. Those portfolios have now been scanned: **10 documents, 4,405 paragraphs, across the four employer folders.**
- **The guard is not vacuous on this material. 170 paragraphs came back Private before the change.** IPv4 fired 282 times, the ticket-key shape 72, IPv6 9, email 3, UNC path 2. GUID and employee-number never fired at all.
- **It also had four countable gaps**, ranked by how often each appeared in text no existing shape caught: drive-letter paths such as `C:\` at 63, cloud resource identifiers at 26, URLs at 22, and hostnames on an internal suffix at 17. The UNC shape catches `\\server\share` and walks straight past `C:\`, which is the form these documents actually use and the one carrying a client's directory structure.
- **Four shapes were added, and one of them is deliberately narrower than the finding.** Drive-letter path, internal-suffix hostname, cloud resource identifier, and URL naming an explicit port. The URL shape is scoped to a port rather than matching every URL, because a public postmortem link is exactly the kind of evidence a résumé should be able to cite, and marking it Private would mean it never renders. A port is the signal that separates an internal service endpoint from a published page.
- **The measured effect is 170 Private paragraphs becoming 229.** Two controls confirm the narrowing works: a plain outcome sentence and a public documentation URL both stay Restricted.
- **Two limits on what this establishes.** It scanned raw document text, not extracted quotes, so it says what the guard can see in the material rather than what it will see in a candidate. And the IPv4 shape cannot tell an address from a four-part version string, so some of those 282 are false positives, in the direction `scrub.ts` already argues for.
- **It is not retroactive.** The scrub runs at ingestion, so the 112 facts already in `track_record_dev` keep the disclosure they were given. The widened list governs the next import.

#### What is written down, and what is not verified

- **`docs/adr/` now exists**, with ADR-0001 recording why facts stay atomic while bullets are welded at render time, and ADR-0002 recording why the first real import is Attested by an agent's default with a re-review gate before M3. Both were written because a future reader would look at the code and reasonably conclude a mistake had been made.
- **The four new shapes have API-level tests that have not been run.** `tests/import.test.ts` gains one case per shape, each on its own invented document so the shared fixture's offsets and line numbers stay where the tests above them assert they are. The suite needs Postgres and the Docker daemon was not running. What was verified is narrower and was verified directly: `scrub()` returns Private for all four invented quotes and Restricted for both controls.

---

### [2026-09-06] The entity layer is entered rather than inferred, and the résumé's employer sections stop being luck

- **Decision:** issue #14's M2 entity layer is built. Employers, roles, projects, education and certifications each have a full CRUD surface and a form; facts carry an `employer_id` set from the fact list; and `RenderSpec.employers` now carries the roles held at each employer. The 2026-09-04 entry recorded that the M1 résumé *looked* as though it had employer structure and did not. It has one now, and it is rows rather than prose.

#### What the model is no longer allowed to infer

- **Employer names, role titles and every employment date come from the Employers list in the generation prompt and from nowhere else**, stated as a rule in `buildGenerationPrompt` and again in `RESUME_REGISTER`. The register previously asked for "one section per employer, most recent first" against a `spec.employers` that was an empty array — an instruction with nothing behind it. It now names the list as the source of the section's name, order and dates.
- **A fact is grouped by the employer id it carries, and a fact carrying none must not be placed under one.** `RenderFact.employer` gained an `id` so the grouping is a join rather than a match on a name that happens to appear in a claim.
- **Roles are what give a section its title.** An employer with no role renders untitled rather than with a guessed one, which is the honest failure. A role with neither a Latin nor a Japanese title is dropped from the spec entirely — it still bounds nothing the employer row does not already say.

#### Five decisions taken in the grilling session, and what each cost

- **Entities are hand-entered.** One career has a handful of employers and that number does not grow; facts arrive in hundreds per import. The forms were a `MUST` for M2 regardless, so this cost nothing extra and carries no extraction risk. **No entity extraction was built and none is planned.**
- **Forms for all five types, fact linkage for employers only.** Once one CRUD surface existed the other four were nearly free — they are the same four handlers with a different schema. Facts have no `role_id` in `docs/04` and did not gain one: a role hangs off an employer, so linking a fact to an employer already places it under the right roles. Project linkage waits for 職務経歴書, the only render that needs it.
- **The 112 existing facts are linked from the fact list, not by re-importing.** A source document version is never re-extracted in place, so re-importing to gain a foreign key would create a new version and orphan 112 accept decisions. The employer picker is therefore on the *resolved* card as well as the candidate one, and a test asserts that filing an already-accepted fact leaves it accepted.
- **The 履歴書 bootstrap import stays unbuilt**, in reserve as decided.
- **Facts stay atomic.** The bullet-composition gap belongs in `RESUME_REGISTER` and is not touched here (ADR-0001).

#### Deletion, which is where the "never silently orphaned" rule became code

- `DELETE /api/employers/:id` answers **`409 conflict`** when facts, roles or projects reference it, with `details` carrying the three counts. The `on delete restrict` foreign keys would have refused it anyway — as a database error nobody could act on. The counts are read first so the refusal can say what is in the way.
- **The conflict body carries counts and never content.** A test asserts the message does not contain the claim of the fact blocking the delete.
- **Another user's employer answers `404`, not `409`.** A conflict there would confirm the row exists and report how much hangs off it, which is the same leak a `403` would be.
- Roles, educations and certifications delete without a conflict check, because nothing references them. Projects still have no `DELETE`, per `docs/07` §4 — reassignment is the offered path.

#### The linkage rule the isolation test now protects

- **A fact whose `employerId` points at another user's employer is refused with `404`, and the fact is left untouched.** This is a new place to get "every query filters by `user_id`" wrong, and it is the one the issue named. The same check covers creating and moving a role.
- `/api/roles`, `/api/educations` and `/api/certifications` joined the collection sweep that asserts one user's marker never appears in another's response.

#### One rule that was nearly lost to a Zod detail

- The education outcome rule — **`ended_on` is null only when the outcome is 卒業見込** — is a rule about the finished row, not about the fields a request names. A PATCH therefore validates its own fields against the loose schema and the *resulting row* against the strict one.
- Writing it that way surfaced the defect: `.partial()` does not exist on a refined schema, so `educationBody.partial()` threw and the endpoint answered **500 instead of 422**. The fields and the rule between them are now separate schemas. The test that caught it asserts the rule holds when an outcome is edited onto a row that has no end date — the path a form actually takes when a course finishes.

#### What is verified, and what is not

- **The suite is green: 128 tests, 13 files, against real Postgres.** That includes the four scrub cases the 2026-09-06 entry above recorded as written but never run — the Docker daemon was started this session and they pass.
- **`npm run build` passes**, design-token check included. The five forms use no arbitrary Tailwind value.
- **The `/record` screen was walked in a browser against the dev record.** An employer saved and rendered with month-precision dates and no day; Roles' **Add** was disabled with its stated reason until an employer existed, then enabled; a role saved and rendered under its employer; and deleting that employer answered the `409` in place, reading *"This employer has 1 role attached"* — singular, from the same count the API returns. The role and the employer were then deleted and the dev record left exactly as found: 0 employers, 0 roles, 256 facts, none filed.
- **The employer picker is on all 112 accepted cards of the first real import, every one reading "Unfiled".** That is the 2026-09-04 finding rendered as an interface: the facts exist, they are accepted, and nothing says where any of them happened. Filing them is now a select on the card rather than a re-import.
- **The sign-in that made this possible failed twice first, and the second failure was mine.** Better Auth rejected the callback with `state_mismatch` and then `state_security_mismatch`; the state row was in `verifications` and unexpired, so the failure was the browser-side cookie, overwritten by overlapping sign-in attempts. What made them overlap was `npm run build` rewriting `dist/`, which the Worker serves through its `ASSETS` binding, so wrangler hot-reloaded mid-flow. **Do not build or run the suite while an OAuth round trip is open.**
- **The numeric definition of done is not met yet and could not be.** #14 asks for the English résumé to be regenerated once employers and roles carry the structure, and compared against the hand-produced document — specifically that the employment dates stop being less precise. That needs the author's real entities entered through the forms and a real model call. The plumbing is in place and tested; the comparison is the next session's work, and the issue should not be closed before it is run.

---

### [2026-09-06] The comparison #14 was built to reach was run; the dates came from rows and the bullets did not improve

- **Decision:** issue #14's numeric definition of done is **met**, and the issue can be closed. The English résumé was regenerated through the real route with a real `claude-opus-5` call, against the author's own entities entered through the API, and compared against the hand-produced document with the same measurement the 2026-09-04 entry used. The employer sections stop being inference. The bullet-composition gap does not close, and on one of its three measures it moves the wrong way.

#### What was entered, and how

- **Four employers and six roles**, hand-entered through `POST /api/employers` and `POST /api/roles` from the signed-in browser — the entities are hand-entered by decision, and this is that decision being exercised for the first time on real material rather than on a walk-through row. Two employers carry more than one role, so the promotion-is-a-second-row rule (`docs/04` §3.4) is exercised too.
- **90 of the 112 accepted facts were filed** through `PATCH /api/facts/:id`, one request each, against the real route and the real ownership check. All 112 were still `accepted` afterwards, which is the property the linkage test asserts and which is why re-importing was refused as the path to a foreign key.
- **22 facts were left unfiled on purpose.** They are training, certifications, language ability, the degree, independent projects and statements that span the whole career. None of them happened *at* an employer, and filing them under one to make a section look fuller would be the same inference this issue exists to remove. This number matters below.
- **Neither educations nor certifications were entered**, though the forms exist. `collectRenderInputs` puts neither in `RenderSpec`, so entering them could not have changed this render and would only have moved a second variable during a measurement.

#### The dates, which is the bar the issue actually set

- **The M1 render's employer headings carried eight date endpoints and two of them were year-only.** One was the start of the oldest employment; the other was the end date of the employer the 2026-09-04 entry singled out — "the generated employment dates are less precise than the hand-produced ones at exactly the employer whose end date no row carries."
- **This render carries eight endpoints and none is year-only.** Every one is month-precision and every one is character-for-character the value in the employer or role row.
- **The end date in question exists in no fact.** Zero of the 112 accepted claims contain it in any form; the claim that mentions leaving that employer gives a reason and no date. The M1 render printed a bare year because a bare year was all the prose could support. This render prints the month, and the only place the month exists is the row.
- **One employer's name appears in zero of the 112 accepted claims**, and all three industry labels appear in zero. All four render anyway, with the industry attached. That is the cleanest available proof that the section names are a join and not a reconstruction: the model could not have inferred what it was never given.
- **The two hand-maintained documents disagree with each other by one month on one employment start date.** The table was taken as authoritative, so the generated document now differs from the hand-produced résumé at that endpoint. That is a disagreement between two hand records, surfaced by having a single structured one — not a loss of precision.
- **One judgement call is recorded rather than buried.** The employment table names one role at one employer; a promotion part-way through is documented elsewhere in the same material and is dated only as "around" a month. Two rows were entered, using that month. A future reader comparing the table to the rows will find one more role than the table shows, and this is why.

#### Grouping, checked rather than eyeballed

- **82 fact references across the experience bullets, none under the wrong employer, and no unfiled fact used in an employer section.** The rule the entity layer added — a fact carrying no employer must not be placed under one — held on the first real run.

#### The bullets, which did not improve, and one measure that got worse

- Against the hand-produced document's **30 bullets averaging 191 characters with 57% carrying a number**:
  - **M1 (2026-09-04): 58 bullets, 125 characters, 33% numeric.**
  - **This render: 52 bullets, 130 characters, 25% numeric.**
- **Bullet count moved 10% toward the target, length moved 3%, and quantification moved 8 points away from it.** The issue predicted employer structure would not close this gap. It did not, and on the numeric measure it made the printed document worse.
- **The cause of the quantification drop is measurable and is not the model.** The 22 unfiled facts are **73% numeric** against the filed facts' **42%** — certification counts, a test score, degree years, personal-project metrics. In M1 every accepted fact competed for the experience section, so that dense numeric material was printed there. Now the section holds employer work only, which is correct, and the densest numbers left it.
- **They left the document, not just the section.** The register defines four sections — summary, experience, projects, skills — and independent projects are the only home outside experience. The training facts that appeared in the M1 render are absent from this one. **The register has nowhere to put a career fact that did not happen at an employer and is not a project**, and that was invisible while everything was an experience bullet.
- This does not change ADR-0001's prescription; it adds a second, separate one. Welding bullets is a `RESUME_REGISTER` change. Education and certifications sections are a register change plus the two entity tables reaching `RenderSpec`, which `collectRenderInputs` does not do today.

#### What the call cost

- One generation call: **17,337 input, 6,751 output, 1,583 cache-creation and 0 cache-read tokens.** First use of this prefix, so a zero read is expected rather than a finding. The extraction breakpoint the 2026-09-04 entry wanted a reading for is a different call and still has none — the next import produces it.

#### What was not done

- **The proposal was left pending, not accepted.** It is a proposal for the author to judge, and accepting it is a judgement about the author's own career document rather than a step in a comparison. The record still holds one accepted version.
- **The suite was not run and nothing was built during this session**, per the previous entry's rule: the Worker serves `dist/` through its `ASSETS` binding and a build hot-reloads it under an open session. The employer, role and fact-linkage code was unchanged by this session, so there is nothing here a green suite would have told us.

---

### [2026-09-06] Bullets are welded from several facts, and a career fact that happened nowhere finally has somewhere to go

- **Decision:** issue #15's two render-layer changes are built and measured. Bullet composition is a `RESUME_REGISTER` change, exactly as ADR-0001 predicted; education and certification sections are a register change plus two tables reaching `RenderSpec`. Against the hand-produced document's **30 bullets averaging 191 characters with 57% carrying a number**, the experience section moved from **52 / 130 / 25%** to **29 / 230 / 38%**. Count is on target, quantification recovered 13 of the 32 points it was short, and length overshot by 39 characters.

#### The measurement, and why it is trustworthy

- The same three numbers as 2026-09-04 and the entry above: blocks of kind `bullet` in the section keyed `experience`, their mean character length, and the share matching `/\d/`.
- The script was validated before it was used. Run against the previous proposal it returns **52 / 130 / 25%** — the recorded figures, to the digit. Run against the hand-produced document's own bulleted paragraphs it returns **30 / 192 / 57%**, which is the recorded target with one character of rounding. Neither number was taken on trust.

#### Composition

- The register now says a bullet is written from several facts and usually should be; that facts arrive atomic because review needs them atomic, and putting them back together is the document's job rather than the record's; that welding never crosses an employer or joins unrelated work; and that a number carried by any contributing fact must survive into the finished bullet, because dropping it is a defect rather than concision.
- **24 of the 29 bullets were composed from more than one fact**, against 20 of 52 before. Fact references rose from 82 to 88 while bullet count nearly halved.
- **The register was told the target shape** — about 30 bullets of about 190 characters — and told in the same breath that the shape is reached by composing and never by padding. That is tuning a register to the author's own house style, which is what a register is for, but a future reader should know the number was given rather than discovered.
- **Length overshot: 230 against 191.** Welding is easier to overdo than to underdo, and the instruction that permits a second sentence "when it carries the result" is the obvious suspect. This is the one measure that now misses the target from the wrong side.
- **Quantification improved but is still 19 points short.** Composition lifts it mechanically — a numeric fact welded to a non-numeric one produces a numeric bullet — and 38% is roughly what that mechanism alone predicts. Closing the rest is not a register problem; the remaining non-numeric bullets are non-numeric because the facts behind them carry no number.

#### The facts that had left the document

- `collectRenderInputs` now puts `educations` and `certifications` in `RenderSpec`, and the register defines a section for each. Both tables and all eight routes already existed; nothing reached a render.
- **Four education rows and seventeen certification rows were entered through `POST /api/educations` and `POST /api/certifications`**, one request each, against the real routes.
- The generated document carries **three education rows and fifteen certification rows**. The difference is the register, not the record: it omits schooling below university level, and it keeps the certifications section technical, so the two entered rows that are not technical certifications do not appear in it. One of the two is a language qualification, which the register sends to the summary, and that is where it appeared.
- **An education's outcome is data, never inference.** The prompt spells the enum out in words and says in as many words that a course left unfinished is never written as a completion. A withdrawal rendered as a graduation is a misrepresentation, not a formatting slip, and this is the one place a model's instinct to phrase things kindly would produce one.

#### Four things the entry surfaced that the record could not hold

- **One 学歴 row could not be entered at all.** `educations.startedOn` is `notNull`, and the author's own table records that row as a graduation month with no matching entry month. The row is real, it is in the hand-maintained document, and there is no honest value for the column, so it was left out rather than invented. A 履歴書 render built today would be missing a line the author's own 履歴書 has.
- **The two hand-maintained documents disagree about where a completed non-degree course belongs** — one files it as education, the other under 免許・資格 — and about the month it finished, by one month. It was entered as an education, because the outcome enum already has a value for a course that is not a degree, and the finishing month was taken from the table, following the precedent set one entry above. A 履歴書 register will need to print a completed non-degree education under 免許・資格 to match the hand document.
- **They also disagree about an outcome.** One records a course as left unfinished; the other presents the same course as a plain degree line. The table was taken as authoritative, so the generated résumé now states plainly what the hand-produced résumé softens. That is the structured record refusing to blur something, which is the point of having one, and it is the author's call whether to keep it.
- **A row entered in both tables printed twice.** Entering the same course as an education and as a certification produced two rows in one document. The certification row was deleted. Nothing in the schema prevents this, because the two tables have no relationship to each other; the render is where it becomes visible.
- **Issuers absent from the source table were supplied from the certifying body's own name**, never guessed. `issuingOrganization` is `notNull` and the author's table names an award without naming who awards it.

#### The invariants, checked rather than assumed

- **Zero unfiled facts used in an employer section, and zero facts placed under a heading naming a different employer**, across 88 fact references. The rule the entity layer added held again, under a register that now actively encourages welding — which was the obvious way for it to break.
- **The suite is green: 128 tests, 13 files.** Run before the model call and after the code changes, with no OAuth round trip open.

#### What the call cost

- One generation call: **17,337 input, 7,431 output, 3,629 cache-creation and 0 cache-read tokens.**
- **The uncached input is identical to the previous call's, to the token.** That is the expected shape rather than a coincidence: the facts block did not change, and the register and the two new lists landed in the cached prefix, where cache-creation rose from 1,583 to 3,629. Cache reads are zero again because the prefix changed, which is the third generation in a row to produce no reading for the breakpoint. A second generation with an unchanged prompt is the only thing that will.

#### What was not done

- **The proposal was left pending again.** The record still holds one accepted version, from 2026-09-04. Accepting is a judgement about the author's own career document.
- **The register was not re-tuned after the overshoot, and no second generation was run.** One call was authorised and one was made. Correcting a 39-character overshoot costs another call, and the number it would move is already known and recorded.

---

### [2026-09-06] The register's length overshoot was blamed on the wrong line, and the cache breakpoint finally read

- **Decision:** the second-sentence permission is tightened, `educations.started_on` becomes nullable, and the register is told to print a qualification recorded in both lists only once. Two generations were run back to back on an unchanged prompt. The tightening did **not** close the length overshoot, and the measurement says why the previous entry's suspect was wrong. The cache breakpoint produced its first reading in four generations.

#### The length overshoot: the recorded suspect was not the cause

- The previous entry named the instruction permitting a second sentence "when it carries the result" as the obvious suspect for 230 characters against a 191 target. It was tightened to a budget — a second sentence is the exception, two or three bullets in a document of thirty — and the result moved almost nothing.
- Against the hand-produced document's **30 / 191 / 57%**:
  - **composition, before the tweak: 29 / 230 / 38%**
  - **tweak, run 1: 29 / 226 / 45%**
  - **tweak, run 2: 30 / 225 / 40%**
- **The permission was never being used. Zero of the 29 bullets in the pre-tweak render had a second sentence.** Tightening an instruction the model was already obeying could not have reduced anything, and did not: 230 → 225 is a 2% move against a 20% overshoot. The suspect was recorded from reading the register rather than from counting the document, and counting the document refutes it.
- **The overshoot is a small number of very long single sentences, not many slightly long ones.** The longest bullet runs **384, 469 and 395 characters** across the three renders, and **9 to 10 of about 30 bullets exceed 250 characters**. A mean of 225 with a maximum of 469 is a tail, and the register currently bounds neither: it gives a target mean and a sentence count, and a single sentence has no length limit. **The next attempt should bound the bullet, not the sentence.**

#### What two runs on one register bought, which no previous entry had

- Every earlier number in this log is a single sample, and differences between them were read as effects. **Two generations on a byte-identical prompt give the first variance reading:** count 29 → 30, mean 226 → 225, numeric 45% → 40%.
- **Length is stable and quantification is not.** One character of spread on the mean means the 225 is a real property of this register. Five points of spread on the numeric share means **the apparent 38% → 45% jump in run 1 was mostly noise**, and the honest reading of the tweak's effect on quantification is "no measurable change, ±5 points".
- This is a standing caution for every number above: a difference of a few points between two renders generated from different prompts is within the noise of two renders generated from the same one.
- Quantification remains roughly 15 points short of 57%, which is the previous entry's finding unchanged and its recorded cause — the facts behind the remaining bullets carry no number — untouched by anything here.

#### The 学歴 row that could not be entered

- **`educations.started_on` is nullable**, migration `0005_education_start_optional`. The author's 学歴 table records 中学校 as a graduation month with no entry month, which is 履歴書 convention rather than a gap in the record. `notNull` did not produce the missing value; it kept a real row out, and a 履歴書 built from the record would have been short a line.
- **Nullable is not dateless.** A row still needs one endpoint, enforced in `credentials.ts` on the resulting row rather than on the fields a PATCH names, following the precedent the outcome rule set. A row with neither date answers **422** naming `startedOn`.
- **The nulls-last trap, which was live in two places.** Postgres sorts nulls LAST in `ASC`, so a row carrying only a graduation month sorted to the *bottom* of a chronological 学歴 list — the author's oldest schooling printed last. Both the render service and `GET /api/educations` now order on `coalesce(started_on, ended_on)`. The second one was missed on the first pass and caught by listing the rows back rather than by reading the code.
- The row was entered through the real route and the list now reads oldest-first in exactly the author's own 学歴 order, five rows.

#### One thing the new row surfaced that no one asked about

- **The register's "omit schooling below university level" is ambiguous, and the model moved the line when the list changed.** With three education rows it omitted high school. With the middle-school row added it *included* high school and omitted middle school — it drew the boundary one level lower rather than applying a fixed rule. The English render is not where this matters, but the instruction is doing less work than it appears to.
- **Run 2 printed the education section in reverse chronological order**, against a register that says "in the order that list gives" and a list that is oldest first. Run 1 obeyed. One compliance wobble in two samples, on an instruction that is stated plainly.

#### The duplicate guard, which is written and has not been exercised

- The register now says a qualification appearing in both the Education and Certifications lists is one qualification recorded twice, and is written once under education.
- **It caught nothing, because there is nothing to catch.** The duplicate the previous entry found was deleted from the record in that session, so no duplicate reached these renders. The certifications section went from 15 rows to 14 for that reason and not because of this line — an attribution that was made and then checked against the table, which holds no such row.
- The count that *is* explained: 16 certifications, minus a driving licence and a language qualification the register routes elsewhere, is 14. **The line is a render-time guard with no test behind it.** Nothing in the schema prevents the duplicate, because the two tables have no relationship, and the next duplicate entered is the first thing that will exercise it.

#### The cache breakpoint, after three generations of zeroes

- **Generation 1: 17,337 input, 7,541 output, 3,775 cache-creation, 0 cache-read.** The prefix changed — the register tweak and the new education row both land in it — so a zero read is the expected shape.
- **Generation 2, prompt untouched: 17,337 input, 7,513 output, 0 cache-creation, 3,775 cache-read.** The 1-hour breakpoint reads back exactly what the previous call wrote, to the token. **This is the first cache read this project has recorded**, and it is the reading the 2026-09-04 entry asked for.
- The extraction breakpoint still has none. The next import produces it.

#### The invariants, checked on both runs

- **88 and 90 fact references across the experience bullets; zero unfiled facts used in an employer section, zero facts placed under a heading naming a different employer, zero ids the record does not hold.** Held under a register that actively encourages welding, on two independent samples.
- **The suite is green: 129 tests, 13 files**, one more than the previous entry — the new case asserts a graduation-only row is accepted and a dateless one is refused. `npm run build` passes. Both were run with no OAuth round trip open; the session was a minted cookie throughout.

#### What was not done

- **The register was not re-tuned after the overshoot survived the tweak.** Two calls were authorised and two were made. What the next attempt needs is now specific — a per-bullet length bound rather than a sentence count — and it is one register change and one generation.
- **Both proposals were left pending.** The record still holds one accepted version, from 2026-09-04, and now four pending proposals. Accepting is a judgement about the author's own career document.

### [2026-09-06] The bullet was bounded rather than the sentence, and the schooling rule turned out to be unanswerable from the data

- **Decision:** `RESUME_REGISTER` gains a per-bullet length bound and an instruction on what to cut when a bullet exceeds it. One generation was run. **The overshoot closed: 225 → 190 characters against a 191 target.** The previous entry's prediction — bound the bullet, not the sentence — was correct, and this is the first register change in the sequence whose effect is larger than the noise band. The education-boundary finding recorded in that entry is superseded: the model is not applying a rule loosely, it is being asked a question the record cannot answer.

#### The bound, and what it moved

- Against the hand-produced document's **30 / 191 / 57%**, and the previous best of **30 / 225 / 40%**:
  - **bullet bound: 33 / 190 / 39%**
- **Mean length is on target for the first time.** 225 → 190 against 191, a 35-character move where the sentence tightening moved 5. The tail came with it: the longest bullet ran **395 → 287** characters, and bullets over 250 went **9 → 5**.
- **Quantification did not move: 40% → 39%**, comfortably inside the ±5-point noise band. This is the expected result and not a disappointment — the recorded cause is that the facts behind the remaining bullets carry no number, and nothing here touched that.

#### What the bound cost, which was bullet count and not composition

- **Count rose 30 → 33 against a target of 30**, which is outside the ±1 noise band and therefore a real effect. The register explicitly says not to split an over-long bullet into two, and three splits happened anyway.
- **Nothing was dropped to achieve it.** Fact references held at **90, identical to the previous run**, so the three extra bullets are a redistribution rather than a loss. Facts per bullet went 3.00 → 2.73, and the shape of the change is precise: **the two 5-fact bullets disappeared and the 2-fact bullets went 5 → 8, while all three 6-fact bullets survived.** The heaviest welds were trimmed at the edges, which is the mechanism the instruction asked for. The welding that ADR 0001 argued for is intact.
- The honest cost, then, is three bullets of count in exchange for 35 characters of mean and 108 characters off the tail. Whether that trade is right is the author's call on reading the document, not a number.

#### How the model treats a stated number, which is worth knowing before writing the next one

- **The ceiling was stated at 240 characters and the longest bullet came back at 287** — overshot by 20%. A stated bound is not a hard limit and should not be written as if the next one will be obeyed exactly.
- **But the mean landed exactly on the stated 190.** The mean instruction had been in the register all along and was being missed by 18%; adding a per-item bound is what made it bind. The reading is that **a mean is not something the model can check while writing, and a per-bullet ceiling is** — the ceiling works by giving each bullet a local test, and the mean then falls out. This is the transferable lesson for the 履歴書 and 職務経歴書 registers: bound the item, state the aggregate as shape.

#### The schooling rule: the previous entry's diagnosis was wrong, and the data is the reason

- The previous entry recorded that the model "moved the boundary when the list changed" and read the instruction as behaving like a preference. **A third sample says otherwise, and the record explains it.** The render again kept 高校 and dropped 中学校 — four education rows printed from five.
- **The row it kept is `San Beda College Alabang`, and the row it dropped is `Westfield Science Oriented School`.** Both are pre-university, both carry an empty `degree`. The register says to omit schooling below university level. **`educations` has no column stating level** — it holds institution, faculty, degree, field of study, dates and outcome, and nothing else — so the only signal available is the institution's name, and one of these two names contains the word "College".
- **The instruction is not ambiguous; it is unanswerable.** It asks the model to classify a row by a property the row does not carry, and the model does the only thing it can, which is read the name. This is not fixed by rewording the register. It is fixed by the record carrying the level, or by the register naming the rows rather than the category — and the first is the one that survives a second user.
- Filed as a finding, not a change. Nothing was edited here.

#### The ordering wobble did not recur

- The education section printed **oldest first, in the order the list gives**, matching the `coalesce(started_on, ended_on)` ordering the previous entry fixed. Run 2 was the only disobedience; the count is now one wobble in three samples on that instruction.

#### The cache breakpoint, and the invariants

- **17,337 input, 7,453 output, 4,004 cache-creation, 0 cache-read.** A zero read is the expected shape: the register changed and it lands in the prefix. The 4,004 against the previous 3,775 is the three added lines. **The extraction breakpoint still has no reading.**
- **90 fact references, zero unknown ids, zero unfiled facts used in an employer section, zero facts placed under a heading naming a different employer.** Held again, on a register that now asks the model to cut facts out of bullets — the cutting did not corrupt the attribution of what remained.
- **The suite is green: 129 tests, 13 files.** `npm run build` passes, design tokens clean. Both run against a minted cookie with no OAuth round trip open.

#### The measurement script, still not committed

- Rebuilt from the definition in the log and **validated against all four prior proposals before being trusted** — it reproduces 52/130/25%, 29/230/38%, 29/226/45% and 30/225/40% exactly, and the recorded longest-bullet figures with them. That validation is the reason the 190 is believable.
- It still lives in a scratchpad. **Every session that wants this number rebuilds it**, and the rebuild is only safe because the log records enough prior readings to check it against. A committed script would be cheaper and would remove the chance of a session measuring something subtly different, but it would also be the first piece of comparison scaffolding to enter the repository, and nothing has decided that it belongs there.

#### What was not done

- **The five pending proposals were left pending**, and there are now five. Accepting one is a judgement about the author's own career document.
- **The bullet count was not chased.** The obvious next move is to strengthen the do-not-split instruction, but that is a second change on top of an unmeasured one, and the count overshoot is three bullets against a length win of 35 characters. The register is left where it is until the author reads the document.

### [2026-09-06] The record carries the schooling level, and a field reached the payload without reaching the model

- **Decision:** `educations` gains a `level` column, and `RESUME_REGISTER` selects education rows by it instead of asking the model to classify an institution by its name. **The previous entry's finding is now closed: the education section prints three rows against the hand-produced document's three, and the set matches exactly.** Both pre-university rows are gone, and neither the register nor the model had to read a name to do it.

#### The column

- `education_level` is an enum of `secondary_lower`, `secondary_upper`, `vocational`, `tertiary`, `postgraduate`. **Stage-neutral rather than 中学校/高校/大学**, because most of this record's schooling is not Japanese and a Japanese ladder would be the wrong label at the point the row is stored. The 履歴書 register maps a rung to Japanese wording where Japanese wording belongs.
- `vocational` is a rung rather than a track on purpose. A completed non-degree programme is what `13` §6 needs to print under 免許・資格, and that is a question about level and outcome together — a `below_university` boolean cannot answer it.
- **Nullable in the database, required by `credentials.ts` on every row the API accepts.** The same split `started_on` uses, for the same reason: a migration cannot classify rows that already exist. Migration 0006 adds the column and classifies nothing; the five dev rows were classified by hand and the statement was not committed, because it maps real institution names.
- **A row with no level is PRINTED, never dropped.** Losing a real education to a missing classification is the worse failure, and the wording sent to the model says so in as many words.

#### The defect, which is the more useful half of this entry

- The column was added to the schema, to the API, to `RenderSpec` and to the payload `render.ts` builds. **The type check passed, the suite was green, and the field still never reached the model.** `buildGenerationPrompt` hand-formats the education line, and it was not updated.
- The register had already been rewritten to say "each entry states its level". So the model was **told to read a field it could not see**, and did the only honest thing available: it printed all five rows and wrote **"level not stated"** into two of them. That string reached a real document. The failure was not the model's.
- **TypeScript cannot see this class of bug.** The payload is built inside `.map()`, and an object literal returned from a callback carries an excess property to a typed destination without an excess-property check. `level: e.level` compiled cleanly against a `RenderSpec` that had no `level`.
- It was caught by reading the rendered output, not by any check in the repository. **One generation, ~$0.55, was spent producing the evidence.**

#### What now catches it

- `tests/prompt.test.ts` is new, and `buildGenerationPrompt` had **no test at all** before it — which is the reason a payload field could vanish silently on the way to the model.
- It asserts the level reaches the prompt TEXT for all five rungs and for null, that the two below-university rungs are distinguished from the three that are kept, and that the pre-existing 中退 wording still survives.
- **Verified as a negative control:** with the level removed from the prompt line, three of its four tests fail. The fourth is the outcome invariant and correctly still passes.
- The general rule this encodes: **a field is not delivered when it reaches the payload, only when it reaches the prompt string.** Every future `RenderSpec` field needs a line here.

#### The measurement, and a caveat that changes how the noise band should be read

- Against the hand-produced **30 / 191 / 57%**, and the previous best of **33 / 190 / 39%**:
  - **level column: 31 / 195 / 35%**
- **Nothing in this change touches experience bullets**, and the experience section still moved: count 33 → 31, mean 190 → 195. Both are outside the ±1 band.
- **The ±1 band was measured on a BYTE-IDENTICAL prompt, and does not transfer to a changed one.** Three runs across three prompts now read 33/190, 33/183 and 31/195 — a spread of 2 bullets and 12 characters from changes aimed at a different section entirely. The honest reading is that **an edit anywhere in the prefix perturbs the whole document**, and any comparison across two different prompts carries roughly ±2 count and ±6 mean before it means anything.
- This retires nothing already recorded — the 225 → 190 move was 35 characters and stays far outside even the wider band — but it means **a future single-sample difference of 2 bullets is not a result.**
- Quantification 39% → 35% is inside even the narrow band and is the expected non-result; the cause remains that the facts behind those bullets carry no number.

#### A finding that is not in any thread, and was not changed

- **Every generated render prints education oldest-first. The hand-produced document prints it newest-first.** The register says "in the order that list gives" and the list is ordered `coalesce(started_on, ended_on)` ascending, so the renders have been obeying the instruction exactly and the instruction disagrees with the document.
- Not changed here. The query ordering is load-bearing for a different reason (nulls sorting last would bury the oldest row) and must not be touched; this is a presentation instruction, and reversing it silently would also spend the track record of an instruction the log is counting wobbles against. **Filed for the author.**

#### Invariants and cost

- **Cache-read is 0 again, as expected** — the register and the prompt formatter both land in the prefix. Cache-creation 4,004 → 4,107. **The extraction breakpoint still has no reading.**
- The suite is green: **134 tests, 14 files**, up from 129/13. `npm run build` passes, design tokens clean. No OAuth round trip was open; the API was reached with a minted cookie throughout.
- **Two generations were run, ~$1.10, and one of them bought only the defect.** That is the honest price of shipping the register change and the prompt formatter separately.

#### The measurement script, rebuilt and validated again

- Rebuilt from the definition in this log and **validated against all four prior proposals before any new number was trusted** — 52/130/25%, 29/230/38%, 29/226/45% and 30/225/40%, reproduced exactly, along with the recorded longest-bullet, over-250 and facts-per-bullet figures.
- Still not committed, and still rebuilt from scratch every session.

#### What was not done

- **The bullet count was still not chased**, and it moved on its own to 31. It remains the author's call on reading a document.
- **There are now six pending proposals**, none accepted. Two of them were produced by this session.

---

### [2026-09-07] The schema doc catches up with the schema, and the 履歴書 rule for a missing entry month is stated

- **Decision:** `docs/04-database-schema.md` is brought back in step with `src/server/db/schema.ts`. No code changed and no generation was spent.
- **Reason:** `docs/` is the source of truth, and it had been behind the last two schema changes. The doc listed neither the `education_level` enum nor the `level` column, and its `educations.started_on` row still read **Null: no** although migration `0005` made it nullable. A source of truth that lags the code teaches the next session the wrong shape of the record.

#### What was corrected

- **§2** gains `create type education_level as enum ('secondary_lower', 'secondary_upper', 'vocational', 'tertiary', 'postgraduate')`.
- **§3.8** gains a `level` row, and `started_on` moves to **Null: yes**. Both carry the reasoning the log already holds: the nullable-in-database / required-by-`credentials.ts` split, the stage-neutral enum, `vocational` as a rung rather than a track, and the rule that **a row with no level is printed, never dropped**.
- **The index note** now says the queries order on `coalesce(started_on, ended_on)` rather than on `started_on`, which is the thing that keeps a graduation-month-only row from sorting last.
- **`docs/10` §Screen 4** now says Education carries a required level, not only an outcome. It is the interface contract, and the form grew a required field.

#### The one thing here that is a decision rather than a sync

- The 履歴書 rule in §4 said **two** rows per `educations` record, an 入学 from `started_on` and a closing row from `ended_on`. Since `0005` that is not always possible. It now reads: **a record whose `started_on` is null contributes the closing row only** — no 入学 row with a guessed month, and the record is not dropped.
- This follows from what `0005` was for (the author's 中学校 is recorded as a graduation month with no entry month, which is 履歴書 convention rather than a gap) and from the rule already stated for a missing `level`: print what the record has, never drop a real row. **No 履歴書 render exists yet**, so this is a spec statement ahead of the code and the cheapest possible thing to supersede if the author reads it differently.

#### What was checked and found clean

- Every `pgTable` in the schema was compared column-by-column against its §3 section. **`educations` was the only table out of step**; the other differences were the combined sections (`3.6`, `3.10`, `3.11`) and the Better Auth tables the doc deliberately does not enumerate.
- No other doc asserted the old `started_on` nullability or was missing the level.

#### What was not done

- **The education ordering thread is still open and still the author's.** Renders print oldest-first, the hand-produced document prints newest-first, and the query ordering must not be touched. Nothing here touched it.
- **Six pending render proposals, none accepted.**

---

### [2026-09-07] The order a document reads in is a property of the document, and the résumé had been disagreeing with itself

- **Decision:** each render kind states the direction it reads its dated lists in. `RenderDefinition` gains `chronology`, the English résumé states `newest_first`, and `collectRenderInputs` applies it to employers, education and certifications at the render boundary. No query was reordered and no generation was spent.
- **Reason:** the open thread was recorded as the renders printing education oldest-first while the hand-produced document prints it newest-first — a disagreement between the generated document and the author's. It is smaller and more decidable than that. **The résumé disagreed with itself.**

#### The finding that decided it

- `employers` is queried `desc(started_on)`. `certifications` is queried `desc(issued_on)`. `educations` is queried ascending, on the coalesce. The register says **"in the order that list gives"** for all three.
- So one document was printing experience newest-first, certifications newest-first and education oldest-first, and had been since education reached the spec on 2026-09-06. The question was never which convention an English résumé follows. It was whether one document may order two of its lists one way and the third the other.
- The direction had been living in the queries, where it was three independent decisions nobody had ever seen side by side. It is one decision, and it belongs to the render.

#### Why the reversal is at the boundary and not in the query

- **The education query ordering stays exactly as it was.** It orders on `coalesce(started_on, ended_on)` so a row carrying only a graduation month sorts by the date it has. Flipping that query to `desc` would put that row at the wrong end again — nulls change which end they sort to, the coalesce does not. `inDocumentOrder` reverses the finished list instead, which keeps the coalesce and inverts only the `id` tie-break.
- **The register line was not touched either.** "In the order that list gives" is what keeps the model out of sorting dates. Asking it to sort newest-first would buy nothing and add a way to get a date wrong.

#### What the other four kinds state

- **`rirekisho` states `oldest_first`.** That is not a new decision: `docs/02` §101 and `docs/04` §4 already require the 学歴・職歴 table to be complete and chronological. Recording it here means the 履歴書 gets the right order from the day it becomes buildable, including for employers and certifications, whose queries run the other way.
- **`shokumu_keirekisho` and both career stories state `null`.** A 職務経歴書 is written 編年体 or 逆編年体 and nothing in this project has chosen; a career story's direction is a question about the story. `null` is the same placeholder the empty register already is. A test asserts that a **buildable** kind states a direction, so a kind cannot become generatable while its direction is still unstated.

#### Found and not fixed

- **`certifications` is ordered `desc(issued_on)`, and `issued_on` is nullable.** Postgres sorts nulls FIRST in `desc`, so a certification with no issue date currently leads the résumé's certifications list. The education query has a coalesce for exactly this class of problem and this query has nothing. Not touched here, because it is a different question — where an undated qualification belongs — and it wants the author, not a default.

#### What was corrected in the docs

- `docs/04` §3.6's index note said **"every render lists employers in reverse chronological order"**, which contradicted §4 of the same file, where the 履歴書's 職歴 block is ascending. It now says the direction belongs to the document.
- §3.8's and §3.9's index notes say the same thing from the other side: ascending is canonical, and the résumé reads the index backwards.

#### What was verified

- **137 tests across 14 files, up from 135; type check and build green.** Two tests were added: the résumé's education and certification lists both arrive newest-first with the graduation-month-only row at the month it has, and every buildable kind states a direction.
- **The assertion is on the payload the model is given, not on what the model writes**, which is why this cost no generation. A rendered document has not been produced from the new order, and doing so costs one.

#### What was not done

- **Six pending render proposals, none accepted.** Unchanged.
- **Quantification at 35% against the hand document's 57%**, still a fact-layer shortage rather than a register problem.
- **The measurement script is still uncommitted.**

---

### [2026-09-07] An undated certification reads last, and the placement is the document's rather than the query's

- **Decision:** `inDocumentOrder` takes an optional accessor for a list's date, and moves the rows carrying none to the end of the document's list. `certifications` passes it. No query was reordered, no register changed and no generation was spent.
- **Reason:** `certifications` is queried `desc(issued_on)` and `issued_on` is nullable. Postgres sorts nulls FIRST in `desc`, so **an undated licence had been leading the résumé's certifications list** — filed as found-and-not-fixed on 2026-09-07 because where an undated qualification belongs wanted an answer rather than a default.

#### The answer, and the reason it is the tail

- In a list ordered by date, **position is a claim about when**. A row with no date makes no such claim, so leading with it lets an absence displace the most recent real certification from the one position in that list a reader weighs. The tail asserts least and displaces nothing.
- **Never dropped, in the résumé.** This is the same posture the `level` rule already states for `educations`: print the row, and do not let missing data speak for it.
- **The 履歴書 is the exception and was already decided.** `docs/04` §4 omits a null-`issued_on` row from 免許・資格, because that table is 年 / 月 / 名称 and has nowhere to put it. That is a register rule for a render that does not exist yet; until it does, the tail is where the row does least damage.

#### Why the fix is at the boundary and not in the query — the transferable half

- **Null placement does not survive a reversal.** Nulls sort first in `desc` and last in `asc`, so `nulls last` in the query would read correctly for the résumé and put the undated row at the HEAD of the 履歴書's ascending list. The identical defect, mirrored.
- So the rule has to be applied **after** `inDocumentOrder` reverses, not before. This is the same shape as the 2026-09-07 chronology entry and is worth stating as a rule: **anything that depends on which end of a list a row lands at belongs to the document, not to the query.** The query owns the canonical order; the boundary owns everything about how the document reads it.
- `certifications` is **the only list reaching a render whose sort key can be null.** `employers.started_on` is `not null`, and `credentials.ts` refuses an education carrying neither a start nor an end, so its coalesce can never be null either. The accessor is optional for that reason and is passed by exactly one caller.

#### What was rejected: a coalesce onto `expires_on`

- `educations` answers this class of problem with `coalesce(started_on, ended_on)`, and the obvious echo is `coalesce(issued_on, expires_on)`. It is wrong. Education's fallback is a **near miss for the same event** — a graduation month is months from the entry month it stands in for. An expiry is typically **years** after the issue it would stand in for, and most certifications have none at all. It would place an undated certification later than every dated one on the strength of a number that means something else. A guess dressed as data is worse than an admitted absence.

#### What was verified

- **139 tests across 14 files, up from 137. Type check and build green, design tokens clean.**
- Two tests were added: the résumé reads an undated licence behind both dated ones, and `inDocumentOrder` keeps an undated row at the tail in **both** directions — the second is the one that would catch a future 履歴書 inheriting the mirrored defect.
- **Verified as a negative control.** With the accessor removed from the call site, the résumé test fails with the undated licence at the head of the list. The nulls-first behaviour was confirmed against the real database rather than assumed from the documentation.
- The assertion is on the payload the model is given, not on what the model writes, which is why this cost nothing.

#### What was not done

- **The API list route was left alone.** `GET /api/certifications` still orders `desc(issued_on)` and still leads with an undated row. A management list has a different job from a document — an incomplete row surfaced first is arguably where it should be, because that screen exists to complete it. Named here so the divergence is deliberate rather than overlooked.
- **The query was not normalised to ascending.** `educations` is queried ascending and reversed at the boundary; `employers` and `certifications` are queried descending and are not. Both work, but `docs/04`'s phrase "reads the same index backwards" describes only the first. Tidying it touches two more queries for no behaviour, and is not worth doing on the way past.
- **Six pending render proposals, none accepted.** Unchanged, and still the oldest thread here.
- **The new ordering still has not been seen in a rendered document.** Both the chronology change and this one are asserted on the payload. Confirming them costs one generation.
- **The measurement script is still uncommitted.**

---

### [2026-09-08] The measurement script enters the repository, and the oldest reading in this log turns out to be one character out

- **Decision:** the comparison instrument is committed. `src/render/metrics.ts` holds the definition, `scripts/measure-render.mjs` is the CLI, `npm run measure` runs it, and `tests/render-metrics.test.ts` pins what it counts. No generation was spent.
- **Reason:** every register decision recorded since 2026-09-04 is argued against three numbers, and until now the thing producing them was **rebuilt from prose in this log at the start of every session**. Four entries record the rebuild and record it being validated against prior readings before it was trusted. That is a manual safety net over a growing corpus, and it frays: it depends on the log continuing to record enough readings, and on each session bothering to run them.

#### The objection that turned out not to hold

- The open question was recorded as whether **comparison scaffolding belongs in the repository at all**, since it would be the first of its kind. It would not have been. **`scripts/restore-drill.mjs` is already committed non-product scaffolding** — a monthly operations drill that no route calls — and `scripts/ensure-databases.mjs` with it. The precedent was set on 2026-08-29 and this is the second instance, not the first.

#### Where it lives, and why it is split in two

- **The definition is `src/render/metrics.ts`, and it has no imports at all.** That is what lets `node` load it directly for the CLI, and it is why the module declares its own structural input type instead of importing `RenderContent`. The test passes a real `RenderContent` value into it, and that assignability is the coupling check — the two shapes cannot drift without the type checker saying so.
- `src/` rather than `scripts/` for the definition, deliberately, because **`src` and `tests` are the only trees `tsc --noEmit` and the suite both reach.** An instrument that is not type-checked and not tested is the thing this entry exists to stop. **It costs nothing to ship: the client bundle is byte-identical after the change** — same filename hash, same size — because nothing imports it.
- The CLI stays in `scripts/`, untyped, alongside its neighbours, and reaches the database through **psql rather than the application's driver** — the same reason the restore drill does: a measurement is an operations task and must not depend on the Worker being able to run.

#### The output contract, which is a reason to commit rather than a detail

- **It prints numbers and never text.** Not the longest bullet, not a sample, not an excerpt in an error message. A render is built from the author's real career record, `local/` material and NDA-bound client names reach it, and "logs never contain render content" does not stop applying because the output is called a measurement.
- **An ad-hoc script rebuilt each session has no such contract**, and nothing stopped a rebuild from printing the longest bullet to a terminal to see what it was. Committing the instrument is what makes the rule enforceable.
- It reads `track_record_dev` and never `track_record_test`, which is dropped and rebuilt by every run of the suite and holds invented fixtures.

#### What it counts, now stated once

- Blocks of kind `bullet` in the section keyed `experience`: **count, mean character length, and the share matching `/\d/`** — the same three numbers as every entry since 2026-09-04. Underneath them the longest bullet, bullets over 250 characters, fact references, facts per bullet and multi-fact bullets.
- **`--markdown` reads a hand-written document as bullet LINES**, which is how the 30 / 191 / 57% target every comparison runs against was produced. An ASCII marker must be followed by a space or `*emphasis*` opening a line would count; `•` and `・` need not be, because a Japanese document writes ・項目 with nothing between and a 職務経歴書 will be measured here too.
- **The digit rule is crude on purpose.** It counts `two thirds` as unquantified, and it has counted it that way in every reading this log holds. A better rule would make the next reading incomparable with all of them.

#### The validation, and the one figure that does not reproduce

- All **eight** stored proposals were measured in generation order. **Seven reproduce the recorded reading to the digit**: 52 / 130 / 25%, 29 / 230 / 38%, 29 / 226 / 45%, 30 / 225 / 40%, 33 / 190 / 39%, 33 / 183 / 36% and 31 / 195 / 35%.
- **The oldest does not.** 2026-09-04 records **58 bullets averaging 126 characters**; the instrument reads **58 / 125 / 33%**, and the exact mean is **125.379**, which rounds to 125 under any convention. The count and the quantified share match.
- **That reading predates the script.** The 2026-09-06 entry says as much from the other side: it validated against 52 / 130 / 25% and describes the hand document coming back as 192 characters, "the recorded target with one character of rounding", where **191** has been used in every comparison since. The same entry carries the same ±1 imprecision on both its figures.
- **Nothing was edited.** This log is append-only, and a one-character correction to a superseded baseline is not worth a supersession — it is worth knowing that **the only reading that does not reproduce is the only one taken before there was an instrument.** That is the argument for committing it, made by the data rather than by me.

#### What it deliberately does not do

- **None of the attribution invariants.** Unknown fact ids, unfiled facts used in an employer section, facts placed under a heading naming a different employer — those are questions about the record as well as the render, and they are still checked by hand.
- **It does not fetch.** There is no mode that generates, and no mode that reaches the API. It reads a proposal already stored, a JSON file, or a document.

#### What was verified

- **149 tests across 15 files, up from 139. Type check and build green, design tokens clean, client bundle unchanged.**
- Ten new cases pin the definition against invented fixtures: which blocks count, which sections count, how each figure rounds, that an empty section returns zeros rather than `NaN`, that a written-out quantity counts as carrying no number, and that the line reader takes ASCII, `・` and numbered markers while leaving prose alone.
- The CLI was run end to end against an invented JSON fixture and against the dev database.

#### What was not done

- **Six pending render proposals, none accepted.** Unchanged, and now the oldest open thread by a wide margin.
- **The chronology work still has not been seen in a rendered document.** Both 2026-09-07 entries are asserted on the payload. Confirming them costs one generation.
- **Quantification at 35% against the hand document's 57%**, still a fact-layer shortage rather than a register problem.

---

### [2026-09-08] The chronology is read in a written document at last, and the undated rule turns out to be unexercisable against this record

- **Decision:** the two 2026-09-07 chronology changes are **confirmed in a generated document**. One generation was spent, with approval, against the author's own record through the real route. The undated-certification rule is **not** confirmed, and the reason is stronger than "not yet": this record cannot exercise it.
- **Reason:** every ordering decision since 2026-09-07 was asserted on the `RenderSpec` payload. That establishes what the model is handed and says nothing about what it writes back, and a model free to reorder a list it is given would have defeated the fix silently. It no longer can.

#### What the document reads

Positions and dates only; the ordering was derived programmatically rather than by eye, and no prose left the database.

- **Experience: 4 employer headings of 4, strictly non-increasing by start month.** Every employer in the record reached the document.
- **Certifications: 14 rows, strictly non-increasing at MONTH precision.** Year precision would not have been evidence — seven rows share two months — so the document order was matched back to `issued_on` per row.
- **Education: 3 rows, newest-first.** The list is queried `asc(coalesce(started_on, ended_on))` and reversed at the boundary, and it arrives descending, which is the whole of the 2026-09-07 chronology fix. The one document now reads all three of its dated lists in one direction.

#### The undated rule could not be reached, and the entry that stated it was reading a fixture

- **No certification in the record carries a null `issued_on`.** All sixteen are dated. The driving licence — the row the 2026-09-07 entry describes as leading the list — carries an issue date, and its `created_at` and `updated_at` are the same instant. **It has never been edited, so it was never undated.**
- The undated licence in that entry was therefore **the test fixture**, not this record. The fix is real, the tests pin it in both directions, and the negative control that entry records was genuine. What is not true is that entry's present tense about the live list — `GET /api/certifications` does not lead with an undated row, because there is no undated row to lead with. Stated here rather than edited there.
- **Confirming the rule against real data would require inventing a certification in the author's record.** That is not a thing to do for a green check, so the rule stays payload-and-fixture-proven, and is marked here as unexercisable rather than pending.
- **The null-`started_on` education rule is unexercised for the same class of reason.** The one such row is `secondary_lower`, and the register omits every entry below university level before the rule could apply.

#### Two certifications are absent from the document, and both absences are instructed

- Sixteen certifications reach the payload — `render_inclusions` is **empty**, so nothing is configured out, and `collectRenderInputs` filters none. Fourteen rows appear. **The gap is the register doing what it says**, not the model dropping rows: `spec.ts` tells it a driving licence is not a technical certification, and that a language qualification belongs in "summary" if anywhere.
- **Both instructions were obeyed.** The licence appears nowhere in the document, and the language qualification was verified present in the summary rather than merely gone. Checking that the row moved rather than vanished is the part worth keeping — an omission and a relocation look identical from a row count.

#### The register did not move

- **31 bullets / 192 mean characters / 35% carrying a number**, against the immediately preceding proposal's **31 / 195 / 35%**. The payload changed, so the ±2 and ±6 band applies, and the reading sits well inside it. **Reordering the lists did not disturb the prose**, which is the result to want.
- **17,337 input tokens — identical to both 2026-09-06 generations.** Reordering a list changes where its rows sit and not how many tokens they cost. 7,281 output, 4,107 cache-creation, **0 cache-read**: the last generation was two days ago and the 1-hour breakpoint had long expired, so a zero read is arithmetic rather than a finding.

#### A count this log has had wrong since 2026-09-06

- The last three entries say **six** pending proposals. There were **seven**. With this generation there are now **eight pending and one accepted, nine in total** — and the 2026-09-08 entry's "all eight stored proposals were measured" counted the accepted one to reach eight. Corrected here, not there.

#### What was verified

- No code changed this session, so the suite stands where 2026-09-08 left it at **149 tests across 15 files**. Nothing here is a code claim; the evidence is a stored proposal and the record it was generated from.
- The generation completed `ready` with a null error, no warnings, and `privateFactCount` and `generatedFactCount` both **0** — the render-time disclosure block had nothing to withhold on this pass.

#### What was not done

- **Eight pending render proposals, none accepted.** Still the oldest thread here, and still a judgement about the author's own career document.
- **The attribution invariants were not checked.** Unknown fact ids, unfiled facts under an employer heading, and facts placed under the wrong employer are unchanged by this entry and still checked by hand.
- **Quantification at 35% against the hand document's 57%**, still a fact-layer shortage rather than a register problem.
- **`GET /api/certifications` was left alone**, and its divergence from the document is now moot in practice for want of an undated row.

---

### [2026-09-08] Spike #5 closes, and half of it was already being answered by the suite on every run

- **Decision:** the `docx` / `docxtemplater` Workers spike is **done, and both libraries run on workerd unmodified.** No fallback is needed — not building in the browser, not moving the step to a Node-compatible runtime. `docs/03` §11 row 2 and §12 row 5 are marked closed. **履歴書 work is no longer gated on a spike.**
- **Reason:** §12 row 5 listed the spike as due *before* 履歴書 work starts, which made it the first thing to do on the top agent-actionable thread. It was scoped at ~1 hour on the belief that neither library had been verified on a constrained runtime.

#### `docx` was already verified, and the docs had not noticed

- **The suite runs inside workerd** — `vitest.config.ts` uses `@cloudflare/vitest-pool-workers` with `nodejs_compat` and the deployed compatibility date. It is not a Node harness that stands in for one.
- `smoke.test.ts` downloads a real `.docx` through the route, and `renders.test.ts` asserts it is a zip with the Word MIME type. **`docx` has therefore been exercised on workerd on every suite run since M1**, months before the spike it was waiting for.
- **A stale open-problem row is not free.** It kept a milestone behind a prerequisite that the test suite had already discharged, and nothing in the repository would have said so. Worth remembering the next time a row here says "unverified": check what the suite already runs before scoping a spike to find out.
- What genuinely remained was **`docxtemplater`, which was not installed and had never been run at all.** That is the whole of what this session tested.

#### What was actually run

Two runtimes, because passing in one would not have answered the question.

- **In the suite** — a `docx`-built template carrying `{name}` and `{birth}`, fed to PizZip and Docxtemplater, rendered, and read back out of `word/document.xml`. Placeholders gone, values in, output a zip by its local file header. Passed first attempt.
- **Under `wrangler dev`** — the same round trip in a throwaway single-file Worker with its own config, on a real request. **This is the half the suite cannot answer**: the test pool and `wrangler` are different bundlers, and a library that survives Vite's pre-bundling can still fail wrangler's. It did not. Both are gone now; the scratch Worker was deleted.

#### One finding that the 履歴書 render has to act on

- **PizZip's `generate` STOREs by default.** On a two-line template that was **25,930 bytes uncompressed against 8,513 with `compression: "DEFLATE"`** — a `.docx` three times the size it needs to be. It opens perfectly well, so nothing would ever complain.
- The 履歴書 render **must pass `compression: "DEFLATE"`**. Pinned by a test rather than left as a sentence here, because a sentence in this log is exactly the kind of thing that gets read after the bug.

#### The spike test was kept rather than thrown away

- `tests/docxtemplater.test.ts` — two cases, and **it has no consumer**, which is unusual enough to say why. The 履歴書 is form-filled rather than built (`docs/03` §30) and no code fills a form yet, so the test stands in for the render until the render exists.
- It is a **runtime-compatibility guard, not a library test**. `renders.test.ts` declines to unzip a `.docx` to check its contents on the grounds that that tests the `docx` library; this asks a different question — whether the library is *available on this runtime* — which a compatibility-date or `nodejs_compat` change can silently answer differently between now and M3.
- **Delete it once the 履歴書 render exercises the path for real.** Said here so the instruction outlives the comment in the file.
- `docxtemplater@3.69.3` and `pizzip@3.2.0` are now dependencies. **`tests/docxtemplater.test.ts` is the only file in `src`, `tests` or `scripts` that imports either**, so neither reaches the Worker bundle or the client bundle — the client build is `index-BemTM3to.js`, 364.40 kB, recorded here so a later session can tell whether adding the render moved it.

#### What was verified

- **151 tests across 16 files, up from 149 across 15** — the two new cases and their file. `npm run build` green: design tokens clean, type check clean, client build clean.
- The `npm audit` moderate findings are pre-existing and unrelated — `drizzle-kit` → `esbuild` dev-server, unchanged by this session's two dependencies.

#### What was not done

- **No 履歴書 render, no `templates/` directory and no `rirekisho.blank.docx`.** `RENDER_DEFINITIONS.rirekisho` is still `buildable: false` with an empty register. The spike removes the technical gate; the blank grid still has to take its structure from the author's real 履歴書 with every value stripped, which is the next piece of M3 and is not a spike.
- **Eight pending render proposals, none accepted.** Unchanged and still the oldest thread. No generation was spent this session.
- **The attribution invariants are still checked by hand** — unknown fact ids, unfiled facts under an employer heading, facts under the wrong employer. Still the obvious second instrument, and still costs no generation.
- **The two 履歴書 rules stated ahead of the code** — the null-`started_on` record and the null-`issued_on` certification — remain unexercisable until the render exists.

---

### [2026-09-09] The 履歴書 grid is stripped into a template, and seven details of the field contract were wrong

- **Decision:** `templates/rirekisho.blank.docx` exists, built by a committed script from the
  author's own 履歴書 with every value removed. `docs/04` §4 is **corrected in place** on seven
  points — it is a contract, not a log, and a wrong contract is worse than a stale one.
- **Reason:** `docs/03` §12 names the 履歴書 risk as a rigid grid whose errors are invisible to the
  author and obvious to a Japanese reader. The answer that doc gives is *fill a template rather
  than rebuild the grid*, which requires the real grid. The spike of 2026-09-08 removed the
  technical gate; this is the piece that was actually left.

#### What the field contract had wrong

Extracted 2026-08-12, re-read against the same file this session. The structure was broadly right
and the details were not.

- **The identity label is 名前, not 氏名.** Kept as the author wrote it.
- **`以上` is centred, not right-aligned.**
- **Identity rows 2 and 3 have no label cell.** Both span the label column; 電話 and Email are
  prefixes inside the value string and 生年月日 has no label at all. The contract modelled all
  three as label/value pairs.
- **The 学歴・職歴 column header is 学歴・職歴, not 内容**, and it is a real first row the
  contract's numbered steps did not include.
- **免許・資格 rows end in a verb** — 取得 by default, 修了 for courses, confirmed by the author.
  The contract said "年 / 月 / 名称" and specified no suffix. This is exactly the §12 failure:
  a table of bare names opens fine and reads as wrong.
- **退社 rows put the reason first** — `<leaving_reason_ja>` + employer + 退社. The contract said
  the row "carries" the reason without fixing the order.
- **現住所 is three lines, not two** — kana, 〒, then a street address that may carry a building
  name and room number on a second line. Handled with one `{address}` placeholder and
  `linebreaks: true`, so no second column is needed and an author without a building name gets no
  blank line.

#### One rule moves from unexercisable to live

- 2026-09-08 recorded the **null-`started_on` education rule** as unexercised, because the only such
  row is `secondary_lower` and the register drops everything below university level. **That is a
  fact about the English résumé, not about the rule.** 履歴書 is required to be complete, so the row
  reaches this table and the rule fires on the first render. The author's own file already opens
  学歴 with a closing row that has no 入学 above it.
- The null-`issued_on` certification rule is **unchanged** and still unexercisable: every
  certification in the record is dated, and inventing one to turn a check green is not a thing to do.

#### Two gates, because the interesting failures here are silent

The build script is committed for the same reason `npm run measure` is — the stripping becomes
auditable, and a guard beats a promise in a commit message. It reads `local/`, so it runs only on
the author's machine.

- **A PII gate.** Every remaining text node must be form furniture or a placeholder; anything else
  aborts the build. **It earned its place immediately.** The first version of the script mis-sliced
  the table spans, dropped the `<w:tbl>` open tags, and applied every edit to the wrong table — the
  output kept the author's real employers, schools, certifications and self-PR. Reviewing the
  output caught it; the gate is what makes catching it automatic rather than lucky.
- **A schema gate.** `<w:tblPr>` children must follow the CT_TblPrBase sequence. Setting the table
  layout to `fixed` by anchoring the insert on `<w:tblW>` put `tblLayout` before `tblBorders`,
  which is invalid and surfaces only as *"Word found unreadable content"*. The correct position was
  settled empirically — by reading what the `docx` library emits — rather than from memory.

#### The one deliberate departure from the source

- **Column layout is `fixed`; the author's file is autofit.** Under autofit a long certification
  name widens the 年 and 月 columns away from the widths the author's own document shows. Under
  substitution, fixed is the *more* faithful choice, which is why it is not filed as a liberty.
- Everything else is preserved: A4, 12.7 mm margins, five tables at 9360 twips, borders, fonts,
  `MS Mincho` / `MS Gothic`, and the ideographic spacing in `履 歴 書`.

#### What was verified

- The template renders through PizZip and Docxtemplater with invented data: **17 rows expand to 21**,
  no placeholder survives, the address line-break emits one `<w:br/>`, and every XML part parses.
- The committed script reproduces the reviewed file **byte for byte**, and every non-directory zip
  entry is DEFLATE.
- The photo is **not** filled. It is an anchored 35.1 × 34.1 mm image — near-square, not the
  conventional 30 × 40 mm — and docxtemplater needs a separate image module to place one. The cell
  ships empty and the dependency has not been chosen. A known gap, recorded rather than hidden.

#### What was not done

- **No 履歴書 render.** `RENDER_DEFINITIONS.rirekisho` is still `buildable: false`. How the Worker
  loads the template at runtime — a wrangler `Data` module rule is the obvious candidate — is a
  render decision and was not taken here, which is also why no suite test loads the binary yet.
- **`tests/docxtemplater.test.ts` still stands**, and still has no consumer. It is deleted when the
  render exercises the path for real, which this template does not yet do.
- **Eight pending render proposals, none accepted.** Unchanged, and now much the oldest thread.
- **The attribution invariants are still checked by hand.** Still the obvious second instrument,
  still costs no generation.

### [2026-09-09] The template becomes a module the runtime can load, and the guard test finds its consumer

- **Decision:** `templates/rirekisho.blank.docx` is imported as a wrangler **`Data` module**, and
  `src/render/rirekisho-template.ts` is the seam that holds the import, the placeholder shape and
  the one function that fills it. `tests/rirekisho-template.test.ts` drives that seam inside
  workerd against the committed binary.
- **Reason:** this was the one undecided piece left by 2026-09-09's template entry, and it is the
  piece everything downstream sits on. A Worker has no filesystem; a template it cannot load is a
  template it does not have.

#### The candidate was right, and checking it was not wasted

- A `Data` module rule was the obvious candidate and it is the correct one. It was **not** taken on
  that basis: it was checked against the installed wrangler's own config schema and then against a
  `--dry-run` build, which emits the 13,864-byte `.docx` **beside** the entry point rather than
  inlining it into the JavaScript. The binary stays a binary.
- Checking turned up the part memory would have missed. Wrangler warns that a rule without
  `fallthrough` **silently shadows its implicit defaults** — the rule as first written would have
  taken `.bin` as `Data` away from any later use. `fallthrough = true` is not decoration.

#### The rule has to be stated twice, and that is not duplication to remove

`@cloudflare/vitest-pool-workers` takes module rules from its own options. It reads them from
`wrangler.toml` only when pointed at that file, which would also pull in the bindings the suite
deliberately replaces — the test database among them. So `vitest.config.ts` states the rule a second
time. Without it the import fails in **Vite**, before workerd is ever reached: *"the content
contains invalid JS syntax… add `**/*.docx` to `assetsInclude`"*, which is Vite offering the wrong
answer, since an asset URL is not an `ArrayBuffer`. The two statements are one fact about two build
paths, and a test that loads the template is what keeps them honest.

#### What the test asserts, and why each one

- **The binary reaches the runtime.** An `ArrayBuffer` whose first four bytes are a zip local
  header. This is the Data-module guard: if either rule is dropped, this fails first.
- **The template's placeholder set equals the fill function's field set**, compared both ways. A
  placeholder nothing supplies renders as an empty cell; a field no placeholder carries is silently
  discarded. Both are invisible in the output, which is this document's whole failure mode.
- **The three loops expand and no placeholder survives.**
- **The address's second line is one `<w:br/>`** — the reason `linebreaks: true` is not optional.
- **Every entry it writes is DEFLATE**, read from the zip's central directory rather than from the
  library that wrote it.
- **The form furniture is still there** after filling — 名前, ふりがな, 学歴, 職歴, 以上, 免許.

Every value in the fixture is invented and visibly so.

#### The stand-in test goes

`tests/docxtemplater.test.ts` was a runtime-compatibility guard with no consumer, standing in for
the render. Its condition for deletion was a render exercising the path for real; the author called
it met, and it is: `src/` now imports both libraries, and the new test drives them on workerd
against the committed template rather than one the test builds for itself. A weaker duplicate of a
guard is not a second guard. `docs/03` §11 row 2 now names the test that actually exercises
`docxtemplater`.

#### What was not done

- **Still no 履歴書 render.** `RENDER_DEFINITIONS.rirekisho` remains `buildable: false` with an
  empty register. This session built the mechanism under it, not the document.
- **Eight pending render proposals, none accepted.** Unchanged, and older every session.

---

### [2026-09-09] The 履歴書 rows are derived, and five details of the field contract were wrong

- **Decision:** `src/render/rirekisho-rows.ts` composes the three loop bodies —
  `gakureki`, `shokureki`, `shikaku` — from narrow projections of `educations`,
  `employers` and `certifications`. `tests/rirekisho-rows.test.ts` holds it to
  `docs/04` §4, and §4 itself is corrected in five places, in place, because it is a
  contract rather than a log.
- **Reason:** this half of the 履歴書 costs no generation and is decidable entirely from
  the record and the author's own file. Building it first separates what can be
  test-driven from what needs a register and a model call.

#### The contract was re-read against the source document, and it moved

§4 was extracted on 2026-08-12 and re-read on 2026-09-09 when the grid was stripped. It
was read a third time here, against the rows rather than the layout, and five details
were wrong or missing. Each is a claim about wording that no test could have caught,
because nothing was composing wording yet.

1. **The 入社 row carries the 職種, not a business note.** §4 said
   `name_ja` + `industry_ja` + business note. The author's file reads
   `employer　industry　<職種>として入社`, and `business_description` is empty on every
   employer in the record. `roles.shokushu_ja` of the role held **on entry** is the third
   element — on entry, because that is the clause the sentence makes.
2. **`outcome = 'expected'` prints `入学（在学中）` and no closing row.** §4 described only
   the null-`started_on` case. This is its mirror, it is equally live, and the author's
   file already carries such a row: the `ended_on` on an expected record is an
   expectation, not an event.
3. **免許・資格 has two sources, not one.** §4 said one row per certification. A finished
   vocational education prints here too — which is what the `education_level` enum's own
   comment says (2026-09-06) and what the author's file does. The consequence is that the
   verb stops being a judgement: a certification takes 取得, a vocational education takes
   修了.
4. **The column headers, both centred bands and 以上 are template furniture.** §4 listed
   them as numbered items of the table, which reads as though the render composes them.
   The template carries them; a render that emitted them would print each twice.
5. **The separator is U+3000.** Not stated anywhere. The source is inconsistent — two rows
   use an ASCII space, one omits the separator after a full-width bracket — and the render
   normalises, because an ASCII space sits visibly narrow beside the rest in `MS Mincho`.

#### A null 退職理由 supplies nothing

Every employer in the record has `leaving_reason_ja` null, and the author's own file puts
`一身上の都合により` on every 退社 row. The tempting default is that string. It is refused:
it asserts a **voluntary** departure, and asserting that about a contract that simply ended
is a false statement on a document that is signed. The row renders `employer + を退社` and
the author supplies the reason to the record if they want it on the page. Author's call,
2026-09-09.

#### What the test holds

Twenty-six cases, every fixture invented and visibly so. The ones that matter are the ones
whose breach is invisible to the author and obvious to a Japanese reader: a 中退 printed as
卒業; a 免許・資格 row that stops at the name; a 退社 row with the reason trailing; a record
dropped for having no entry month; the 職歴 table grouped by employer instead of
interleaved by date, which two overlapping employments would expose. It also asserts the
render emits none of the furniture the template already holds.

#### What was not done

- **Still no 履歴書 render.** `RENDER_DEFINITIONS.rirekisho` remains `buildable: false`.
  The rows exist; the prose blocks — 志望動機・特技・アピールポイントなど and 本人希望欄 —
  need a register and a generation, and that has not been spent.
- The 写真 cell still ships empty; no image module has been chosen.
- **Eight pending render proposals, none accepted.** Unchanged, and older again.

---

### [2026-09-09] The 履歴書 is assembled around the rows, and the flip to `buildable` is refused

- **Decision:** `src/render/rirekisho.ts` assembles the whole form — the identity block, the
  submission date, 満N歳, the three tables and the two prose cells — and
  `src/server/services/rirekisho.ts` reads what it needs out of the database.
  `GET /api/renders/rirekisho/download` fills the committed template instead of building a
  document. `RENDER_DEFINITIONS.rirekisho.buildable` **stays `false`**.
- **Reason:** everything the 履歴書 takes from the record is now decidable and testable
  without a model. What is left is the register, and the register is what costs money.

#### Why the flip is refused, and what it is waiting for

Flipping `buildable` would make `POST /api/renders/rirekisho/generate` reachable, and two
things behind it are not ready. The register is `""`, so the first author who pressed the
button would spend a generation on an empty prompt. And `GET /api/proposals/:id/diff`
passes `diffRenders` the literal `language: "en"` — the option's type admits nothing else
— so a Japanese proposal would be diffed with English word rules and no BudouX. The flip
is one line and it belongs in the same commit as the register, not before it.

#### Four decisions §4 does not cover

1. **The submission date is stamped in Tokyo.** The Worker's clock is UTC, which is
   yesterday in Japan for nine hours of every day. The date a 履歴書 carries is the date it
   is handed over, and the zone is fixed rather than taken from the runtime.
2. **A gap is three uncovered months.** §4 requires a warning for an unexplained gap and
   does not say how wide one is. One is wrong: 3月卒業 followed by 4月入社 is the ordinary
   transition. Two is wrong: leaving in June and starting in September is an ordinary job
   change. Three is where a reader starts to read the space as something to ask about. A
   judgement, and the one number in this work most likely to want the author's opinion.
3. **The name cells join with U+3000.** §4 states the rule for the rows of the three
   tables. The 名前 and ふりがな cells are not rows, so this is an extension rather than a
   transcription — made for the same reason, that an ASCII space sits visibly narrow in
   `MS Mincho`, and 名前 is the most-read cell on the page.
4. **A 履歴書 is produced as `.docx` only.** `?format=md` on the other renders is a
   readable text form of a document that was built as text. A form has no such thing: its
   meaning is the grid. The route answers `409` rather than emitting a markdown table that
   is not a 履歴書.

`address_kana` is **not** on the blocking list, because §4 does not put it there. An empty
ふりがな over 現住所 is a blank line; an empty 現住所 is a defective document. The eight
fields §4 names are the list, and `REQUIRED_PROFILE_FIELDS` is now their single source —
the spec imports it rather than restating it, which is how the old three-field list drifted
out of agreement with the contract unnoticed.

#### The PII rule gets its second enforcement point

`src/render/identity.ts` declines to model 履歴書 and says why: the other four renders must
never be able to reach `date_of_birth`, `phone`, `postal_code`, `address` or `contact_*`.
`collectRirekishoProfile` is the only query in the codebase that names those columns, and
its select list is the enforcement — `photo` and everything else the form has no cell for
are never read. The 履歴書's own type is separate from `RenderIdentity` for the same
reason: a shared identity type carrying these fields is how one of them eventually reaches
an English résumé.

#### What the test holds

Twenty-four cases. The ones that matter: 満N歳 computed against the submission date rather
than stored, including the 29 February birth and the day the age turns over; the Tokyo
stamp, asserted against a UTC instant that falls on the previous day; 同上 with an empty 〒
beside it; the gap threshold from both sides, and two overlapping employments treated as
one covered stretch rather than a gap; and the whole chain filling the committed template,
with an assertion that **no placeholder survives into the output**.

#### What was not done

- **No register, no generation, no flip.** Unchanged from the last entry and now the only
  thing between the record and a 履歴書.
- The 写真 cell still ships empty; no image module has been chosen.
- The 連絡先 row's ふりがな has no placeholder — recorded in §4 rather than fixed, because
  fixing it means regenerating the template on the author's machine.
- **Eight pending render proposals, none accepted.** Older again.

### [2026-09-10] The attribution invariants enter the repository, and the accepted baseline turns out to carry two misfiled facts

The second committed instrument, built the same way as the first and for the same reason.
`npm run measure` answers whether a render's bullets are the right SHAPE. This answers
whether they are attached to the right FACTS — three invariants that had been checked by
hand at the end of every generation, against a record that grows with every import. A hand
check that must be repeated is a hand check that will eventually be skipped, and the
skipped run is the one that matters.

The split is deliberately the same: `src/render/attribution.ts` is the definition, with no
imports so that Node can load it directly and a test asserting a real `RenderContent`
satisfies its structural input; `scripts/check-attribution.mjs` is the thing you run.
Exit status is 1 when anything is found, so it can be a check and not only a report.

    npm run check:attribution -- --latest
    npm run check:attribution -- --proposal prp_H8t4

#### What it checks, and the fourth thing it reports

1. **unknown-fact** — a block cites a fact id the record does not contain.
2. **unfiled-fact** — a fact filed to no employer is used under an employer heading.
3. **misfiled-fact** — a fact is used under a heading naming a DIFFERENT employer.

`unresolved-heading` is not an invariant about the render. It reports a group whose
employer the checker could not identify, and it exists because the alternative is checking
nothing there and saying nothing about it. Silence is the one failure mode a checker must
not have, and this finding is what turned a clean-looking baseline into a reported one.

#### The heading is the anchor, because nothing else is

`RenderContent` carries no employer ids. The experience section is a flat run of blocks in
which a `paragraph` opens a group and the bullets after it belong to it, and the only thing
naming the employer is the paragraph's own prose. So the heading is matched against the
record's employer names — which is the invariant exactly as it was checked by hand, a fact
sitting under a heading that names someone else.

Matching runs in **two passes, and the order carries the argument**. The exact name is
tried first, so a heading writing the legal name in full is never loosened and two
employers differing only in corporate form stay distinct. Only when that finds nothing does
a normalised pass run — corporate form and separating punctuation removed — which is what
lifts a heading writing 架空商事 where the record stores 架空商事株式会社. Normalisation can
therefore only ADD an answer where there was none; it can never overturn one. A tie does
not fall through to it: two employers named equally well in one heading is a genuine
ambiguity, and normalising can only blur the thing that would have told them apart.

Whitespace is **collapsed, never removed**. Both rules were run over every proposal in the
dev database and resolved exactly the same groups, and removing whitespace would let a
short name match across a word boundary — finding `abc` inside `lab candidate`. Equal
recall at strictly less risk is not a trade-off.

#### What the first run found

Every one of the eight pending proposals is clean: four employer groups resolved, no
unknown, unfiled or misfiled fact among 128–138 fact references each.

The **currently accepted 09-03 baseline is not**. It reports two misfiled facts and one
unresolved heading. The two sit in adjacent bullets and both cite facts filed to the same
other employer, which reads as a group-boundary error rather than two independent slips —
a run of bullets that ended up under the neighbouring heading. It is worth stating plainly
that this is the render currently standing as the baseline, and that it had passed the hand
check.

The unresolved heading is a true negative rather than a matcher failure: that heading names
its employer in no form the record holds, under either pass.

#### What is deliberately not checked

- **Whether a cited fact is ACCEPTED.** A render should draw only on accepted facts, but
  "cited a candidate fact" and "cited an id that does not exist" are different faults, and
  folding them together would make the first look like data corruption. The record the
  instrument builds carries every fact whatever its status, so `unknown-fact` means
  genuinely unknown.
- **Provenance and disclosure.** Generated-provenance and Private-disclosure facts never
  reaching a render is enforced at render time, which is the right place for it. A checker
  running afterwards would be a second, weaker copy of a rule that already holds.
- **Anything about the bullets themselves.** That is `npm run measure`.

#### The output contract

Ids and counts, never text — no bullet, no heading, no fact claim, not in an error message
either. Renders are built from the author's real career record, and the rule that logs
never contain render content does not stop applying because the output is a diagnostic.
The same contract the measurement script carries, for the same reason.

A fact's EFFECTIVE employer is its own, or its project's when it is filed to a project
rather than straight to an employer. That hop is resolved in SQL so the definition module
stays a pure function of what it is given. The record query filters by `user_id` like every
other query in the codebase; an operations script is not an exception, and a proposal is
always checked against its own user's record — `--user` cannot override that, because a
check against the wrong record would come back clean.

#### What was not done

- **The two misfiled facts in the baseline are reported, not fixed.** Which employer those
  bullets belong under is a question about the record, and the answer is the author's.
- **No register, no generation, no flip.** Unchanged, and still the only thing between the
  record and a 履歴書.
- **Eight pending render proposals, none accepted.** Older again — though they are now the
  only renders known to satisfy the invariants.

### [2026-09-10] The composition-era résumé is accepted, and the three finalists turned out to differ less than the figures implied

`english_resume` is at version 2, from `prp_i4pd` (09-07). The 09-03 render had stood as the
baseline since it was accepted; seven proposals remain pending and are now superseded rather
than undecided.

**The reading settled it, not the measurement.** The three finalists were put side by side
and read in full, and about four fifths of their bullets are identical or differ by a single
word. Whole runs are verbatim across all three, and the shortest employer section is the same
two bullets three times. The figures the log records — count, mean, share carrying a number —
had implied three distinct documents. They were three renderings of one.

What actually separated them:

1. **The systematic twenty characters were a formatting defect, not content.** The two longer
   proposals print a single-role employer's date range twice, once beside the role and again
   after it. The accepted proposal does not. It is the weaker of the two formats for a
   two-role employer, though, where it gives no overall span and the others do. The format
   wanted is the accepted one plus an overall span where there is more than one role — a
   generator behaviour to fix in the register work, and independent of which proposal won.
2. **One proposal welds two unrelated items into its closing bullet**, which the register
   forbids in as many words. The accepted one keeps them as separate bullets, one of them
   very short.
3. **The accepted proposal names no client sector; the other two do.** That is a disclosure
   decision rather than a stylistic one — `facts.is_client_identifying` exists because this
   distinction is load-bearing — and the accepted proposal is the one that does not make it
   on the author's behalf.
4. It also preserves a progression the other two flatten into a plain statement of the later
   role.

#### Carried forward rather than done

- **One bullet exists only in the proposal that was not accepted** and has no equivalent in
  the accepted version. It was judged the strongest single line in any of the three. Moving
  it across is a hand edit against the accepted version, not a regeneration.
- Two passages in the accepted version were put to the author and deliberately left alone:
  a pair presenting a failure alongside the control built to prevent its recurrence, and a
  line stating an age at a promotion. Both are choices to confirm, not defects to fix.

#### The attribution finding closes itself

The superseded baseline was the one render reporting misfiled facts. The accepted version is
clean under `npm run check:attribution`, as were all eight pending proposals. So the two
misfiled facts were a property of that render's grouping rather than of the record, and
accepting a clean render retires the question rather than leaving it open.

---

### [2026-09-11] The two hand edits land as version 3, and a hand edit has no route

`english_resume` is at version 3. Version 2 is unchanged and still readable; the two edits the
previous entry carried forward are applied, and both were decided by reading rather than by
measuring.

**The transplanted bullet is half of what was carried forward.** The line judged strongest in
any of the three finalists exists only in a proposal that was not accepted, and its fact carries
two clauses. The accepted version already renders the second of them, on a neighbouring bullet
whose own fact overlaps it. Pasting the line in as it stood would have said the same thing twice
within two bullets, so only the clause the accepted version never says was inserted, as a bullet
of its own directly after the one that carries the other clause. Citing the one fact behind it is
correct: the block renders part of that claim, and no other fact is involved.

**Age at promotion comes off the English résumé.** The line stating it was left alone for the
author to confirm and has been cut down to the progression and its span. Age on an English
résumé is off-convention where that document is read, invites a bias the render has no reason to
invite, and the span the bullet already states carries the trajectory without it. The 履歴書 carries date of
birth by construction and is the document where that belongs — the two renders having different
conventions is the reason they are different renders. The fact stops being cited by that block,
because the block no longer renders its claim.

**The pair presenting a failure alongside its control stays exactly as it is.** The admission is
only legible as a strength because the control follows it immediately and quantifies what it
bought. Shortening the failure to make the control carry more weight would leave the control
measuring something the reader can no longer see.

#### What the edits cost, measured

31 / 192 / 35% before, 32 / 187 / 31% after. Both edits removed digits: the age was one, and the
transplanted bullet spells its interval out the way the rest of the register spells small numbers
out. The share carrying a number is a digit test and always has been, so it reads the loss
correctly and there is nothing to fix in the test. Writing the new bullet with a numeral to hold
the percentage up would be gaming an instrument, and the cause of the shortfall against the hand
document's 57% is unchanged and recorded: the facts behind these bullets carry no numbers.

#### A hand edit has no route, and that is now visible

Version 3 was written with SQL, the way the restore drill reaches the database, because there is
no endpoint that edits a version. `POST /api/proposals/:id/accept` is the only writer of
`render_versions`, and it needs a proposal. This is the first time the record needed a change
that no generation produced, and the shape of the answer is already in the schema — restoring
creates a new version rather than erasing one, and so did this. A manual-edit route is a real
gap rather than a chore, but it is not M1's: the two edits owed are applied, and the next one
would be the third occasion, not the first.

Both instruments were run against the edited content before it was written and both pass:
attribution clean at 135 fact references across 58 blocks, four employer groups resolved.

---

### [2026-09-11] The 履歴書 register is written, Japanese diffing lands, and `buildable` flips

- **Decision:** `RENDER_DEFINITIONS.rirekisho.register` is written, `diffRenders` takes
  `language: "en" | "ja"` and segments Japanese with BudouX, and
  `RENDER_DEFINITIONS.rirekisho.buildable` is **`true`**. One commit, as the 2026-09-09 entry
  said it had to be.
- **Reason:** both things that entry refused the flip for are gone. The register is not empty,
  so the first press of the button is not a generation spent on nothing; and
  `GET /api/proposals/:id/diff` now passes `RENDER_LANGUAGE[kind]` instead of the literal
  `"en"`, so a Japanese proposal is reviewed with phrase tokens rather than English word rules.

#### The register refuses to write a 志望動機, and says so

The cell is headed 志望動機・特技・アピールポイントなど, and the record answers two of those
three headings. It holds no job posting, no company and no role being applied for — nothing a
motivation could be *for*. A model told to write one anyway would invent the target, which is
the single thing that cell must not contain, and it would do it in the register's own confident
voice.

So the register writes 特技 and アピールポイント from the facts and stops. The omission travels
back to the author as a warning on the generation response, beside the unexplained-gap warnings
and through the same channel: `MOTIVATION_NOTICE`, unconditional, listed after any gap so that a
finding about *this* record is read first. A silent half-answer would read as a model that
forgot its instruction.

**The cell is bounded at about 300 characters over two or three paragraphs.** A judgement, like
`GAP_MONTHS`: the prose rows carry no fixed height, so the cell grows to fit and the form is two
pages with no explicit page break. A long cell does not overflow — it pushes the layout apart.

#### BudouX enters through `Parser`, not through the convenience loader

`loadDefaultJapaneseParser()` returns an `HTMLProcessingParser`, whose module statically imports
a DOM implementation for a capability nothing here uses. `new Parser(jaModel)` is the same
segmenter — verified to produce identical output on the same input — without that edge of the
import graph. Confirmed rather than assumed: a `wrangler deploy --dry-run` bundle contains no
`linkedom`, no `DOMParser` and no `HTMLProcessingParser`.

**A correction to the 2026-08-12 entry, which called BudouX dependency-free.** That is true of
the segmenter and no longer true of the published package: `budoux@0.9.1` declares three runtime
dependencies, all of them for the CLI and the HTML processor. The original claim is why the
entry point matters rather than why it does not.

The wrapper lives at `src/segment/`, where `docs/03` §3 already put it. Its whole contract is
that the pieces concatenate back to the input, the same contract `tokenize` holds for English —
a segmenter that dropped or normalised a character would quietly rewrite the document on the
review screen. Asserted in both directions on both texts.

#### Two smaller things the flip exposed

**The prompt's language instruction was garbled** — it read "Use the call it "English" register
throughout", which survived because English was the only answer any buildable render could
produce. It now reads "Write the document in Japanese." for a Japanese render, and a test asserts
both. The same file's education line has its own entry (2026-09-06) for the same reason: this is
hand-formatted prompt text, and nothing but an assertion on the text can see it.

**`profiles.desired_role_note` reaches `RenderSpec` and the prompt**, which is what 本人希望欄 is
seeded from. It is printed only when the author has written one — four of the five renders have
no cell to put a preference in — and the register writes it with no `factIds`, because a
preference the author typed is not a fact drawn from the record. Where none is written, the cell
is 貴社規定に従います。, which is the conventional answer rather than an empty cell.

#### What the flip exposed on the review screen

Making a second render generable turned three things from unreachable into wrong, all of them
invisible while the English résumé was the only document that could produce a proposal.

- **The review screen was titled `Résumé (English)` in literal text**, and would have put that
  heading over a 履歴書. It now reads `RENDER_TITLE[proposal.renderKind]`, as does the footer
  line that says what accepting replaces.
- **`warnings` on the proposal response was `[] as string[]`** — a declared field that was always
  empty. The gap warnings existed and reached the 202 from
  `POST /api/renders/:kind/generate`, which is a response the author may never see; the screen
  where the decision is actually taken had nothing. Both responses now call
  `rirekishoWarnings`, one definition so the two cannot drift, and the review screen renders them
  above the line about restorable versions.

That second one is the more interesting failure: the warning was built, tested and correct, and
still could not reach a human. A finding that arrives only on a response nobody reads is not an
advisory, it is a comment.

#### What was not done

- **No generation has been spent.** The path is open and unpressed; the register's first real
  output is unread, and what it produces is the next thing to look at.
- The 写真 cell still ships empty, and the 連絡先 ふりがな row still prints a bare label. Both
  are recorded in `docs/04` §4 and both need the template regenerated on the author's machine.

---

### [2026-09-11] The first 履歴書 generation, and the one rule the register was missing

The button was pressed. The proposal is pending, unaccepted, and correct in every way the
register asked for except one it did not think to ask.

**What held.** Two sections and no third, both keys as `PROSE_SECTION_KEYS` fixes them, every
block a paragraph. です・ます体 throughout, in the humble register the document is read in. No
志望動機, no company named, no 貴社 in the motivation cell. 本人希望欄 came back as
`貴社規定に従います。` exactly, with no `factIds` — the conventional answer for an author who
has stated no preference, which is what the record holds. Heavily quantified: eight figures
across three paragraphs, every one of them traceable. `npm run check:attribution --proposal`
reports clean at 13 fact references across 4 blocks, and 0 employer groups, which is the right
answer rather than a missing one — a 履歴書's prose cells carry no employer headings to resolve.
Both warnings reached the response, and the gap warning found a real 3-month gap in the record.

**What failed, and it is the register's fault rather than the model's.** The third paragraph
lists the certification count, the test score and the graduation year — and all three of those
tables print in full a few centimetres above the cell, on the same page. The register forbade
restating the 職歴 table and said nothing about 学歴 or 免許・資格, so the model obeyed the rule
it was given. That paragraph is also the whole of the length overrun: the cell runs 348
characters against a stated bound of about 300, and the two paragraphs that are not duplication
come to 218.

The rule is now stated for all three tables, with the reason — a paragraph that recites what the
form already prints spends the one free cell on the page saying nothing. A qualification may be
named where the point is what it lets the author *do*.

**The register was changed; the proposal was not regenerated.** Seeing the fix take effect costs
another generation, and that is the author's call to make, not a correctness question. The
pending proposal stands as the first evidence that the path works end to end.

Cost: 17,337 input tokens, 3,804 cache-creation, 740 output. Well under the estimate the résumé
set, because a 履歴書 asks a model for two paragraphs rather than a document.

---

### [2026-09-11] The first 履歴書 exists, and the duplicated paragraph came off by hand

`rirekisho` is at version 2 and `GET /api/renders/rirekisho/download` returns a filled `.docx`.
That is the whole path — record to accepted version to document — closed for a second render
kind, and the first one that is Japanese.

Version 1 is the generation exactly as it arrived. Version 2 is that minus its third paragraph,
the one reciting the certification count, the test score and the graduation year that the
免許・資格 and 学歴 tables already print on the same page. The register was corrected earlier
today; correcting the *document* is a hand edit, because a register fix does not reach a
proposal that has already been generated and regenerating to remove a paragraph would spend a
generation to do what deleting it does.

The cell now runs 218 characters over two paragraphs — the through-line, then one piece of
evidence — against the register's bound of about 300. `npm run check:attribution --json` reports
clean at 8 fact references across 3 blocks.

**The rendered document was verified, not assumed.** Five tables, no unconsumed placeholder
anywhere in `document.xml`, and both prose cells filled. The 写真 cell is empty, which is the
known gap `docs/04` §4 records rather than a fault in this render.

#### The second hand edit against a render, and the same missing route

This is the second time in one day that the right change to a stored version was a hand edit
with no endpoint behind it — the résumé this morning, the 履歴書 this afternoon. The first time
it was a one-off; twice in a day with two different causes is a pattern, and the causes are
different in an instructive way. The résumé's edit moved content the generator had not produced.
This one removed content a corrected register would no longer produce. Neither is a regeneration
and neither is recoverable through the API.

`POST /api/proposals/:id/accept` remains the only writer of `render_versions`. A manual-edit
route is now the clearest gap in the product rather than a speculative one.

### [2026-09-11] A hand edit gets a route, and `render_versions` gets a second writer

`POST /api/renders/:kind/versions` writes a version the author typed. Two hand edits in one day,
with two different causes and neither recoverable through the API, is what turned this from a
chore into `docs/02` S16 — and the honest reading of the second one was that the next edit would
be the third occasion, not the first.

**The edit APPENDS, and that is the whole shape of it.** A new version, `origin: "edited"`,
`source_version_id` pointing at the one it was made from. The version edited stays readable and
downloadable beside the one it produced, which is what makes this a route rather than a way of
losing a document quietly. The schema already held this shape: `restored_from_version_id` has
been sitting in `render_versions` since the initial migration, unread by any code, because
restore is specced at M2 and unbuilt.

**So "accept is the only writer" was never an invariant — it was an unbuilt feature.** Restore
is a second writer by design (S14), and it appends for the same reason. Discovering that is what
settled the shape: an edit and a restore are the same row written two ways — content from a
payload or content from an older version — and giving each its own column would have left every
reader checking two nullable fields to answer one question. 0007 renames the dead column to
`source_version_id` and adds `origin` — `accepted` · `restored` · `edited`. The rename was free
exactly once, because the column held no data, and it will never be free again. Restore is now a
handler rather than a migration.

**It does not go through the diff gate.** The gate reviews a *model's* work; showing the author
the sentence they just typed is ceremony, and it would put an edit into `render_proposals`, which
is the table for things a generation produced. The version history is where an edit is read back.

#### Enforcement point 4, and the part that cannot be enforced

A hand-typed block is the one way into a render that neither of generation's two filters sees.
Private facts are filtered out of the model's input; Generated facts are excluded at render time;
a sentence the author types passes both without being looked at.

What it CITES is checked, and refused: a fact the record does not hold, one that is Private, one
that is Generated-provenance, one not yet accepted. Four mechanical refusals, ids and reasons in
the message and never a claim.

What it SAYS is not checked, and the route does not pretend to. There is no way to know what a
typed sentence discloses, and a check that looked like one would be read as a guarantee it is
not. The author is the discloser. That is the boundary, stated rather than papered over.

The attribution instrument's other three findings — unfiled, misfiled, unresolved heading — come
back as **warnings on the 201**, not refusals. They are judgements about headings, and an author
restructuring a section by hand may be right where the checker is wrong; refusing on them would
block the edit this route exists to serve. The 2026-09-11 complaint about warnings nobody reads
does not bite yet: the only caller is a human making a deliberate call who reads the response.
The day a screen calls this route, that stops being true and the warnings need somewhere to land.

#### Four refusals that each stop a silent loss

- **A proposal is waiting** → `409`, naming it. A proposal generated against the version being
  edited would still be accepted afterwards, and its accept would discard the edit without
  saying so. The author decides it first; deciding it for them is not this route's call.
- **The base version is no longer current** → `409`. The author is looking at a document that
  moved underneath them, and merging is not something this route knows how to do.
- **The edit empties the document** → `422`, the same rule `parseRenderContent` already enforces
  on a generation. The tool does not produce an empty document and does not accept one.
- **The edit changes nothing** → `409`. A version identical to its predecessor is noise in a
  history that can never be cleaned up.

**Staleness is deliberately untouched.** `stale_since_fact_count` is what an accept sets and what
`newFactsSince` is measured against. An edit consumes no facts, so a render stale before an edit
is still stale after it — resetting the counter would report a document as current because the
author fixed a sentence in it. Asserted by test.

#### Block ids, and why an edit is not a JSON parse

The diff addresses blocks by id, so an edit that renumbered every block would make the next
proposal read as a total rewrite of a document nobody rewrote. An id the previous version carried
is kept — a reworded bullet is the same bullet — and anything else is minted server-side above
every id the document already uses, so a new block cannot land on the id of one the same edit
deleted. The client does not choose ids, which is the rule generation already follows. Two blocks
claiming one previous id is refused rather than repaired: whichever the diff matched, it would
report the other wrongly, and no client can recover from that.

#### What an edit does not survive, and why that is the right answer

The next generation reads facts and a register. It will re-produce the paragraph the author
deleted and lose the bullet the author inserted. That is the brief's own third complaint —
*"updates are wholesale rewrites rather than reviewable diffs, so prior hand-tuning is lost each
pass"* — reappearing inside the tool built to remove it.

It is accepted, with the difference that matters: the loss is now **reviewable** rather than
silent. The diff gate puts the edit and its replacement side by side before anything is written.
Carrying an edit forward would mean re-applying the author's prose over content it no longer
fits, which is the version of this that would be quietly wrong. Both real edits also point at
their own correct fix — one at the register, one at a fact — and that is the loop that should
close, not a merge algorithm.

#### One thing the design session did not surface

Nothing returned a stored version's content as JSON. `download` assembles a `.docx` or Markdown,
and neither can be edited and sent back; `/api/export` carries the rows but is the whole record.
An edit route that sends the whole document therefore needs something that hands the whole
document out, so `GET /api/renders/:kind/versions/:id` lands with it — the structure itself, block
ids included, addressed by id because a version never stops being readable. It is also the read
the M2 versions list will want.

**No UI.** The screen an edit belongs on is the version history (S14, `docs/03` §477 item 7),
which does not exist, and a textarea over `RenderContent` built now is a surface that screen would
have to absorb. The author has been driving these edits from outside the app already; a route that
validates, versions and records provenance is the whole improvement over SQL, and it is available
the moment it lands.

Suite: 261 tests across 19 files, green. Ten of them are this route.

---

### [2026-09-12] Restore gets a screen first, and a restored version is re-checked before it becomes current

The edit route shipped without a screen on 2026-09-11 and the argument was sound at the time. The
screen it belonged on did not exist, and a textarea built in a hurry would have been something that
screen had to absorb later. That argument does not survive being made twice. Restore is the second
writer to arrive with nowhere to be read, and a version history that exists only as curl output is
the database with extra validation in front of it.

So this one goes the other way. `docs/10` Screen 5 was written before any code, and the route, the
list endpoint and the screen land together.

#### Two refusals, not four

The edit route refuses on four conditions. Only one transfers unchanged. A proposal waiting against
the render still blocks, for the same reason it blocks an edit, because accepting that proposal
afterwards would discard the restore without saying so.

The other three do not survive contact. "The base version is no longer current" is meaningless when
the whole operation targets a version that is deliberately not current. "The edit empties the
document" cannot happen, because the content passed that check when it was accepted. "Changes
nothing" survives only in a different shape, as a refusal to restore the version that is already
current. Reimplementing all four for symmetry would have produced two checks that can never fire
and one that reads backwards.

#### A restored version is re-validated, and that turned up a hole

`version-edit.ts` refuses a hand edit that cites a fact the record does not hold, has not accepted,
or that carries Private disclosure or Generated provenance. Restore now runs the same check and
refuses on a finding with a `422` naming the ids.

The reason is that a version is a snapshot of what could be rendered in August, and a fact can be
set Private in September. Restoring that version makes its content current again. `CLAUDE.md`
states the block sits at render time rather than review time, and the moment the author chooses what
the document is now is exactly render time. A restore that quietly reinstates a Private claim is
the failure this rule exists to prevent.

This can leave the author with no way forward except changing the fact back or picking a different
version, and that dead end is correct. The alternative is a route whose purpose is to put a
withheld claim into the live document.

**The check also exposed something that is not this work.** `GET /api/renders/:kind/download`
accepts `?versionId=` and serves any stored version without re-checking its facts. A version citing
a fact that has since been set Private is downloadable today. That is a real gap and it gets its own
issue rather than being fixed quietly inside a feature.

#### Staleness moves, and the edit route's reasoning is why

An edit does not touch `stale_since_fact_count`, because an edit consumes no facts. A restore is the
opposite case and gets the opposite answer. It moves the document's content back to a version
generated from a smaller record, and the staleness number describes the content rather than the act
that produced it. A render that was current before a restore is usually stale after one, and saying
so is the honest reading.

That needs the restored version's era, which nothing stored. Migration 0008 adds `fact_count_at` to
`render_versions`, written by accept, edit and restore alike, holding the accepted-fact count at the
moment the row was created. Accept already computes that number to set `stale_since_fact_count`.

Rows created before 0008 get a one-time backfill in the migration itself, counting facts whose
`resolved_at` falls at or before the version's `accepted_at`. **That derivation is approximate** and
worth stating plainly. A fact accepted and later returned to candidate, or one whose `resolved_at`
is null, will not be counted the way it was counted on the day. Deriving at read time instead would
carry the same inexactness forever and force every reader to handle a null. Writing it back lazily
would put a write on a read path, in a table whose rows are supposed to be immutable. One `UPDATE`
over a handful of rows, recorded here, is the cheapest honest answer.

#### The comparison is not a proposal

Restore commits from behind a read-only diff, never from a button on a history row. Screen 2 already
puts two documents side by side, and reusing it costs one endpoint and no schema. The current
version reads as the left column so the diff reports what the commit will change, rather than what
it will undo.

`GET /api/renders/:kind/diff?from=&to=` addresses versions and nothing else. Letting `to` name a
dismissed proposal would make one handler guess what an id is, and a `404` would then mean three
different things. Proposals keep their own diff route, which already exists and already works.

Nothing about this preview writes to `render_proposals`. That table holds what a generation
produced, and putting a restore in it would make a history that can never be cleaned up claim a
model wrote something the author picked.

#### Two endpoints for the history, not one merged payload

`GET /api/renders/:kind/versions` returns versions. Dismissed proposals come from the proposals
route. The screen interleaves them, because `docs/03` §477 item 7 wants both visible and visibly
distinct, but a merged payload would hand every consumer a discriminated union to unpack before it
could answer which row is current. The merge belongs in the one place that needs it.

#### The 履歴書 restores less than it appears to

A 履歴書 version stores two prose blocks. The three tables are filled from the record at download
time, so restoring a 履歴書 version restores the summary text and leaves the tables reading as they
do today. Refusing restore for that kind would be wrong, since the prose is exactly what both real
hand edits changed. Shipping it silently would be worse. Screen 5 says so in one line on the
`rirekisho` history, and that line is a requirement rather than copy.

#### Still undecided, and named rather than assumed

The edit route returns attribution warnings on its `201` for unfiled facts, misfiled facts and
unresolved headings. The 2026-09-11 entry said those warnings need somewhere to land the day a
screen calls the route. Screen 5 carries no editor, so that day has not arrived and the question
stays open. It is postponed, not answered.

Written before the build, which is the reverse of the previous entry and the reason this one exists.

---

### [2026-09-12] A restored version carries the era of its content, superseding the entry above

The entry above says `fact_count_at` holds the accepted-fact count at the moment the row was
created, written the same way by accept, edit and restore. That is right for accept and edit and
wrong for restore, and it was found by asking what happens on the second restore.

Restoring v3, where v3 is itself a restore of v1, would write today's count onto the new row while
setting `stale_since_fact_count` from v3. The two numbers then disagree about the same document.
Worse, a restore of that new row later would read its creation date as the content's era and report
a document generated from the three-fact record as current with a four-fact one. Staleness that
moves on the first restore and stops moving on the second is not a rule anyone can hold in their
head.

**A restored row now inherits the target's `fact_count_at`.** The column describes the content, and
a restore copies content forward unchanged, so the era comes with it. `stale_since_fact_count` is
then the new row's own `fact_count_at` in every case, which is what the previous entry was reaching
for and did not have the column to say.

Accept and edit are untouched. Both create content that did not exist before, so for them the
creation-time count and the content's era are the same number.

The general form, worth keeping: `fact_count_at` answers "what did the record look like when this
text was written", not "when was this row inserted". Restore is the only writer for which those
differ, and it is the reason the column exists.

---

### [2026-09-12] A download obeys today's record, and refuses with the ids rather than a bare no

The gap the entry above named as not-that-work is closed. `GET /api/renders/:kind/download` ran the
citation check on nothing. It read `render_versions.content` and handed it to the builder, so a
version accepted in August citing a fact set Private in September produced a file with the withheld
claim in it.

Download is render time, and it is the last render time there is. A stored version is a snapshot of
what could be rendered when it was accepted, not a standing permission to keep rendering it. The
check now runs before the 履歴書 branch, so the form path is held to it too.

**It refuses with `409` and names the fact ids.** Three shapes were considered.

Omitting the offending block was rejected. The file would still download, but it would no longer be
the document the author reviewed and would no longer match what is stored, with nothing in it saying
a block came off. A quiet difference between the version and its file is worse than a loud refusal.

A bare refusal was rejected for the opposite reason. A document the author accepted becoming
permanently unreachable, with no way to see why, is a dead end with no exit. Naming the ids and
reasons gives one: the hand-edit route lifts the block and produces a version that downloads, and
the version that cited the fact stays stored and stays refused, which is correct.

`409` rather than the restore route's `422` is deliberate. Restore submits content to be made
current, and the content is what fails validation. A download submits nothing; it asks for a file
that the record's current state will not allow. The status codes say which of those happened.

Ids and reasons, never claim text, as everywhere else this refusal is worded.

---

### [2026-09-12] The dismissed half of the history gets a listing route

`GET /api/proposals?kind=` exists because the entry above split the history into two payloads and
left one of them with nowhere to come from. Versions had a listing route; dismissed proposals had
only the per-proposal route and the pending-proposal lookup inside the render row. Screen 5
interleaves both, so the half with no listing was the half that could not be drawn.

It is a filter on a collection rather than a new resource, which is why it reads as a query
parameter on `/api/proposals` and not as `/api/renders/:kind/proposals`. A proposal belongs to the
author and names its render; it is not nested under one.

Recorded here rather than left in `docs/07` alone because it is the reason the versions payload is
versions-only, and that shape was argued in the entry above without this half of it being written
down.

---

---

### [2026-09-12] A mono identifier is a second type role, because uppercase destroys a fact id

Found by looking at the download refusal in a browser rather than by a test. The dialog named the
fact as `FCT_9KQXZM4TBNRJW2LD`. The fact is `fct_9kQxZm4TbNrJw2Ld`.

`Mono` carries `uppercase`, and correctly: §2 of the design system names the role "Mono label
(uppercase)", and `EDITED BY HAND` and `DISMISSED · not a version` are what it was built for. Fact
ids are case-sensitive. Rendering one through a role that is uppercase by definition displays a
string that exists nowhere in the record, and the author reads these off a refusal precisely so they
can go find the fact. The refusal names ids in order to be actionable, and the presentation was
quietly making them unusable.

**The fix is a second role, not a weakened first one.** `MonoId` preserves case, drops the
letter-spacing, and sits at the body size around it rather than the 9.5px label size, because an id
here is read and copied rather than scanned. It carries `select-all` so one click takes the whole id
instead of a word of it. `Mono` is unchanged and still uppercase; adding a `caseSensitive` prop to it
would have left the wrong thing as the default, and every future id would have had to remember to
pass it.

Two call sites, both citation refusals: the download dialog and the restore refusal on Screen 5. The
restore one shipped this way with #16 and was wrong from the start; no test caught it, because a
test asserts the id is in `details.facts` and never asks what the screen does with it. That is the
general lesson worth keeping — an HTTP-level assertion cannot see a CSS transform, and this class of
defect is only ever found by looking.

No new token. The identifier role reuses the existing 11px body size, which is also what the prose
around it is set in, so the id sits on the line correctly instead of sinking below it.

---

### [2026-09-12] S16 gets a screen, and the warnings postponed twice finally have somewhere to land

The hand-edit route landed on 2026-09-11 and nothing called it. Screen 5 was specified the next day
with the rule "No editor here", and gave two reasons: the editing surface had no specification, and
a textarea on a read destination would have nowhere to put the warnings the route returns on its
`201`. Both were right, and both were answers to "not on this screen" rather than to "where".

Screen 6 is where. It is a **focused task with no sidebar**, on the same grounds as fact review and
diff review: there is unsaved work on it, and a nav row that discards that work on a click is the
failure mode. It always edits the CURRENT version, because the route refuses anything else, so the
screen never asks which version it is editing and `Edit` appears only on the current row of the
history. A control that would be refused is not offered.

**The saved state is the whole reason it is a screen.** `editWarnings` runs after the write, so its
findings cannot sit beside the draft the way a validation message would. With no warnings the work
is done and there is nothing to say, so the screen leaves for the version history, where the new
version is at the top marked `Current`. With warnings it stays and replaces the editor with a panel
that states them. The version is already saved and nothing on that panel can undo it: it informs,
it does not ask. That asymmetry is deliberate. A confirmation with nothing to confirm is ceremony,
and the only thing that ever justifies keeping the author here is something they have not read yet.

Four scope decisions, each of which could have gone the other way:

**Citations are removed, never added.** Removal had to exist: a version citing a fact that has since
gone Private is refused on download and on restore, and Screen 5 already told the author to "edit
the block out into a new version" on a surface that did not exist. Adding is a fact picker, which
S16 does not ask for and which an empty `factIds` list makes unnecessary, since empty is legal by
construction for headings, scaffolding and rows copied from an entity table. So a hand-typed block
cites nothing. That reads as a gap against S6 and is not one: the sentence is the author's, not a
fact's, and attaching a fact to it would claim evidence that the author did not draw it from.

**A block does not move between sections.** Within a section it moves freely. Across one it would
change which employer heading it sits under, and therefore what the document claims about whose
work it was. Deleting it and typing it where it belongs is one action longer and says what happened.

**Section headings are editable; section keys are not shown.** The key is how the builder finds a
section, `PROSE_SECTION_KEYS` being the sharpest case, and an author cannot be asked to preserve a
value they are never shown.

**A section emptied of blocks is legal and says so.** Both builders skip a section with no blocks,
so emptying one drops it from the output while keeping the heading for a later edit to refill. The
panel states that where it happens, because a heading with nothing under it otherwise reads as
something broken rather than as something chosen.

The client imports `sameContent` from `src/render/edit.ts` to decide whether `Save` is enabled,
rather than writing a second comparison. "That edit changes nothing" is a refusal the server issues,
and two implementations of it would eventually disagree about a trimmed space.

What is still open is unchanged by this: the editor is reachable only from Screen 5, and Screen 3's
Documents row still offers no route to it. That is a wayfinding gap, not a missing capability.

---

### [2026-09-12] A refusal names one id once

The `422` in the editor was verified in a browser and read: "fct_0PeEhGWW2BvUtV0l is Private and
never reaches a document. fct_0PeEhGWW2BvUtV0l is Private." The server's sentence names the fact,
and the list under it named the same fact again.

It is only a duplication in the single-fact case. From two facts up the message names the first plus
"(and N others)", and the list becomes the only place the rest are said. So the rule is: render the
list from two facts, and nothing at one.

It was already known on the download dialog and left unfixed, and it would have shipped a third time
here. Three surfaces state this refusal now: the download dialog, the restore footer on Screen 5 and
the editor. The rule went into `WithheldFacts` in `download-button.tsx`, beside the `CITATION_PROBLEM`
vocabulary it reads, and all three call it. Leaving the new screen right and the two old ones wrong
would have been a worse outcome than either fixing all three or fixing none.

---

### [2026-09-12] 職務経歴書 becomes buildable, 逆編年体, with its bullet bound taken from the author's own document

S10 was the largest remaining MUST and the whole of it sat in one file. `shokumu_keirekisho` was
`buildable: false` with an empty register and a `null` chronology, and every surface around it was
already total over `RenderKind`: download, diff, restore, hand edit, attribution, the overview row.
Nothing needed a migration and nothing needed a new docx path, because the entry of 2026-08-20
already put the 職務経歴書 on the programmatic `docx` builder the English résumé uses.

**逆編年体.** The entry of 2026-09-10 left `chronology` null because "a 職務経歴書 is written 編年体
or 逆編年体 and nothing in this project has chosen". The author's own 職務経歴書 is written
newest-first, and that settles it: a document whose job is to be read against a career that is still
moving leads with where the career is now. The 履歴書 stays the ascending one. Its 学歴・職歴 table is
a chronology and this document is an argument, which is exactly the distinction `inDocumentOrder`
exists to serve: one record, two Japanese renders, opposite directions.

**The section structure is fixed by two instruments, not by taste.** `npm run measure` and
`npm run check:attribution` both read the section keyed `experience`, and both treat a `paragraph`
block as opening an employer group with every `row` and `bullet` after it belonging to that group.
So this render writes its 職務経歴 under the key `experience` too, and the register states the rule
plainly: exactly one `paragraph` per employer, the heading, and everything else `row` or `bullet`.
A プロジェクト line written as a paragraph would split one employer into several groups, and the
bullets under the second heading would stop being checked against an employer the heading does not
name. The check would not fail. It would report `unresolved-heading` and go quiet about the facts,
which is the failure mode the attribution module's own header calls the one a checker must not have.

This is not a new rule. It is the rule the English résumé's experience section already follows. What
this render adds is `row` blocks inside the group, which is what `row` already means: data copied
from an entity table rather than written from a claim. 事業内容, 資本金・従業員数 and the プロジェクト
lines are all copied. The one exception is 技術スタック, which is assembled from the facts under that
employer and therefore carries `factIds`, so the attribution check covers it.

**The bullet bound is 120 characters, and the shape is 21 / 65 / 76%.** Measured from the author's
hand-maintained 職務経歴書 the way the résumé's 30 / 191 / 57% target was measured: 21 outcome
bullets, mean 65 characters, longest 108, and about three quarters carrying a number. 120 sits just
above the observed longest and is about half the English bound, which is right, because Japanese
says in one character roughly what English says in two. The entry of 2026-09-08 is what made the
number a bound rather than a mean: a mean is not something a model can check while writing and a
per-item ceiling is, so bound the item and state the aggregate as shape.

**`over 250` reads 0 for this render by construction** and is not a fault in the instrument. The
threshold was fixed so that readings either side of a register change stay comparable, and moving it
for a Japanese document would make every recorded résumé figure incomparable with the next one. The
figure to read here is `longest`, against 120.

**Two registers now contradict each other on purpose, and each says so.** A driving licence belongs
in 保有資格 and is refused by the English résumé's certifications rule. 学歴 keeps a vocational
programme that the résumé's level selector drops. Both registers state their rule in the positive
rather than leaving the divergence to be discovered by comparing outputs.

What is deliberately not done here is the provider bake-off the entry of 2026-08-15 promised for
this moment: generate from identical facts on three models and compare against the hand-produced
document. That is an experiment against a built render, and the render is what this entry builds.

---

### [2026-09-12] 資本金 is converted before the prompt, because the alternative is asking a model to divide

`employers.capital_yen` and `employers.headcount` have been in the schema since it was first drawn
(2026-08-12, which put them there for this render) and were read by nothing for a month. They were
not on `RenderSpec`, so no register could have printed them however it was written, and S10's
acceptance criterion naming them was unmeetable.

The record stores yen and the document writes 万円. Handing the model the yen figure and a register
saying "write it in 万円" would be asking it to divide, on the one number in the document a reader
can look up, against a prompt rule that already forbids introducing a total the facts do not state.
So `capitalInJapanese` does the arithmetic in `src/model/generate.ts`, the prompt carries both forms,
and the register's instruction is to copy the string and never convert the figure. A pure function
with a test, in place of an instruction and a hope.

A figure that does not divide evenly into 万 is written out in full yen rather than rounded.
Rounding a published capital figure is a misstatement of a number rather than a formatting choice.

**An absent figure prints nothing at all**, not "not recorded". A private company genuinely may not
publish either number, and a labelled absence on a line about company scale is an invitation to
supply one.

This is the shape of defect `tests/prompt.test.ts` was opened for: a field that passes the type check
all the way to the payload and never reaches the model, because the prompt's lines are
hand-formatted. The test added with this entry asserts the values reach the prompt text.

---

### [2026-09-12] The prompt's dated lists are labelled by position, because a direction was false for one render

The generation prompt labelled its lists "Employers, most recent first", "Education, oldest first"
and "Certifications, most recently awarded first". Every one of those labels was already wrong for
one render or the other: `collectRenderInputs` applies `inDocumentOrder` before the spec is built, so
the same education list arrives oldest-first for the 履歴書 and newest-first for the résumé under a
label that says oldest.

It had been latent because all three registers say to take the order the list gives, so the labels
were at best redundant. A third render, reading in a third combination, is what made a standing
contradiction in the prompt worth removing rather than noting. The labels now name the position,
"in the order this document lists them", which is true for every kind and agrees with the registers.

It changes the résumé's prompt and therefore its output slightly. That is the cost of removing a
false statement from a prompt, and it is worth paying once rather than adding a fourth reading of it.

---

### [2026-09-12] The 職務経歴書 is dated and right-aligned, and the English résumé is deliberately neither

A Japanese application document carries 作成日 at the top right, above 氏名, and one submitted undated
reads as a draft. The author's own 職務経歴書 is headed with its date. S10's acceptance is that the
format "reads as native rather than translated", and a missing 作成日 is exactly the kind of thing a
Japanese reader notices without being able to say why.

So the date and the right alignment travel together as one convention in
`src/render/identity.ts`, in a map total over `RenderKind` alongside the header fields, and the
answer is yes for the 職務経歴書 and no for everything else. The English résumé is undated on
purpose, because it is read months after it is written and a date on it only makes it look stale.
The 履歴書 is dated but stamps its own date into a template cell, so it takes nothing from here. The
career stories are read on screen and are not documents to submit.

**Stamped at download, in Tokyo, never stored**, on the same argument as the identity block and the
履歴書's submission date. A submission date is not a claim about a career, and storing one would make
every accepted version go stale on the day after it was accepted, with a regeneration as the remedy
and nothing to review in it.

Both download formats read it from one function, so the `.docx` and the `.md` of a single version
cannot disagree about when it was submitted. That is the argument `markdown.ts` already makes about
the identity block, applied to the second thing the renderer writes rather than the model.

---

### [2026-09-12] The attribution checker gained a fourth invariant, because a copied row can be wrong in a way no fact id shows

The first 職務経歴書 was generated today. `check:attribution` reported clean, and the document was
not. Three of its four employers carried a 事業内容 row while every employer's `business_description`
was empty, which the register forbids in as many words: "Omit the row entirely when the list gives
none."

The rows were not invented. Each carried that employer's `industry`, a value the record really does
hold and one the prompt writes into the heading line, and the single employer with no industry
recorded was the single employer whose row was correctly omitted. Three of three, and zero of one.
So the model did not make something up. It reached for the nearest plausible value in what it had
been handed and put it in the wrong field.

That is worth an instrument rather than a firmer instruction, and worth one more than invention
would be. A copied row carries no fact ids by design, so the first three invariants were never going
to see it: a checker that follows fact ids is blind to exactly the blocks nobody attributed. The
result looks sourced, reads as fact, and is not what the document says it is. An instruction had
already asked for this and been ignored once, which is the whole argument for checking instead of
asking again.

`uncited-copy` therefore checks the four labels the register copies rather than composes, 事業内容,
資本金, 従業員数 and プロジェクト, against the entity lists they are copied from. 技術スタック is
excluded on purpose: it is the one row assembled from facts, it carries fact ids, and the first three
invariants already cover it.

The comparison is equality, with the two departures the register itself writes in. 従業員数 is
recorded as a number and written with 名 after it, and a プロジェクト row may carry the summary the
list gives after the name. Nothing looser: a rule that accepted any substring would
have passed a two-word industry label sitting inside a longer description, which is the exact fault
this was built for.

The yen is converted before the comparison and never inside it. `capitalInJapanese` moved to
`src/render/yen.ts` so that the generator, the hand-edit path and the instrument all reach one
definition, and the module that compares strings goes on only comparing strings.

The finding names the label and never the value. A register label is the register's word rather than
the author's, so it can be printed where the row's text cannot, on the same rule that keeps bullets
and fact claims out of every other finding.

---

### [2026-09-12] An empty render is a refusal, not a clean run

Checking the second generation while it was still running printed "clean" and exited 0 against
`{"sections":[]}`. A proposal row exists from the moment a generation starts and its content stays
empty until the model answers, so `--latest` will reach one in that state as a matter of course.

The denominators were on screen and read zero, which is the module's own answer to this: a report of
nothing against nothing is not a pass. It was not enough. The verdict line said clean and the exit
status agreed, and an exit status is the half a script reads. `measure` had refused an empty document
from the start; the checker now refuses one on the same terms and says that a generation may still be
running, because that is what it usually means.

---

### [2026-09-12] An employer's name follows the document's language, and did not

The first 職務経歴書 headed all four employers with their Latin names, above and among a page of
Japanese, while the record held a 株式会社… name for every one of them. `collectRenderInputs` read
`nameLatin ?? nameJa` for every render kind.

The rule already existed three lines below, where a role title takes the Japanese title for a
Japanese document and the Latin one for an English document, and again for certifications. Employers
and projects were the two that had never been brought over.

The 履歴書 was never affected, though it was assumed to be for an hour. It builds its 学歴・職歴 rows
from its own input builder in `src/server/services/rirekisho.ts`, which reads `nameJa` directly, and
takes from `collectRenderInputs` only the prompt behind 志望動機. Two renders reading the record
through two different builders is why a fault in one of them says nothing about the other, and why
the assumption was worth checking rather than asserting.

The fact-level names moved with the headings. A fact naming its employer in one language under a
heading naming it in another leaves the model reconciling two spellings before it can file anything,
and filing facts under the right heading is what the attribution check measures.

`nameInLanguage` carries the fallback both ways so an employer recorded under one name still gets a
heading. Its two overloads carry a guarantee the argument pair does not: an employer's 日本語 name is
NOT NULL and its Latin name optional, a project's default name is NOT NULL and its 日本語 name
optional. One side is always present, which is why it returns a name rather than a maybe, and saying
which side at each call is what keeps a non-null assertion out of four call sites.

---

### [2026-09-13] A career story's chapters are computed from the record, not chosen by the model

S11 asks for two stories whose chapters "correspond one-to-one between languages". Every other
register in this project names its sections and lets the model write them, and that cannot produce
this. The two stories are two separate generations from the same facts; asked to invent their own
chapters they will invent different ones, and a check run afterwards can only report that they did,
after both have been paid for.

So `src/render/chapters.ts` computes the chapters from the record and both prompts are handed the
same list: an opening, one chapter per employer in the order the document reads them, the work done
outside employment when the record holds a project belonging to no employer, where the career is
going, and then the two tables S11 names. Correspondence is a property of the pair rather than a
hope about it. It is the same move the Employers list already makes for names and dates: the thing
that has to be exact is data the app supplies, not prose the model is asked to get right.

It does not make the Japanese story a translation, which is the other half of the same acceptance
criterion. The plan carries keys and a scope and never a sentence of the story, and neither call
sees the other's output. Both are written from the facts into the same shape, which is what S11 asks
for in as many words.

**Every employer gets a chapter, including one with no facts behind it.** A story that skips an
employment has a gap in it, and a gap is the first thing an interviewer asks about. That chapter is
short and written from the Employers list, with no fact ids on it, exactly as the 職務経歴書's
opening paragraph already is.

**A generation whose chapters do not match the plan is refused rather than repaired.** Which chapter
went missing is a question about prose nobody has read yet, and the pair is only a pair if both were
written to the same plan. The call is billed either way; a stored document that silently fails the
acceptance criterion is the more expensive of the two, because the diff gate would present it as
finished.

**The chronology is `oldest_first` for both.** 2026-09-10 left it null because "a career story's
direction is a question about the story". The question has an answer the two dated documents do not
share: this one is read as a narrative rather than scanned, and the author's own pair opens before
the career was in software at all. Both stories state the same direction, and they have to. The plan
is built from the employer list after the ordering has been applied, so two directions would be two
plans and the correspondence would be gone.

---

### [2026-09-13] A planned chapter carries its employer's id, which is stronger than a heading

`attribution.ts` resolves an employer group by matching its opening paragraph against the record's
employer names, because the experience section carries no ids anywhere in it. A career story has no
experience section at all: its employer chapters are separate sections, so invariants 2 and 3 would
have passed over the longest employer prose in the system reporting nothing. That is the same
blindness `uncited-copy` was built for a day earlier, and the second time it has been the checker
rather than the register that had the gap.

A chapter planned by the app knows which employer it is for, so its key says so and the check reads
the id off the key. No name matching, no `unresolved-heading` on a heading that is a line of a story
and may never name the employer. A key naming an employer the record does not hold still resolves to
nothing and reports, because guessing is the one thing that module does not do.

The prefix is duplicated in `attribution.ts` rather than imported from `chapters.ts`, which is the
cost of that module having no imports so plain Node can load it. A test asserts the two are equal,
the way `EXPERIENCE_SECTION` is already kept in step with `metrics.ts`.

---

### [2026-09-13] The button offers the format the render is actually taken away in

Three of the five renders are documents somebody is sent and a Japanese hiring process expects a file
Word can open. The two career stories are sent to nobody: 2026-08-20 put them outside the `.docx`
path because they are read by the author before an interview, and `identity.ts` already states they
carry no 作成日 for the same reason.

The download control offered "Download .docx" for every kind regardless, so the first story generated
would have offered to produce a submission document out of the one render that is not one. The format
per kind is now stated once in `src/shared/render-content.ts` and the button reads it, so the
affordance and the decision agree. The route still serves either format for any kind; what changed is
what the screen offers.

---

### [2026-09-13] The first career story put a personal project under an employer

The first English story generated came back structurally perfect and carried seven findings, every
one of them `unfiled-fact`. Six were facts about a personal project, cited inside the current
employer's chapter. The seventh was a fact recording a course taken between two employments, cited
at the end of the earlier employer's chapter.

Two faults, and only one of them was the register's.

The register was missing the rule. Every other register in this project carries a line saying where
a fact with no employer goes, and the story register said only that an employer chapter uses that
employer's facts. It now says the rule outright, and says which sentence breaks it: the end of a
chapter, where the job ends and the next thing the author did reaches for the fact that records it.

The plan was missing the chapter. The independent-work chapter was conditioned on the Projects list
holding a project with no employer, and this record holds that work as seven facts and no project
row at all. So the register's rule, had it been there, would have had nowhere to send six facts. A
rule with nowhere to send a fact is a rule a model will break, and the condition now reads the facts
as well: the chapter exists when the record holds work outside employment, however that work is
recorded. `RenderSpec` carries the answer as a field, computed where the facts and the projects are
both in hand.

With both fixed, the English story came back clean at 240 fact references in 68 blocks and the
Japanese one clean at 249 in 61, four employer groups resolved in each. The Japanese story needed the
second sentence of the register rule to get there: its first generation repeated the one citation at
the end of a chapter, which is exactly the case that sentence names.

**The check reached those chapters at all because the plan put the employer id in the key.** A story
chapter is headed by a line of the story, and half of the pair's headings name no employer at all.
Name matching had nothing to match.

---

### [2026-09-13] A document with no bullets is not a failed measurement

`npm run measure` exited 1 on a career story, saying "No experience bullets found". Both stories are
prose and two tables and carry no bullet anywhere by design, so that is an instrument reporting
failure against a correct document, and an instrument that does that is one nobody can put in a
check.

The refusal was written for an empty render (2026-09-12) and the script could not tell the two apart,
because it only ever read the bullets. It now reads the blocks as well. No blocks is still a refusal
and still says a generation may be running; blocks with no bullets prints that there is nothing to
measure and exits 0. "I cannot answer this question about this render" and "this render is wrong"
are different answers, and the exit status is the half a script reads.

---

### [2026-09-13] An entry left out of a render takes its facts with it

S13 is a filter at the two collectors, `collectRenderInputs` and `collectRirekishoRecord`, reading
`render_inclusions` for the one kind being built. A missing row means included, for every kind. The
履歴書's default of everything is therefore the table's default rather than a rule someone has to
remember, and an author who never opens the setting sees no change anywhere.

**Excluding an employer removes its facts from that render too** (the author's call, taken before the
issue was filed). So does excluding a project, and a project under an excluded employer leaves with
the employer. Kept, those facts would reach the model with no section to be filed under, which is the
shape of every `unfiled-fact` finding S10 and S11 produced. The rejected alternative was to drop only
the heading and dates and let the facts surface in the summary or the skills.

The career story needed no change for it. An excluded employer gets no chapter because the chapter
plan is computed from the employers that reach the spec, and `workOutsideEmployment` is computed after
the filter, so a project left out of a story does not conjure an independent-work chapter either.

The 履歴書 gap warning runs over what the 履歴書 includes. Leaving an employer out of it opens a gap,
and the warning says so. It still never blocks.

Two limits are known and left:

- **Changing an inclusion does not mark a document out of date.** `stale_since_fact_count` counts
  facts, and an inclusion is not a fact. Revisit if a document generated before an exclusion is
  submitted without being regenerated.
- **Deleting an employer or an education leaves its inclusion rows behind.** The table has no foreign
  key, because one column names three tables. The rows match no entry and filter nothing, but
  `GET /api/render-inclusions` still returns them.

### [2026-09-13] A curated skills list replaces the model's, and staleness is computed on read

S9 is a list the author builds on the Skills screen from a derived candidate pool, and
`collectRenderInputs` hands it to the two renders that write a skills section: the English résumé and
the 職務経歴書. The 履歴書 and both career stories are not given it (`RenderDefinition.skillsSection`).

**A curation replaces the model's derivation** (the author's call, taken before the issue was filed).
When curation rows exist the prompt prints the groups in order and both registers say to use exactly
those. With no rows `curatedSkills` is `null` and the section is written from the facts as before.
One list serves every render. Rejected: the curation as a hint the model may depart from, a UI-only
list that reaches no render, and a list per render.

**`is_stale` is derived, not stored.** A stored flag is a second copy of "does any fact still name
this", and every accept, undo, disclosure change and certification edit would have to refresh it.
The one that forgot would show a skill as live that no render may use. `GET /api/skills/curation`
computes it on every read and the column is left unwritten.

Candidates follow the render's own eligibility: accepted facts that are neither Private nor
Generated, plus certifications. A skill only a Private fact names is not one a document could list.

What a render receives is narrowed again, per render:

- **A stale skill stays on the list and never reaches a render.** The prompt forbids a technology no
  fact states, and a curated name is not an exception.
- **The narrowing runs after the S13 filter.** A skill whose only facts sit under an employer one
  render leaves out is absent from that render and still live on the screen.
- **A curation that leaves a render nothing prints as an empty list, not `null`,** and the prompt
  says to omit the section. Read as `null` it would hand the section back to the model, which is the
  one thing curating was for.

`PUT` replaces the whole list, so removing a skill deletes its row. The never-deleted rule names render
versions, source documents and rejected facts; a curation row is a setting nothing else points at.
`PUT` refuses a name that is not a candidate, except one already curated, so that a list holding a
stale skill can still be reordered and saved.

Two limits are known and left:

- **Names match exactly.** `CockroachDB` and `Cockroach` on two facts are two candidates. Revisit if
  the author's record shows the split in practice; the fix belongs at extraction, not here.
- **Changing the curation does not mark a document out of date**, for the reason an inclusion change
  does not: staleness counts facts.

### [2026-09-15] The import list is a list of documents, and re-extract waits for a second extractor

`docs/10` carried an "Import list" with no layout and a sidebar with both `Imports` and `Documents`
rows. The author settled it before any code was written. It is now Screen 8, `Documents`: one block
per source document with every version listed beneath it, and one sidebar row.

**A row is a document, not an import.** Re-import and re-extract both act on a document, and the
counts the author comes to read are per version of it. A log of imports would put v1 and v4 of the
same file pages apart. The separate `Imports` row is dropped, and Fact Review's breadcrumb points at
`Documents`. The route stays `GET /api/imports`, as `docs/07` already named it.

**Re-import starts from the document's row.** Overview's `Import a document` always makes a new
document. Rejected: asking "new or a version of" in Overview's picker, and matching on filename
automatically. Two projects can both have a `harbor-notes.md`, and a wrong match diffs the upload
against the wrong baseline, so the dedupe guard compares against facts that were never related.

**A re-import does not rename the document.** A different filename or type is accepted, the
confirmation line says what it becomes, and `source_documents.filename` and `mime_type` stay as
they were. Renaming would change the breadcrumb of every earlier review. Refusing a mismatch would
block the normal case, because case studies are regenerated and renamed at work.

**Re-import is refused at `409` while the newest version is `queued` or `extracting`.** Its chunks
are still landing, so the baseline is incomplete. A `failed` newest version does not refuse: its
text was stored in step 2, before anything could fail. Identical content is still stored as a
version and reads `No changes`, which is what Flow 4 and `11` §2.6 already specify.

**Review state is derived, not stored.** `/finish` writes nothing today, and it stays that way.
`N open` counts the version's facts still in `candidate`. A `reviewed_at` column was rejected for
the reason `is_stale` was on 2026-09-13: it would be a second copy of something the facts already
say, and an undo on Fact Review would have to remember to clear it.

**Re-extract is specified and not built.** The only extractor is `plaintext-1`, which is
`file.text()`. Re-running it reproduces the same text, so a `Re-extract` button could never appear
and its endpoint could only be tested against a stubbed version string. `docs/10` fixes the rule
now: shown only when the newest version's `extractor_version` is not the current one, it makes a
new version from that version's `original_bytes`, diffed like any re-import. The old version and
the facts quoted from it are not touched. It is built with the first extractor change, probably
`.docx` in M2, alongside the Message Batches path the 2026-08-29 entry reserves for bulk work.

### [2026-09-16] Generate refuses while a proposal is waiting, unless that proposal failed

The question left open on #23. Until now only the overview's button stopped a second generation,
so the API would make a second pending proposal beside the first. Accepting either one then
silently discards the other, which is the reason the edit and restore routes already refuse at
`409` with `details.proposalId`. Generate now gives the same refusal.

**A failed generation does not refuse.** It keeps `status: "pending"` with `generation_status:
"failed"`, and the Failed screen offers no Dismiss. Refusing on it would leave a render that can
never be generated again. The alternative, refusing on any pending proposal and adding Dismiss to
the Failed screen, was rejected for this change because it moves UI to settle an API rule.

**Not closed by this entry.** The overview still reports a failed proposal as `proposal_pending`,
and Review proposal leads to a screen with only Back. That is tracked as #27. Two
simultaneous generate requests can both pass the check, as re-import could before c9e9f76. There
is no unique index on waiting proposals to catch it, and one author with one button makes it
unlikely enough to leave.

### [2026-09-16] A failed proposal holds no document

#27, and the half the entry above left open. `renderState` counted every `pending` proposal, so a
generation that failed reported the render as `proposal_pending` with a `pendingProposalId`. The
overview hid Generate, Review proposal opened the Failed screen, and that screen offers only Back
and a download. The API had already been taught to allow a retry; the screen offered none.

**The exclusion goes where the pending query is, not in the screen.** `renderState` now skips
proposals whose `generation_status` is `failed`, exactly as generate does. The render reports the
status it would have without the proposal, `never_generated` or `stale` or `up_to_date`, and
`pendingProposalId` is `null`. Nothing about the proposal row changes: it stays `pending`, it is
still readable at `GET /api/proposals/:id`, and nothing is deleted.

**Edit and restore were extended with it.** They refuse on a waiting proposal because accepting it
afterwards would silently discard the edit or the restore. Accept refuses anything that is not
`ready`, so a failed proposal can discard neither, and the reason does not reach it. Leaving them
refusing would have moved the dead end one layer down: the overview would offer Edit and the API
would answer `409` with a proposal id the author cannot see or dismiss anywhere.

**What this does not do.** The Failed screen still has only Back and a download, reached from the
proposal's own URL rather than from the overview. No Dismiss action exists, so a failed proposal
stays `pending` forever. That is invisible now rather than blocking, and it is what a sweep or a
Dismiss action would settle later. The eleven proposals on the dev record are all `ready`, so none
of them change status from this.

### [2026-09-16] The sidebar's badge has its own endpoint

One of the review findings from #26. The sidebar shows a single number, open candidates across
every version of every document, and it is on screen on Home, Record, Skills and Documents. It read
that number from `GET /api/imports`, so every one of those screens fetched the whole listing, every
document with every version and every per-version fact count, three queries and a response that
grows with the record. While an import ran the sidebar polled all of it at 1.5s, on whichever
screen the author happened to be on.

**`GET /api/imports/summary` returns `{ openCandidates, running }`.** Two aggregates in one round
trip: a count of the reader's facts still `candidate`, and an existence check for a version that is
`queued` or `extracting`. The listing is now Screen 8's alone.

**The count is pinned to the listing by test, not by care.** A second way to compute the same
number is a second way to be wrong, so the test asserts the summary's `openCandidates` equals the
listing's through accept, reject and undo. The running condition is stated once in the route as
`RUNNING_STATUSES` and both the SQL and `isRunning` read it, so `reimportable` and `running` cannot
disagree about what settled means.

**The query key sits under the listing's.** `keys.importSummary` is `["documents", "summary"]`, so
the four mutations that already invalidate `keys.documents` invalidate the badge by prefix. Adding
a fifth invalidation to each of them would have been a rule to remember; this is the same rule
enforced by the key.

**Registration order is load-bearing.** `summary` is a static segment beside `/api/imports/:id`,
and Hono resolves that by registration order rather than by specificity. Written the other way
round the path is read as an import id and the sidebar gets a `404`, which is what the first run of
the test showed before the route existed. A test named for it now pins the order. The alternative,
a path outside the `:id` space such as `/api/review-queue`, was rejected: it would put a noun in
the API that neither `docs/07` nor `docs/10` uses for this.

**Screen 8 now makes two requests where it made one.** Its sidebar reads the summary while the
screen reads the listing. That is one small request added on one screen against one large request
removed from three, and it keeps the badge identical everywhere rather than correct on Documents
and derived differently elsewhere.

### [2026-09-18] The proxy wedge gets a clock and a capture, not a fix

#25. The local Neon HTTP proxy sometimes stops serving queries. Every database test then waits out
its own 30s timeout, no assertion fails, and a run that normally takes eight minutes looks hung
rather than broken. A full session went into reproducing it and could not. Six back to back suite
runs, 382 of 382 each, three of them with the dev worker under steady traffic: 344 page loads and
roughly 12,400 commits on the dev database. A `select 1` health check every 5 to 10 seconds
throughout: 151 checks, all passed, slowest 342ms, and no query ever waited on a lock or ran past
10s. Thirty requests aborted by the client mid query, plain and inside a transaction. Bursts past
the 20 connection pool limit. A SIGINT to the suite mid run. Nine hours idle with the proxy up. No
wedge in any of it. The negative results are recorded as a comment on the issue, because they are
the only output that session produced.

**So the cause is not being chased further, and the next occurrence is being made to pay for
itself.** Four things land and none of them is a fix.

**The suite's first query runs under a three second clock.** `tests/global-setup.ts` already asked
`current_database()` before dropping anything, to prove the proxy routed the connection where the
URL aimed it. `tests/proxy-health.ts` puts a budget on that same query, so this costs no extra
round trip: a proxy that answers it is serving queries. Three seconds refuses nothing healthy,
against a measured worst case of 342ms under load, and the wedge does not answer at any budget. A
cold start was measured too, because a budget is only safe if a proxy that has just been restarted
can beat it: after `docker restart` the proxy refuses connections for about 170ms and answers its
first query at 302ms. The refusals in that window are refusals, not silence, so even a suite started
inside it gets the message for a proxy that is not listening rather than the one for the wedge.
Eight minutes of silence becomes one paragraph naming the capture and the restart.

**A proxy that is not running and a proxy that is wedged get different messages.** A wedge accepts
the connection and never answers; a stopped container refuses it in about 30ms. Telling a reader it
is #25 when the container is simply down sends them to `docker restart` on a container that is not
there. The unreachable message says `npm run db:up` and says it is not #25.

**`npm run capture:proxy` runs before the restart, not after.** The restart is the only known way
out of the wedge and it is also the only thing that erases it, and it is what anyone hitting this
reaches for within seconds. `scripts/capture-proxy-state.mjs` writes the proxy's log, the container
state, the image digest, the proxy settings actually in force, `pg_stat_activity` with `wait_event`
and `state`, `pg_stat_database.xact_commit`, and ungranted locks into a gitignored file, in about
1.4 seconds, read only, touching neither database. Every section is best effort, so a docker call
that fails against a stopped container is recorded and the capture goes on.

**It captures no statement text.** The `query` column of `pg_stat_activity` holds whatever the dev
worker was running, which on the dev record means source text and fact quotes. Only the leading
verb and the length are taken. The proxy's own log is captured whole because it is the evidence,
and at its default level it logs command tags and row counts (`SELECT 1`, `UPDATE 0`) rather than
statements, but that is the proxy's choice and not this project's promise, so the file is read
before it is attached to a public issue and it is never committed.

**The proxy image is pinned to its digest.** It tracked the moving `:main` tag, so a rebuild
upstream could be neither ruled in nor out. `sha256:cd2ae14e` is what has been running. Updating is
now a deliberate act rather than a side effect of a `docker pull`.

**Two things the issue listed as unknown are now known.** The pool limit is
`--sql-over-http-pool-max-conns-per-endpoint` and it is configurable on the image, default 20,
alongside a 5m idle timeout and a 10m pool GC epoch. And a full idle pool is the healthy resting
state, not the wedge: 20 parked backends per connection string key, two keys for the same database
because `localhost` and `db.localtest.me` are different keys, which is where the 40 connections
seen during a run come from against a `max_connections` of 100.

**One thing does destroy a run and it is not this.** Running a single test file while the full
suite runs, which both rebuild `track_record_test`. Measured: the single file passed in 17s, its
setup dropped the schema without waiting on any lock, and the full run then failed 36 tests with
immediate `relation "users" does not exist` and zero timeouts. Assertion errors rather than
silence, so it does not look like #25, and the rule against it stands on its own.

**What this does not do.** It does not fix the wedge, find its cause, or make it reproducible. Item
1 of the issue stays open and cannot be closed without a live occurrence. The health check is also
only on the suite: the dev worker has nothing equivalent, and the author meeting a wedged proxy in
the browser still sees a slow page rather than a message.

### [2026-09-19] The local proxy authenticates at one SCRAM iteration, and its rate limit is raised

The flaky restore test (`tests/renders.test.ts`, "refuses a restore whose target cites a fact that
can no longer be rendered") was not special. Every test in its block took 10 to 13s, and the one
that skips the shared `twoVersions()` fixture took 330ms. The fixture makes about seventy requests,
and a bare `select 1` through the proxy cost about 110ms, of which the query itself took 0.3ms.

**The time was authentication, on every query.** Over HTTP the proxy authenticates each request
before it looks at its pool: two role-secret lookups against Postgres, each its own SCRAM login
(about 42ms each), then a SCRAM check of the client's password (about 22ms). At Postgres's default
4096 PBKDF2 iterations that is the whole cost. Re-hashing the local `postgres` role's password at
one iteration took `select 1` from 113ms to 9ms, the restore block from 142s to 19s and the full
suite from about nine minutes to 64s, 395 of 395. `scripts/ensure-databases.mjs` does the re-hash
on every `npm run db:up`, and only when the stored secret says otherwise. The password is
`postgres` on a local container, so the iterations were protecting nothing.

**The speed then tripped the proxy's per-endpoint rate limit.** Every HTTP query counts as a
connection attempt, and the default burst allowance is sized for a cloud service. Three seconds of
about 350 auths a second ended in 60 queries refused in one second with "Too many connections to
this endpoint", and 36 tests failed. The old 110ms had been the only thing keeping the suite under
it. `scripts/neon-proxy-start.sh` is the image's own start script, mounted over it, with
`--endpoint-rps-limit=100000@1s` added. It has to be re-copied if the pinned digest changes.

**Pooling was a dead end, and it corrects the previous entry.** The proxy pools only requests that
send `Neon-Pool-Opt-In: true` (`--sql-over-http-pool-opt-in` defaults to true and the image does not
override it), and driver 1.1.0 never sends it. So every query opens a Postgres connection and hands
it back to a pool nobody draws from: 9,688 connections for 10,532 queries over one night. The 20
parked backends the previous entry called the healthy resting state are never reused. Sending the
header was tried and changed nothing measurable, because a pool hit saves only the ~1ms connect and
authentication still runs first. It was not kept.

**What this means for #25.** The pool churn lead posted on the issue is weaker than it looked: a
connection opened and discarded per query is this configuration's normal behaviour, not something
that starts at the cap. And one apparent wedge during this work was not one. Two later runs showed
single tests at 900s and more; the capture showed the proxy answering in 42ms, and `pmset` showed
the Mac entering sleep mid run, with the Docker VM clock left 16 to 33 minutes behind the host. A
suite that stalls on a laptop running on battery is worth checking against `pmset -g log` before
anyone restarts the proxy.

### [2026-09-19] A re-import of repeats is a success, and the dedupe guard gets a counter

Flow 4 says a restructured document's exact repeats are suppressed by the quote-and-claim hash, and
that a rejected fact stays rejected. It did not say what happens when that suppression takes every
candidate. `finishStep` answered for it: zero facts on the version and at least one chunk meant
`failed`, "No facts could be extracted from this document." A re-import whose changed text only
restated what the record already held read as a broken import, with a Retry that would do the same
thing again. The exemption for an unchanged re-import covered zero chunks and nothing else.

**The finish step cannot tell the two cases apart from what it stores.** A model that returns
nothing and a model whose every candidate was already in the record both leave zero facts on the
version. So `source_document_versions` gains `candidates_suppressed`, the partner of
`candidates_discarded`: the chunk step adds the candidates the hash lookup dropped, and the finish
step fails a version only when it has chunks, no facts and no suppressed candidates. The model
finding nothing in changed text is still a failure, on a first import or a re-import.

**Treating every zero-fact re-import as a success was the cheaper answer and was not taken.** It
needs no column, but it turns a model that silently returns nothing on changed text into a green
import, which is the exact failure the zero-facts rule exists to surface.

**It is a count and stays one**, under the same rule as `candidates_discarded`: no column or log
line holds which facts were suppressed. `GET /api/imports/:id` reports it as
`candidatesSuppressed`, and Fact Review says how many repeats it did not offer again. Candidates that
repeat each other inside one chunk are collapsed before the lookup and are not counted; they were
never two facts.

Rows written before the column existed read `0`, and nothing backfills them: the dropped
candidates were never stored, so there is nothing to count. For a version that finished `ready` the
figure is only understated. A `failed` re-import whose candidates were all suppressed stays failed,
and Retry does not change that, because its chunks are `done` and are not re-sent. Importing the
file again as a new version does.

### [2026-09-19] The listing's `error` is the same object as the import's own

One of the review findings from #26. A failed version carried `error` in two shapes under one
resource family. `GET /api/imports/:id` returned `{ code, message }`, with `code` telling a
zero-fact failure (`no_facts_extracted`) from a stopped chunk (`extraction_failed`).
`GET /api/imports` returned the stored reason as a bare string. `07` showed the listing only with
`"error": null`, so neither shape was written down for it, and §2 says errors take one shape
everywhere.

**The listing now returns the object.** Both endpoints build it through one function in
`src/server/routes/imports.ts`, so a failed version reads the same code and message on Screen 8
and on Fact Review. The listing gains one query, the distinct versions with a failed chunk, because
the code turns on it. Screen 8 still shows only `message` and branches on nothing.

**Keeping the string and pinning it in `07` was the cheaper answer and was not taken.** It costs no
query, but it leaves one field name with two shapes, and a component that renders an import's
error from either resource has to know which one it was handed.

### [2026-09-19] Removed text counts toward a version's changed share

A re-import that only deleted passages read `0% changed` and `No changes · nothing to review` on
Screen 8. The share counted only text present in the new version, so removed text had no weight.
The screen stated something false about the author's document: it had changed.

**`changed_region_share` is now added plus removed characters, over the new version's length plus
the removed characters.** That is the fraction of the two versions' combined text that differs.
Removing 30% of a document reads 30%. Appending a copy of it reads 50%, as before. Emptying it reads
100%. The share is `0` only when the text is identical, so `No changes` is true whenever it shows.
What is sent to the model does not change: removed text is not in the new version and is never
extracted.

**Dividing by the new version's length alone was simpler and was not taken.** A document cut down
to a short stub would read 100% changed although most of what remains was never touched.
**Keeping the added-only figure and relabelling it `N% added` was not taken either.** It needs a
second number or a second state to say that text was removed.

Stored shares are not recomputed. A deletion-only version imported before this change still reads
`0%` and `No changes`.

---

### [2026-09-20] The project choice on import appears only when there is a project to choose

`POST /api/imports` has taken an optional `projectId` since M1, `source_documents.project_id` has
stored it, Screen 8 renders `No project` for a document without one, and Flow 2 step 2 said "Choose
file, optionally attach it to a project". No screen ever described the control, and no client caller
passed the field, so every document imported by the app was filed under nothing. The breadcrumb
segment added on 2026-09-19 was unreachable in the app the day it landed.

**The picker now holds the chosen file and shows a confirmation row: the filename, `File it under`,
a project select defaulting to `No project`, `Cancel` and `Import`.** This is the row Screen 8's
re-import already uses, so the pattern is one pattern and not two.

**The row appears only when the record holds at least one project.** With none, the select would
offer `No project` and nothing else, and the author would be answering a question with one answer
before every import. The file choice starts the import on its own, as it did before. This is the
empty state's rule about file types applied to a second control: a narrower offer beats one that
exists to be dismissed.

**The projects are read before the row is decided, not off whatever the render happens to hold.**
The picker asks the query cache for them at the moment the file is chosen. Reading a query that had
not settled would have imported with no project offered and no sign that a choice was skipped, and
that race is invisible in exactly the way that makes it expensive later. **A read that fails stops
the import** and says so, for the same reason: a blocked import costs one retry, and a document
filed under nothing cannot be refiled at all.

**A select sitting permanently beside the Import button was not taken.** It occupies the header
whether or not a file is being chosen, and the empty state has no header to put it in.

**A re-import offers no select.** The project is on the document, not the version, so a re-import
has nothing to decide, and a control that silently refiled every earlier version would be worse than
none.

**A document's project stays what it was imported as.** There is no `PATCH /api/source-documents/:id`
and this change does not add one. Filing a document wrongly is corrected by importing it again as a
new document, which is a real cost and is recorded here rather than hidden.

---

### [2026-09-20] A project deletes, and one imported under never does

Screen 4 rendered a Delete button on project rows from the same generic mutation the other four
collections use, and `DELETE /api/projects/:id` was never registered. Employers, roles, educations
and certifications all had one; projects alone did not, and `docs/07` §4 carried the same omission,
so the spec and the server agreed with each other and disagreed with the screen. The route
enumeration test could not catch it, because enumeration checks the routes that exist.

**The route is added rather than the button removed.** Four of five collections delete, and a
project is hand-entered like the rest. Taking the button away from one collection would have been
an arbitrary hole the author would keep rediscovering.

**The refusal counts facts and source documents, and names neither.** This is the shape an
employer's refusal already has. Both columns are `on delete restrict`, so the database would refuse
anyway, as an error nobody could act on.

**A project with an import under it can never be deleted, and the message says exactly that.** One
act attaches both sides: `POST /api/imports` files the document under the project, and every
candidate extracted from it inherits the project id. Nothing moves either afterwards, so
`Reassign them before deleting` would have been a false instruction. The refusal reads
`A document's project is set at import and cannot be changed, so this project cannot be deleted.`

**This is a dead end and it is recorded as one.** Filing a document under the wrong project on
import is uncorrectable today, and it now also pins the project. The ways out are a way to change a
document's project, or a delete that detaches documents and facts instead of refusing. Both are
real changes to the rule that a fact's filing follows its document, and neither is taken here.

**The enumeration test gained an assertion, not a route.** It now asserts a `DELETE` exists for each
of the five collections the record screen offers one for, which is the invariant that was violated.

### [2026-09-21] A document is refiled, and its facts move with it

Yesterday's entry recorded a dead end: a document filed under the wrong project on import could not
be corrected, and the filing pinned the project in place permanently. It named two ways out and took
neither. This takes the first. `PATCH /api/source-documents/:id` sets a document's project, and in
the same transaction sets it on every fact extracted from every one of its versions.

**The rule survives, it just stops happening only once.** A fact's project has always been its
document's, read at extraction time (`src/pipeline/import.ts` reads `project_id` per chunk). The
alternative was to give a fact a project of its own, which is what `PATCH /api/facts/:id` accepting
`projectId` would have meant, and then two places would say where a fact is filed and they could
disagree. `PATCH /api/facts/:id` still takes `employerId` and no `projectId`.

**The other way out was not taken, and is not left open either.** A delete that detached documents
and facts would have made the project row disappear without correcting anything: the document would
still be misfiled, now under nothing, and the facts with it. It solved the symptom the author
noticed and not the injury. Deletion is reachable now as a consequence of refiling rather than as a
second mechanism: refile the documents away, then delete.

**The refusal on `DELETE /api/projects/:id` becomes an instruction.** It read `A document's project
is set at import and cannot be changed, so this project cannot be deleted.`, which was true and was
a confession. It now reads `Refile them from Documents before deleting.` and names the screen,
because the author is refused on Screen 4 and has to go to Screen 8 to act. The counts are unchanged
and are still counts. A test now follows the refusal through: refile, then delete, then `204`.

**A refile is refused while the newest version is extracting, in the re-import's words.** A chunk
that read the old project before the move and inserted its facts after it would leave those facts
behind, filed under a project the document is no longer under, with nothing to say so. The window is
narrow and it is silent, which is the combination worth closing. The message is
`Wait for v2 to finish extracting.` because it is the same wait the author already knows, and the
screen disables the control from the same `reimportable` flag rather than restating the rule.

**The facts are matched through a subselect, not through ids read first.** One statement means a
version created between a read and a write cannot be missed, and `db.batch([...])` makes the two
updates one transaction. `db.transaction()` throws on the neon-http driver (`docs/03` §5).

**The project label on the document row is the control.** Screen 8's header row already carried the
project name or `No project`, and a sixth button beside `Re-import` would have been a control
competing for the same corner. Clicking the label opens the refile row under the header: the select,
the line `Its facts move with it.`, `Cancel` and `Refile`. The projects are read when the row opens
rather than off the listing, for the reason the import picker reads them when a file is chosen, and
the two selects share one control class so they cannot drift.

**`No project` is an answer.** `projectId` is required in the body and nullable, so `null` is the
only way back to unfiled, and a document filed by mistake under a project is not stuck one step
short of where it started.

**What this does not change.** `render_inclusions` rows are keyed by `entityId` with no foreign key,
so deleting a project still leaves a stale inclusion row. Refiling makes that deletion easier to
reach, and the gap is pre existing and symmetrical with employers. It is recorded, not fixed.

---

### [2026-09-21] Deleting an entry clears its per-render settings

This supersedes the second known limit in the 2026-09-13 inclusion entry, that deleting an employer
or an education leaves its inclusion rows behind, and the closing paragraph of the refile entry
above, which extended it to projects.

**The delete sweeps, in the same batch.** `DELETE` on an employer, a project or an education now
clears that entry's `render_inclusions` rows through `clearInclusions` (`src/server/services/inclusion.ts`),
in the `db.batch` that deletes the entry, so a failure cannot leave one done without the other.
Every kind at once, because a setting with no entry has no subject in any render. A refused delete
answers `409` before the batch, so an entry that stays keeps its settings, and a test says so.

**The harm was a leak, not a collision.** The earlier wording implied a stale row could match a
future entry. It cannot: ids are sixteen random characters over a 62 character alphabet behind a
per-type prefix, the primary keys refuse a duplicate, and the table's key includes `entity_type`.
What the rows did was accumulate, name nothing, and come back from `GET /api/render-inclusions`.
Switching ids to UUIDs was asked about and not taken, because it hardens the risk that is not real
and leaves the leak as it was.

**A foreign key per entity type was not taken.** It means three nullable columns each with its own
`on delete cascade`, a check that exactly one is set, and three partial unique indexes in place of
the primary key, since a nullable column cannot sit in one. The ownership check in the `PUT` would
survive it anyway: a foreign key proves an entry exists, not that it is the caller's. For one user
and one row shape it is a migration out of proportion to the leak.

**A read time join was not taken.** One column names three tables, so ignoring rows whose entry is
gone costs three joins on every generation and every Screen 4 load, and the rows stay. It makes a
wrong row invisible rather than absent.

**This is not an exception to nothing being deleted.** That rule covers the record's history:
render versions, source documents, rejected facts. An inclusion row is a setting about an entry, and
deleting the entry was already allowed. The author chose the sweep with this reading stated.

**What it leaves.** The sweep is a rule in code, so a fourth includable entity has to call it. The
helper sits in the file that defines `INCLUDABLE_ENTITIES`, and each of the three types has a test
asserting its rows are gone after a `204`. No backfill was needed: the dev record held no inclusion
rows when this landed, stranded or otherwise.

---

### [2026-09-21] One waiting proposal per render, held by an index

This closes what the first 2026-09-16 entry left: two simultaneous generate requests could both
pass the waiting check and both insert, leaving two pending proposals where accepting either
discards the other unread. The check is a read and the insert follows it with no lock between.

**A partial unique index now holds the rule.** `render_proposals_one_waiting_uq` is unique on
`render_id` where `status = 'pending'` and `generation_status <> 'failed'`, which is the waiting
check's own predicate. The loser's insert raises a unique violation, and generate answers it with
the same `409` the read gives, naming the winner in `details.proposalId`. This is how re-import
closed its race in c9e9f76, and the check that tells that violation apart from any other is now one
helper, `violatesUnique` in `src/server/http/errors.ts`, used by both.

**The index can be this narrow because only an insert enters it.** Every later write moves a row
out: generation lands as `ready` without changing `status`, fails to `failed`, or is decided to
`accepted` or `dismissed`. Nothing moves a failed or decided proposal back to waiting, so there is
no update the index could refuse.

**A failed proposal stays outside it**, for the reason it does not refuse the read: it has nothing
to decide, and holding the render on it would leave no way to try again.

**The read stays.** It answers the ordinary case without spending an insert, and it is what names
the waiting proposal before any of the profile and fact checks run.

**Known and left.** The loser rereads to name the winner, and if the winner failed in between there
is no id to give; the refusal is sent without one. The window is two queries wide and the author's
next click succeeds. Applying the migration to the dev database is the author's step.

### [2026-09-21] The Failed screen retries, and leaving it dismisses

The first 2026-09-16 entry kept Dismiss off the Failed screen because adding it would have moved UI
to settle an API rule. The second left a failed proposal `pending` forever, invisible but never
closed. `docs/10` had asked for retry on this state all along, and the screen offered only Back and
a download.

**Try again generates, then dismisses the failed proposal, then opens the new one.** Generate
already allows a retry while a failed proposal exists, so the order costs nothing. Generating first
means a retry that cannot start, such as a profile that is no longer buildable, leaves the screen
and the failed proposal as they were and shows the reason. A dismiss that fails after the new
generation started is ignored: the failed proposal blocks nothing.

**Back to your record dismisses first**, as the Unchanged screen's Back already does, and navigates
whether or not the dismiss succeeds. No separate Dismiss button was added. Leaving is the decision,
and a third action would need explaining on a screen that exists to say something went wrong.

**No API change.** The dismiss route already accepted a failed proposal. The screen still chooses
Failed on `generation_status` before `status`, so a failed proposal that was dismissed still reads
as Failed from its own URL, and both actions stay safe there because dismissing twice is a no-op.

---

### [2026-09-21] Anthropic stays the only provider, and the bake-off is dropped

Supersedes the bake-off consequence of the 2026-08-12 generation-layer entry. The choice of
`claude-opus-5` itself stands.

**The bake-off is not run.** It existed to answer one question, Japanese quality by provider, and
the author has decided the answer is not worth the setup. Everything else that entry weighed was
already settled in Anthropic's favour or was a wash: the cost spread was about $15 a year, the
Anthropic adapter already streams extraction and forces the render tool call, the suite runs against
that seam, and Anthropic is the only candidate whose API data terms have been read. Running a
challenger would have meant two new adapters and two policy reads before the first comparison.

**OpenAI is not adopted.** Nothing this product can name would be gained, and the forced structured
output would have to be proven again on a second API.

**Kimi K3 is not adopted for autocorrect either.** It was raised as a cheap model for correcting
misspelled input. On imported documents it is ruled out by the schema, not by price: a fact's quote
must match its source text exactly and a source version is never changed in place, so correcting
source text would break both. A typo in a source document stays in that version. For text the author
types, the saving is cents, and it would add a third provider, an unread set of data terms, and a
second function on a seam that is meant to have two. That question stays open, and if it is taken up
the first candidates are the browser's own spellcheck or a call behind the existing seam.

**What stays.** The seam and `ANTHROPIC_MODEL` remain. They still make a model upgrade a config
value, and they keep a provider change one adapter file if the renders ever read wrong.

**Revisit if:** the author judges a Japanese render to read materially worse than the hand-produced
document for reasons the register cannot fix.

---

### [2026-09-21] The dev worker names a wedged proxy too, and only after a probe

Extends the 2026-09-18 entry on the proxy wedge, which put a clock on the suite's first query and
left the dev worker without one.

**The watch sits on the driver's fetch, for local hosts only.** `createDb` sets
`neonConfig.fetchFunction` to a wrapper from `src/server/db/proxy-watch.ts` in the same branch that
points the driver at the local proxy, so the app and the import Workflow are both covered and
production Neon never runs it. There is one wrapper per isolate, not one per `createDb` call,
because the app builds a handle on every request and a per-request watcher would report the same
wedge once per request.

**A slow query alone says nothing.** The suite can refuse a run on a 3s silence because its query
is `select current_database()`. The dev worker's queries are real ones and a real one can be slow.
So a query that has not answered after 3s triggers a separate `select 1` with its own 3s budget,
and only a probe that also goes unanswered is reported. A probe that is refused counts as an
answer: a proxy that refuses is listening, which is not this fault, and the query it was watching
will fail on its own.

**It reports and changes nothing else.** The watched query is not cancelled and not failed. Failing
it would put a new error on every screen for a fault the author cannot fix from the browser, and
cancelling a write through the proxy does not undo it. The report goes to the worker's log once per
wedge, with `npm run capture:proxy` before `docker restart`, and it is armed again by the next query
that answers. It carries no query, no connection string and nothing from the record.

**Verified against the real proxy.** With the proxy container paused, which accepts connections and
never answers, a `select 1` through `createDb` printed the report at about 6s and was left hanging.
After unpausing, the same query answered in 38ms.

**Revisit if:** the report ever appears while the proxy is serving, which would mean a probe budget
of 3s is too short on this machine under load.

---

### [2026-09-21] The two review screens get tests of their own, in jsdom over a stubbed fetch

Until now every screen was verified by hand in a browser. That catches what looks wrong. It does not
catch a write sent for the wrong fact, a retry that dismisses before it knows the new generation
started, or a count that disagrees with the cards under it, and those are the failures `11` says a
machine has to check.

**A second Vitest project, `client`, beside the Workers one.** `vitest.config.ts` now holds two
projects. `server` is the existing suite, unchanged. `client` runs `tests/client/**/*.test.tsx` in
jsdom with React Testing Library and user-event, and needs no database, so
`npx vitest run --project client` works with Docker down. `npm test` runs both.

**The whole application mounts, and only the network is replaced.** `tests/client/harness.tsx`
renders the real router (the width gate, the session and profile gates, the screen) over a memory
history, through `createAppRouter` in `src/client/router.tsx`. `fetch` is answered from a table keyed
by method and path, and every request is recorded. Tests assert the exact list of writes a click
made, so an extra write, a missing one, a wrong id and a wrong order all fail. Stubbing the hooks in
`src/client/api.ts` instead would have left the paths, bodies and methods untested, and those are
what the screen gets wrong silently.

**What is covered.** Fact Review: the document renders whole and in order with each quote marked
for its own fact, overlapping quotes keep the text, each card's accept, reject, undo and patches go
to that card's fact, a Generated fact can be accepted, Unfiled is sent as a null employer, the footer
counts match, the filters show the cards their counts claim, the rail's arrow keys and the claim
editor's, and the failed, nothing-new and discarded states. Diff Review: accept and keep send one
decision each, Try again generates before it dismisses and dismisses nothing when generation cannot
start, a first generation promises no current version, and the header names the proposal's own
kind. Three deliberate breaks to the screens each turned the relevant tests red.

**What the tests found.** Five buttons awaited a write and caught nothing: Accept proposed version,
Keep current version, the unchanged proposal's Back to your record, and both Finish buttons on Fact
Review. A refusal rejected into nothing, the screen stayed exactly as it was, and the author could
not tell whether the click had landed. Each now shows the server's message in a `role="alert"` beside
the button that was pressed and stays on the screen, as Failed's Try again already did. The message
comes from `failureText` in `src/client/api.ts`: the server's own words for an `ApiError`, and a
plain sentence when the request never arrived.

**Not covered.** Layout, scrolling and focus rings: jsdom lays nothing out, and those are visible the
moment the screen is opened. The other screens have no tests yet.

**Alternatives considered.** Vitest browser mode with Playwright runs a real browser and would cover
layout, at the cost of a browser download in every environment the suite runs in, for failures that
are the visible kind. happy-dom was not tried: jsdom was enough, and the client project runs in
about a second.

**Revisit if:** a review-screen bug turns out to depend on layout or scrolling, which would argue for
browser mode on those tests only.

### [2026-09-21] Version History and Version Edit get client tests, and an unreachable server is said on three more controls

The client project from the previous entry now covers Screens 5 and 6.

**What is covered.** Version History: Compare is offered on every version but the current one, which
offers Edit instead; an edited version names its parent; Enter on a row opens the preview; opening,
cancelling and escaping the preview write nothing; Restore sends one restore for the version the
preview showed; a `409` names the pending proposal and links to it; a `422` lists every fact in the
way; Generate on an empty history opens the proposal it started, and says so when refused; a
refused or unreachable download says why and writes nothing. Version Edit: Save is off until
something changed, an added block left empty is not a change, and an edit cannot empty the
document; a save is based on the current version and carries exactly the edit made, including one
citation removed from one block; warnings keep the author on the saved panel; a refused save names
the facts and keeps the draft; a stale version offers the reload. Three deliberate breaks (restoring
the current version instead of the previewed one, saving against the wrong base, sending empty
blocks) each turned the relevant tests red.

**What the tests found.** Restore, Save as vN and Download each caught only an `ApiError` and threw
anything else back out. When the request never arrived, the rejection went nowhere: the button came
back, nothing was said, and the author could not tell whether the version had been restored or
saved. Each now keeps whatever was thrown and states it through `failureText`, the same sentence the
review screens use. The proposal link, the fact list and the reload offer still read the
`ApiError`'s details, so they appear only for a refusal. The editor's draft survives either way.

**The harness.** `Refusal` takes an optional `details` object, because the proposal link and the fact
list are only reachable through a refusal that names them.

**Not covered.** Typing into a block's text, and Escape restoring it. The block is a
`contentEditable` that commits on blur, and these tests edit through Delete, Remove citation and
Add instead. Documents, Overview, Record and Skills still have no client tests.

**Revisit if:** a text-editing bug reaches Screen 6, which would argue for browser mode on that screen.

### [2026-09-21] Every refusal alert is looked at in a browser, and a Fact Review card says when a decision fails

The refusal and unreachable-server alerts from the two previous entries were tested for behaviour
but had never been seen. They were looked at in Chrome against the running client, with `fetch`
replaced in the page so that every read came from invented fixtures and every write was answered
by the stub or thrown before it left. Nothing reached the worker or a database.

**What looked right.** Finish review in the Fact Review header, both Diff Review decisions in the
footer, the download dialog for a refusal (fact ids with reasons) and for an unreachable server
(one sentence, no advice about the record), and all three editor notices (amber with the blocks
marked for unrenderable facts, neutral for a moved version and for an unreachable server).

**What was wrong, and is fixed.**

1. Accept, Reject and Undo on a Fact Review card said nothing when they failed, refused or
   unreachable. The card stayed as it was and the author could not tell a failed decision from a
   slow one. The card now shows one failure line for whichever write the author made last, edit
   or decision, so an edit that goes through clears a refused decision and the reverse. A resolved
   card, which offers Undo and the employer picker, shows the same line.
2. A card edit that never reached the server printed the browser's own `Failed to fetch`. It now
   goes through `failureText` like every other control.
3. The restore preview stated its refusals in the secondary text colour, where every other
   refusal line on every screen uses `text-removed`. It now matches. The proposal link keeps the
   accent colour.

Six new client tests cover the first two, and all six fail against the previous screen. Taking out
the reset that clears the other write's failure fails the clearing test alone. The colour is not
asserted by a test; the other screens' colours are not either.

**Not looked at.** The finish refusal beside `Add N facts to record` in the rail footer, which
needs every card resolved; it shares the header's text and class.

**Revisit if:** a screen gains a write whose failure is shown some other way than a `role="alert"`
line through `failureText`.

### [2026-09-21] Documents says when a write never reaches the server, and the import picker does too

Screen 8 had no client tests. Its three writes were read for the two faults found on Fact Review, a
failure that shows nothing and the browser's own `Failed to fetch` printed as the reason. Neither was
there: refile, re-import and retry each catch and state the failure in a `role="alert"` line beneath
the row that made it.

**What was wrong, and is fixed.** When the server could not be reached, each write said something
of its own: `That document could not be refiled.`, `That file could not be imported.`, `That import
could not be retried.` None of them said the write never arrived or that trying again was the way
out, and none went through `failureText`, which is the case the previous entry's revisit line
names. All three now use `failureText`. So does the shared import picker, which the Documents and
Overview headers both use and which had the same fallback.

Fifteen client tests in `tests/client/documents.test.tsx` cover refile, re-import, retry and the
header import: what each write sends, that opening the refile row or choosing a file writes
nothing, and the server's reason or the unreachable line beneath the right row. The four
unreachable cases fail against the previous code and nothing else does. The harness now records an
upload's form fields, so a test can read which document a re-import names.

**Left as it is.** The import picker's failure in the Documents and Overview headers is a boxed
line in the secondary text colour, where a row's refusal is `text-removed`. No screen specification
names a colour for it, and the download dialog's refusal, looked at in the previous entry and
accepted, is also secondary. The rule is not "every refusal is `text-removed`", so there was
nothing to bring it into line with.

**Not looked at.** Screen 8 was not opened in a browser for this entry. The change is text only and
the tests assert the text.

**Revisit if:** a design-system rule for the colour of a refusal is written, which would settle the
header line either way.

### [2026-09-22] Your record says when a write never reaches the server

Screen 4 had no client tests. Its four writes, creating a row, editing one, deleting one and
setting which renders an entry appears in, were read for the same faults as Documents.

**What was wrong, and is fixed.** Saving the form showed nothing at all when the server could not
be reached. The alert rendered only for a refusal the server sent, and the empty `catch` swallowed
everything else, so the form stayed open, the button went from `Saving…` back to `Save`, and there
was no sign the row had not been saved. It now states `failureText` followed by `Nothing was
saved.` in every case. The fields marked as needing attention still come only from a refusal,
because a write that never arrived names none. Delete said `That employer could not be deleted.`
when the server could not be reached, and now uses `failureText`; the `409` that counts what is
still attached was already shown in the server's words. The Appears in checkboxes said `That
setting was not saved.` for every failure, dropping the server's reason. The line now keeps that
sentence and follows it with `failureText`.

Fifteen client tests in `tests/client/record.test.tsx` cover adding, editing and deleting an
employer and its Appears in checkboxes: the whole row each save sends with the day pinned to `01`,
the stored values an edit did not touch, the `422` that marks a field, the `409` counts refusal,
that Cancel writes nothing, that Add for a role waits for an employer, and the unreachable line on
each write. The five unreachable and reason cases fail against the previous code and nothing else
does.

**Left as it is.** The delete refusal is a boxed line in the secondary text colour. It was written
for the `409`, but a server error or an unreachable server now lands in the same box. No screen
specification names its colour, and changing it would be a decision rather than a fix.

**Not looked at.** Screen 4 was not opened in a browser for this entry. The tests exercise
employers only; roles, projects, education and certifications run through the same form, delete
and checkbox code.

**Revisit if:** a design-system rule for the colour of a refusal is written, which would settle the
delete box and the header import line together.

### [2026-09-22] Overview and Skills say when the server cannot be reached

Screens 3 and 7 had no client tests. Their writes, Generate on the Overview and the one curation
save on Skills, were read for the same faults as Documents and Your record, and so were their first
reads.

**What was wrong, and is fixed.** Generate said `Generation could not be started.` when the server
could not be reached, and now uses `failureText`; a refusal was already shown in the server's
words. The Skills save said `That change was not saved.` for anything that was not a refusal, and
showed a refusal's message alone, which did not say the change was lost. It now states `That change
was not saved.` followed by `failureText` in every case, as the Appears in line on Your record does.
The screen still re-reads after a failed save, so the list shows what is stored. On both screens, a
first read that failed left the page on its loading text for good, because the loading branch was
taken whenever there was no data. Each now shows `failureText` in an alert when the read has failed
and there is still nothing to show.

Eight client tests in `tests/client/overview.test.tsx` cover Generate: the document it asks for
and the proposal it opens, the refusal, the unreachable line, that a second press clears the last
failure, that a document with no usable facts or no builder offers no write and says why, that a
waiting proposal is opened rather than asked for again, and the failed first read. Nine in
`tests/client/skills.test.tsx` cover the whole list each change sends: a candidate added to the
group chosen, a new group that writes nothing until its first skill, an emptied group dropped, a
skill and a group moved, a rename on blur, the refusal shown in the panel where the change was made
followed by a re-read, the unreachable line, and the failed first read. The four unreachable and
failed-read cases failed against the previous code and nothing else did; the refusal case was
tightened to the new sentence after the fix.

**Left as it is.** The Skills save line is in the removed colour and the new failed-read line is in
the secondary text colour, taken from the Documents failed-read line. The Documents failed read
still says `Your documents could not be loaded.` when the server cannot be reached rather than
`failureText`. It was outside this change.

**Not looked at.** Neither screen was opened in a browser for this entry. The empty Overview, the
active import banner and the Backup link are not tested.

**Revisit if:** a design-system rule for the colour of a refusal is written, which would settle
these lines with the others.

### [2026-09-22] The Documents listing says when the server cannot be reached

The previous entry left one line as it was: when the Documents listing could not be read and the
error was not a refusal, the screen said `Your documents could not be loaded.` rather than that the
server could not be reached. It now shows `failureText`, as the other screens do. A refusal was
already shown in the server's words and still is. The screen did not share the loading fault the
Overview and Skills had, because it checks for a failed read before it checks for data.

Two client tests in `tests/client/documents.test.tsx` cover the failed listing: a refusal shows the
server's message and an unreachable server shows the unreachable line, each in place of the list.
The unreachable case failed against the previous code and the refusal case did not.

**Left as it is.** The line keeps the secondary text colour.

**Not looked at.** The screen was not opened in a browser for this entry.

### [2026-09-22] The Overview keeps its sidebar when it cannot load, and a Record save failure sits beside Save

The failed-read and unreachable lines on Your record, Documents, Overview and Skills were looked at
in Chrome for the first time, with only Vite running and `fetch` stubbed so nothing reached a
server. Documents, Skills and the Record inclusion and delete lines rendered as intended. Two did
not.

**The Overview stranded the author.** Its loading and failed states returned a bare full-screen
line, and the sidebar was rendered only once the overview had loaded. A failed read left one line
of text on an empty page with no way to another screen short of reloading. The sidebar now renders
in every state, and the loading and failure lines are centred in the content area beside it.

**A Record save failure was out of view.** The `Nothing was saved.` line sat at the top of the
entry form. With one employer on the screen, Save was already below the fold of an 836 pixel
window, so the author scrolled to Save, clicked, and saw nothing change: the line was about 600
pixels above them. The line now follows the fields, directly above Save. The field highlights of a
`422` stay on the fields.

Two new client tests and three extended ones cover this. `tests/client/overview.test.tsx` asserts the sidebar and its Record
link on a failed read, and the sidebar while the overview is loading. `tests/client/record.test.tsx`
asserts, in the create refusal, create unreachable and edit unreachable cases, that the alert
follows every field in document order. jsdom has no layout, so order stands in for position. All
five assertions failed against the previous code.

**Left as it is.** The Skills failed-read line sits at the page padding rather than in a centred
column as the Documents one does. It is visible and inside the shell, so it was not changed.

**Worth knowing for the next look.** Chrome reports a background automation tab as hidden, and
TanStack Query pauses a failed query's retries while the page is hidden, so a failed read stays on
its skeleton until the tab is made visible. Overriding `document.visibilityState` and dispatching
`visibilitychange` resumed them. A tab the author is looking at reaches the failure line after its
retries.

### [2026-09-22] A failed read on Documents, Overview and Skills offers Retry

The failed-read lines on Documents, the Overview and Skills said `The server could not be reached.
Try again.` with nothing on the screen to try again with. Only a reload read again. Every other
failure state in `docs/10` carries its way out, such as the ghost `Retry` on a failed import and
Try again on a failed generation, so these now do too. The author chose a control over rewording
the line.

**What changed.** A shared `ReadFailure` component (`src/client/components/read-failure.tsx`)
renders the line as the alert and a ghost `Retry` button beside it, which refetches the query. The
line comes from a new `readFailureText` in `src/client/api.ts`: the server's message for a refusal,
and `The server could not be reached.` otherwise, without `Try again.`, because the button is the
way to try again. `failureText` is unchanged for writes, where `Try again.` means press the same
button, and pressing it is a real retry.

**Retry has no disabled state.** A query that has never returned data goes back to pending when it
is fetched again, with its error cleared (`fetchState` in `@tanstack/query-core` 5.101.4). The
screen shows its loading state while Retry reads and the button is not on screen to be pressed
twice. A disabled `Retrying…` state was written first and its tests could never see it, so it was
removed.

Nine client tests cover this, three per screen in `tests/client/documents.test.tsx`,
`overview.test.tsx` and `skills.test.tsx`: the unreachable line without `Try again.`, Retry reading
again and showing the content once it arrives with no write made, and the loading state returning
while Retry reads. All nine failed against the previous code.

**Looked at in Chrome**, with only Vite running and `fetch` stubbed. On all three screens the line
and `Retry` render side by side, and Retry brought the list or the overview up once the stub
answered.

**Left as it is.** The Refile row's `Your projects could not be read. Try again.` keeps its wording.
Opening the row again reads the projects again, so there the words are true.

### [2026-09-22] Documents keeps its list when a later read fails, and docs/10 names the failed read

`docs/10` said nothing about a failed read on Documents, the Overview or Skills. Each screen's
States table now has a `Could not be read` row naming the line, the `Retry` beside it, the loading
state it returns to, and that only a first read shows it.

Writing those rows found that the previous entry's reason for Retry having no disabled state holds
only for a first read. `fetchState` in `@tanstack/query-core` 5.101.4 clears the error and returns
the query to pending only when it has no data. When a query that has data fails a later read, the
data stays and the status becomes `error`, and a Retry then leaves the status at `error` while it
reads. The Overview and Skills show their content whenever they have data, so there the failure
line only ever follows a first read. Documents checked for the error before it checked for data.
The listing polls while an import runs and is read again after a refile or re-import, so one of
those reads failing after its retries replaced the list the author was watching with the failure
line, and its Retry stayed on screen while it read.

Documents now checks for data first, as the other two do. A later read that fails leaves the list
on screen, and the next read that succeeds brings it up to date. A first read that fails shows the
line and Retry as before.

A client test in `tests/client/documents.test.tsx` loads the list, refiles a document, fails the
read that follows, and asserts the list is still on screen with no failure line or Retry. It failed
against the previous code.

**Left as it is.** A later read that fails says nothing on any of the three screens. The list or
the overview may be out of date until a read succeeds, and nothing shows that.

**Not looked at.** The screen was not opened in a browser for this entry.

### [2026-09-22] The Overview's import row names the document

`docs/10` Screen 3 says the import-in-progress row shows the document and its progress. It showed
the progress only: the line read `Importing a document`, because `GET /api/overview` returned the
`GET /api/imports/:id` body for the running version, and that body has no filename. Fact Review
gets the filename from the source text it reads, so the import status never needed one.

The overview now adds `filename` to `activeImport`, read from the source document under the same
`user_id` filter as every other query. The import status route is unchanged. The row reads
`Importing`, then the filename in a chip, then `review is open`, and `docs/07` §8 and the Screen 3
States row now say so.

Client tests for the row, the empty record and the backup link were committed first. The row's
tests now assert the filename and failed against the previous screen. A server test in
`tests/record.test.ts` holds extraction open, reads the overview while the import runs, and asserts
the filename. It failed against the previous route. The older test beside it only checks the
counts when its read happens to land during extraction.

**Not looked at.** The row was not opened in a browser for this entry.

### [2026-09-22] The Overview's import row holds a long filename on one line

The previous entry left the row unlooked at. Opened in Chrome with the fetch stubbed, a short
filename read as intended. A long one did not. At about 100 characters the `2 / 5` counter sat
against `review is open` with no space between them. At 142 the chip wrapped to two lines,
`review is open` broke, and the counter wrapped to `2 /` over `5`. A filename is whatever the file
was called when it was uploaded, so a name that long is possible.

The filename is now the only part of the row that gives way. It is cut short with an ellipsis and
carries the full name as a `title`, so hovering shows it. `Importing`, `review is open` and the
counter keep their width and stay on one line, with a 12px gap before the counter.

The first attempt showed why the row itself also needs `min-w-0`. The row is a grid item in the
content column, and a grid item is never narrower than its content unless told otherwise. Once the
filename could no longer wrap, that minimum became the whole name, and the row grew to 1176px in a
940px column and ran off the side of the page.

Checked in Chrome at 142 characters and with a short name. At 142 the row is 940px wide and one
line high, the name ends in an ellipsis, and the page does not scroll sideways. The short name shows
in full, as before. The client test for the row asserts the `title`. The layout itself has no test,
because jsdom does no layout.


### [2026-09-22] A failed later read on Documents, Overview and Skills says the screen may be out of date

The previous entry left a later read that fails saying nothing on these three screens. The content
stayed on screen with nothing to show it might be old. The Overview and Skills do not poll and do
not read again on focus, so after a failed read they stay as they were until the next change made
on them or the next visit more than five seconds later (the client's `staleTime`). Documents polls
only while an import runs.

**What changed.** A `RefreshFailure` component beside `ReadFailure` in
`src/client/components/read-failure.tsx` renders one dim line, `Could not refresh:`, the reason from
`readFailureText`, and `What is shown may be out of date.`, with a ghost `Retry` beside it. Each
screen shows it at the top of its content when the query has data and is in error: above the list
on Documents (and above the drop target when the list is empty), above the panels on Skills, and
at the top of the Overview, both the populated record and the empty one. The author chose the
wording, the Retry and the placement.

**A status, not an alert.** Nothing the author did failed. The line is `role="status"` in
`text-smaller text-text-dim`, fainter than the first-read line, which is an alert in the secondary
text colour.

**Retry is disabled while it reads.** A query that has data keeps its error while it is read again
(`fetchState` in `@tanstack/query-core` 5.101.4 resets the error only when there is no data), so
this line and its Retry stay on screen during the read. Retry is disabled with `Retrying…` until
the read settles. This is the case the first-read Retry does not have.

**The wording avoids "stale".** The app already uses stale for a document with new facts since it
was generated and for a curated skill that no fact or certification names any longer, so a
failed read says out of date instead.

Eleven client tests cover it, four on Documents and on the Overview and three on Skills: the line
with the content kept, the server's reason for a refusal on Documents, the empty record on the
Overview, Retry reading again and the line going once a read succeeds with no write of its own,
and Retry disabled with the content kept while it reads. The Documents test from the previous
entry that asserted no Retry after a later read was replaced, since this reverses it. All eleven
failed against the previous code at the missing status line.

**Looked at in Chrome**, with only Vite running and `fetch` stubbed. On all three screens the line
and Retry sit side by side above the content with no page overflow. On the Overview the line
appeared once the client's retries ran out, about five seconds after the read began, Retry was
disabled with `Retrying…` while a read hung, and Retry against a working stub removed the line
and kept the overview. The empty Overview was not looked at.

### [2026-09-22] Fact Review's two finish buttons share one refusal

`Finish review` in the header and `Add N facts to record` in the rail footer make the same call,
and each said a refusal beside itself. Each kept its own copy of that refusal, so pressing one did
not clear the other. Seen in Chrome: a refused press on the footer, then a refused press on the
header, left both lines on screen. With the same reason twice that is noise; with a different
reason the second time, the footer would go on stating a reason the server no longer gives.

The refusal now lives once, on the screen, with the button it came from. Each press clears it, and
a refused press puts it beside the button that was pressed, so there is at most one finish refusal
on screen and it is always the latest. A finish that succeeds goes home, as before.

Two client tests cover it, one per order of pressing, each refused with a different reason the
second time. Both failed against the previous code with the first reason still on screen.

**Looked at in Chrome**, with only Vite running and `fetch` stubbed, before the change: the footer
refusal sits between the shareable, private and promotion counts and the button, in `text-removed`,
and the header refusal sits left of `N of M reviewed`. This closes the footer look left open by
"[2026-09-21] Every refusal alert is looked at in a browser, and a Fact Review card says when a
decision fails". After the change, a refused footer press and then a header press refused with a
different reason left one line on screen, the second reason beside `Finish review`.

**Revisit if:** a third control on Fact Review finishes the review.

### [2026-09-22] Record's forms start required choices unchosen, and a field keeps its height

Looking at Record's five forms in Chrome, with only Vite running and `fetch` stubbed, turned up
three things. Only the Employers form had been seen in a browser before.

- **A new row's required selects answered for the author.** A new role came up on the first
  employer, a new education on `卒業 · Graduated` and a new employer on `正社員 · Full time`, so a
  row saved without touching them carried a value nobody chose. For education this contradicts
  "[2026-08-12] Bootstrap flow: entity extraction from documents the author already holds", which
  says `outcome` stays unset until the author chooses, because a withdrawal printed as 卒業 is a
  misrepresentation. All three now open on an unchosen `未選択 · Choose one` entry, the same mechanism Level
  already used. Left alone, the field is sent as nothing and the server refuses it with the field
  named. An existing row still opens on its stored value.
- **Education's end month was labelled optional** while its hint said it is required unless the
  outcome is 卒業見込. The label no longer says optional; the hint states the exception.
- **A control grew to match its neighbour.** Each field is a small grid, and a field beside one
  with a hint or an error line was stretched to the row's height: 36px boxes became 41 to 48px, on
  every form. The field's grid now packs its rows to the top. Measured again in Chrome after the
  change, every text, month, number and URL box is 36px, including beside an error line.

Four client tests cover the first two, one per select and one for the label. All four failed
against the previous code. jsdom has no layout, so the height is covered only by the measurement
above.

**Not changed:** a native select renders at 33px beside 36px inputs. That was there before, and
it was left alone.

**Also looked at in Chrome**, closing what "[2026-09-22] A failed later read on Documents,
Overview and Skills says the screen may be out of date" left open: on the empty Overview the
`Could not refresh` line and Retry sit centred above `Your record is empty`, and Retry against a
working stub removed the line.

**Revisit if:** a form outside Record gains a required select.

### [2026-09-22] A native select takes the form control height as a minimum

"[2026-09-22] Record's forms start required choices unchosen, and a field keeps its height" left a
native select at 33px beside 36px inputs. Measured in Chrome 153: the select carries `text-ui`, and
its computed line height is still `normal`, so it gets about 15px of line box where an input gets
18.2px. The class is not the problem; Chrome does not apply it to a select drawn with its native
appearance. `appearance: none` and `appearance: base-select` both measured 36.2px, but the first
drops the native arrow and needs a chevron of our own, and the second is Chrome only and changes
the popup.

`docs/05` §3 gains **form control height: 36px**, the height an input already takes from `text-ui`
with 8px vertical padding and a 1px border, as `--spacing-control`. The shared control classes on
Record and Skills and `SELECT_CONTROL` (Documents' refile row and the import picker) carry
`min-h-control`. Inputs are unchanged at 36.2px; a textarea is taller anyway.

**Looked at in Chrome**, with only Vite running and `fetch` stubbed, after the change: every
select on Record's five forms measures 36px beside 36.2px inputs. The `SELECT_CONTROL` string, which
Skills' class now matches, measured 36px enabled and disabled on an injected element, not on its own
screens. jsdom has no layout, so no test covers this.

**Revisit if:** a select is styled from a class other than these three, or a browser starts
honouring the select's line height.

### [2026-09-23] The select height is measured on Documents and Skills themselves

"[2026-09-22] A native select takes the form control height as a minimum" measured the
`SELECT_CONTROL` string on an injected element, and left Documents' refile select and Skills'
candidate select unmeasured on the screens they actually appear on. Both were looked at in Chrome,
with only Vite running and `fetch` stubbed to throw on any request that was not a GET, so nothing
was written.

Documents' refile row measures 36px. Skills' `Add to` measures 36px enabled with two groups, and
36px on every row when there are no groups and it is disabled. The import picker's confirmation
row, the third user of the string and reached by setting a file on the input rather than by
importing one, measures 36px as well. Each reports `min-height: 36px`, `line-height: normal` and
`appearance: auto`, which is the shape the injected element gave.

Nothing changed. jsdom still has no layout, so there is still no test.

On the refile row the 36px select stands taller than its own `Cancel` (25.05px) and `Refile`
(28.7px). `docs/05` §3 sets 36px as the form CONTROL height and those are text buttons, so this is
recorded and not fixed.

**Revisit if:** the refile row's alignment is worth giving a button a height, or a fourth select is
styled from a string other than these three.

### [2026-09-23] The fourth select is an inline control, not a form control

"[2026-09-23] The select height is measured on Documents and Skills themselves" left open a
"revisit if": a fourth select styled from a string other than the three shared ones. That select
exists. It is Fact Review's employer picker, `EmployerPicker` in
`src/client/screens/fact-review.tsx`, styled from its own string with no `min-h-control`. It was
looked at in Chrome, with only Vite running and `fetch` stubbed to throw on any request that was
not a GET, so nothing was written.

It measured **23.00px**: `min-height: auto`, `line-height: normal`, `appearance: auto`, 11px text,
4px vertical padding, 1px border. So the form control height never reached it, and it was also not
standing with anything else on its own card. The `WORTH` and `WHO` segmented tracks directly above
it, which with it make the card's three labelled rows, measure 28.70px each; `Reject` measures
31.05px and `Accept` 26.70px.

`docs/05` §3 sets 36px as the height of a control in a **form**, and this is not one. The comment
over `EmployerPicker` says why it is a select at all: employers are data and there may be any
number of them, where provenance and disclosure are fixed vocabularies. It is the data-driven
stand-in for the segmented control beside it, so the height it owes is the segmented track's.

`docs/05` §3 gains **inline control height: 28px** as `--spacing-control-inline`, and the select
carries `min-h-control-inline`. **Looked at in Chrome after the change**, the select measures
28.00px beside the two 28.70px tracks. 28.70px is not a declared value anywhere: it falls out of
the track's 2px padding and 1px border around a 22.70px segment. The spacing scale has no 28.70 and
nothing off-scale ships, so the value is 28px, composed 14 + 14, and the 0.7px does not read.

Not 36px, which would have made the select the tallest thing on the card by 5px over both tracks
and over `Reject`, repeating on Fact Review the mismatch the previous entry recorded on the refile
row. jsdom has no layout, so there is still no test.

One number here disagreed with a doc. The segment measured 4px of vertical padding, from `px-8 py-4`
in `src/client/components/ui.tsx`, where `docs/05` §7 said `padding 3px 8px`. 3px is not on the
spacing scale, so the doc was the drifted one and §7 now reads `padding 4px 8px`, for the segment
and for the filter pill, which is built from the same `px-8 py-4`. The arithmetic above uses the
measured 4px.

**Revisit if:** a fifth select is styled from a string other than these four, or the segmented
track's construction changes and 28px stops standing with it.

### [2026-09-23] The three radii §7 declares that no radius token has

Correcting §7's segment padding in the entry above left the rest of that block unread. Three of its
radii disagree with the code, and all three disagree the same way.

| `docs/05` §7 | built from | is |
| --- | --- | --- |
| Editable text (fact claim) `radius 5px` | `rounded-control` | 6px |
| Filter pill `radius 5px` | `rounded-control` | 6px |
| Progress bar `radius 3px` | `rounded-mark` | 2px |

`rounded-control` is `src/client/components/ui.tsx:247` for the pill and
`src/client/screens/fact-review.tsx:601` and `src/client/screens/version-edit.tsx:434` for the two
editable text controls; `rounded-mark` is `src/client/components/ui.tsx:197`. This was read, not
looked at in Chrome. A radius here is not composed the way the 28.70px track was: it is a named
token, `--radius-control: 6px` and `--radius-mark: 2px` in `src/client/theme.css`, which is the same
6px and 2px §4 declares. Reading it is exact and a browser would add nothing.

§4 sets the radius scale at 2, 4, 6, 8, 10 and 50%. 5px and 3px are not on it, and no utility
yields them, so the doc was the drifted one in all three places, as it was for the padding. §7 now
reads 6px, 6px and 2px.

The rest of §7 was read against the code in the same pass and agrees: the segment's `radius 4px` is
`rounded-chip`, the editable text's `padding 2px 4px` and `margin-left -4px` are `px-4 py-2` and
`-ml-4`, and the scrollbar's 10px width, 3px border and 6px thumb radius are those literals in
`src/client/theme.css`. §5's `Icon` button row also carries a `radius 5px`, and it is left alone:
`Variant` in `src/client/components/ui.tsx` is `primary | secondary | ghost | bare`, so that row
specifies a control that does not exist yet and disagrees with nothing.

**Revisit if:** the icon button gets built, or a fourth radius off the §4 scale is written into a
doc.

### [2026-09-24] The IPv4 shape stays, and a version string is the cost

Issue #28 finding 3. `src/pipeline/scrub.ts` marks an IPv4 address Private, and `11.2.0.4` is an
Oracle patchset version that is also a syntactically valid address. Octet-range validation changes
nothing, because every octet is in range, and a five-part version such as `19.3.0.0.0` matches as
well, since the boundaries let the pattern take its first four parts. Telling a version from an
address needs the words around it, which is a different kind of test from every other shape in the
list. Findings 1 and 2 were strict improvements and landed in 93cc82e. This one was a decision.

**The shape stays as it is.** The asymmetry the file's own comment states settles it: an
over-cautious résumé costs a sentence, and the alternatives both buy their precision by letting a
real address through.

Measured before deciding. Four candidate facts are held Private by this shape, all four by the same
literal `11.2.0.4`, which appears five times across them. Each of the four matches this shape and no
other, so nothing else is holding them. The two remaining Private facts in the record match no shape
at all now that findings 1 and 2 are fixed. The 2026-09-06 entry above had already called this
collision when it recorded the widened shape list, and this entry is the part it left open.

A version cue before the run, meaning a product name or `version` or `release`, needs a window of 48
characters to cover all five occurrences; at 24 characters it misses the one whose nearest product
name sits further back in the sentence. At 48 characters that same rule stops the block firing on a
genuine internal address written 48 characters after the word `Oracle`, and these are Oracle
migration documents, which say the word in nearly every sentence. It trades a rule that runs in code
for a heuristic that fails open in the one genre of source this record is made of.

Narrowing the shape to RFC1918, loopback and link-local is deterministic, and it does stop both
`11.2.0.4` and `19.3.0.0.0`, neither of which is in a private range. It costs the code-level block
on public addresses, which a lookup attributes to an organisation, and it does not even remove the
collision it is for: Oracle's own 10.x patchsets sit inside `10.0.0.0/8`, so `10.2.0.4` would keep
matching.

The accepted cost, stated plainly. A version string inside a claim sends that fact to Private, where
no render reaches it, and the author reclassifies it by hand in Fact Review, whose disclosure select
is `src/client/screens/fact-review.tsx:630` against `PATCH /facts`. The four rows above were
reclassified to Restricted on this date. A parser change would not have rewritten them in any case:
fact quote offsets index into a source document version and a version is never re-extracted in
place.

One thing Fact Review cannot correct. `facts.is_client_identifying` still reads true on those four
rows and is not in the `PATCH /facts` body (`src/server/routes/facts.ts:25`), so the author has no
control for it. Nothing gates on the column today: it is returned by the API and shown, and no
generation or render path reads it.

**Revisit if:** a source document carries a real internal IPv4 address, or the number of facts this
shape holds grows past what reclassifying by hand absorbs, or `is_client_identifying` gains a reader
that acts on it.

### [2026-09-25] The proxy wedge was a sleeping laptop, and the suite now says so

Supersedes the framing of "[2026-09-18] The proxy wedge gets a clock and a capture, not a fix" and
of the 2026-09-21 entry that extended it to the dev worker. Neither is edited. What they built
stays; what they said the fault was does not.

**There was no wedge.** An investigation of #25 lined every recorded stall up against the machine
sleeping mid-run. Sleep suspends vitest, workerd and the Docker VM together, and the test timers run
on a clock that keeps counting through it. macOS wakes briefly (a DarkWake of about five seconds,
every thirteen to seventeen minutes on this Mac) and each wake fires the overdue timer of the test
in flight, which fails with `Test timed out in 30000ms` before the machine sleeps again. So a run
loses about one test per file per wake, fails no assertion, and looks hung. Every one of the
seventeen over-long failures in the project's history, 303 to 1,080 seconds against a 30 second
timer, has that shape. A timer cannot report 1,080 seconds unless the process was not running.

**The proxy was healthy throughout.** The capture taken during the 2026-09-18 stall had it answering
in 42ms before any restart, which the 2026-09-19 entry recorded as "one apparent wedge" without
reaching the conclusion. On 2026-09-13 two restarts made while the machine still slept changed
nothing, and the restarts that "worked" were the ones made once someone was back at the machine. The
20 idle backends read as a full pool are the proxy's resting state after any run. In a lab stack,
freezing only the test processes, with the proxy and Postgres never touched, reproduced the stall
with failure durations equal to the freeze, and the next run passed with no restart.

**A proxy that really stops answering looks different, and the checks already tell them apart.**
Pausing the proxy container produced failures at about 30,000ms, not at the length of the pause, and
the dev-worker watch printed its "has not answered" report within about six seconds. It printed
nothing in any of the frozen-process runs. So the three second clock on the suite's first query,
the capture script and `src/server/db/proxy-watch.ts` all stay. Their messages no longer call what
they see issue #25 or a known proxy fault; they say what was observed and keep capture then restart
as the steps for it.

**The suite names the sleep.** `tests/sleep-watch.ts` runs a one second unref'd interval in the main
vitest process, started first in global setup. A tick more than ten seconds late is a process that
was suspended: it is reported at once, and every gap is repeated at teardown beside the failures it
explains, saying the machine slept, that the timeouts run as long as the sleep, that it is not the
proxy or the database, and that nothing needs restarting. Checked by freezing the vitest process
tree for 45 seconds mid-run: one report on waking, the same summary at the end, six tests failed at
about 45,000ms, and no proxy-watch report. Nothing in the repo can stop a closed lid from sleeping
the Mac, and `caffeinate -i` only prevents idle sleep, which this Mac has not been doing.

**The run is not cancelled on a gap.** Vitest hands global setup the project, so it could cancel the
run on the first gap. Sleep while files are transformed and imported fails nothing, and cancelling
there throws away a good run.

**Global setup reaches the same proxy as the tests.** It hardcoded `http://localhost:4444/sql`
while `createDb` honours `proxyPort` in the connection string, so a `TEST_DATABASE_URL` naming a
second stack ran the tests against it and the schema drop and migrations against the default one.
Both now take the endpoint from `src/server/db/local-proxy.ts`.

**Not done, because nothing leaks and nothing is exhausted:** raising the proxy's pool size,
sending `Neon-Pool-Opt-In`, running a single worker, or closing pools in teardown. The image digest
pin stays, on its own merits rather than as a #25 suspect.

**Revisit if:** a stalled run shows failures at about 30,000ms, `select 1` through the proxy gets no
answer, and `pmset -g log` shows no sleep in the window. That has not happened once, and it is the
case the capture exists for. Also if a real lid-close sleep ever leaves the proxy unable to answer
after waking, which the frozen-process runs could not model; the watch would then need a probe after
each gap.

### [2026-09-25] A local browser signs in through `npm run dev:session`, which lives outside the app

Agents running the app by hand had no way past the Google sign-in, and checking a UI change in a
real browser is required. Tests already get past it: since the 2026-09-02 entry the suite runs a
local OIDC issuer as a fixture and walks Better Auth's own sign-in path. What was missing was that
same walk for a browser.

**Decision.** `npm run dev:session` (`scripts/dev-session.ts`) signs a fixed local test user,
`dev-session@example.invalid`, in against the development database and hands the cookie to a
browser. It runs the suite's own code for this: the issuer in `tests/helpers/oidc-issuer.ts` and the
walk and cookie jar in `tests/helpers/sign-in.ts`, split out of `oidc.ts` and `harness.ts` so they
carry no `cloudflare:test` import, and the harness now calls the same functions. Better Auth sets and
signs the cookie in the script's process, with the secret from `.dev.vars`, so the running dev
worker accepts it. Nothing in the script signs a cookie itself. The same user is reused on every run,
because Better Auth finds the account by the fixed provider subject.

**Consistent with the 2026-08-30 entry, not an exception to it.** That entry refused a sign-in
bypass in shippable code, because the app is publicly reachable and a test-only route would be a
hole. This adds no route, flag, binding or code path to `src/`, and nothing under `src/` imports the
script. The issuer claims Google's origins only inside the script's own Node process, for the length
of one walk. A deployed Worker has nothing to reach. No variable is added to deployed configuration.

**The guard runs before anything is written.** The script reads `.dev.vars` and nothing else, since
that file is the project's existing local counterpart of Workers secrets. It refuses when
`NODE_ENV` is `production`, when `DATABASE_URL` is not the local Postgres (the same host reading
`tests/database-guard.ts` uses, so the docker-compose `postgres` service counts as local) or names
`track_record_test`, and when `BETTER_AUTH_URL` is not an `http://` origin on this machine. That last
one is the signal that the secret beside it is local, because a deployed secret is paired with a
deployed origin. It also refuses an empty secret, and an allowlist without the dev-session address,
because the session middleware checks the invite gate on every request. The allowlist is not
relaxed. The address is added to the local `.dev.vars` by hand, once.

**Why the auth surface and not the whole app.** The script runs under Node through `tsx`. The app
imports the 履歴書 template as a `.docx` Data module, which only wrangler and Vite can load, so the
script builds `createAuth` from `src/server/auth.ts` and calls its handler. That is what
`/api/auth/*` hands every request to. The suite covers the other half: `tests/dev-session.test.ts`
walks the same function through the full Hono app and requires the app's session probe, which the
SPA checks before it shows a signed-in screen, to accept the cookie.

**Handoff.** The script prints the cookie's name, value, domain and path, the Vite URL to open, a
`document.cookie` line for a tool with only an `eval` (chrome-devtools-axi), and a
`page.context().addCookies(...)` line for Playwright MCP's `browser_run_code`, which cannot read
files. It also writes a gitignored Playwright storageState at `.dev-session/storage-state.json` for
`--storage-state`. It probes the running worker and says whether it accepts the session. Both
browser paths were checked by hand on this date: each opened the sign-in screen without the cookie
and the signed-in `/profile` screen with it.

**Revisit if:** Better Auth gains a per-provider issuer URL (the 2026-09-02 entry's own trigger), or
the app stops importing a Data module, so the script could walk the full app rather than the auth
surface.

### [2026-09-26] The local session helper uses the host development endpoints

This supersedes the host acceptance in the 2026-09-25 local browser entry. The helper runs under
host Node, so its database URL cannot use the Compose-only `postgres` service name. It accepts the
host-reachable local database names and refuses that service name before creating a session.
`BETTER_AUTH_URL` must be exactly `http://localhost:8787`, the worker target of Vite's API proxy.
The printed browser URL and the session probe therefore address the same worker.

### [2026-09-28] The back catalogue is the next feature, and it is imported into production

The planning of 2026-09-28 chose the next feature and settled how it runs, along with the open
questions on #33 and #34. The author took the recommended option on every question, with no notes.
This entry and the five after it are the record of those answers.

**The next feature is the back-catalogue import, the core of M3.** The per-employer portfolios (10
documents, 4,405 paragraphs across four employer folders, scanned 2026-09-06) come into the record.
Their overlap with facts already accepted is resolved as they arrive, and the 112 facts of the
2026-09-04 import are re-graded. Every render today is built from one narrative document, and this is
the step between "the app works" and "I switched" (`docs/01`). The alternatives were the go-live
track, quick capture (S12) and the LinkedIn render. Go-live goes ahead anyway through #34. Quick
capture adds a sentence at a time to a record still missing most of its evidence.

**It lands in production, after go-live.** The bulk run waits for #34 and for the production
environment the owner provisions. Several hundred author-reviewed facts are the most expensive thing
this project will hold, and production gives them point-in-time restore. Bulk import is also the job
the Cloudflare Workflow exists for, and locally an import runs inline, so a local bulk run would
leave the real Workflow untested. Importing locally now and moving the database at go-live is the
fallback if go-live slips. It was not chosen.

**One document at a time, through today's Documents screen.** Flow 8's queue and the Message
Batches path stay unbuilt. The first portfolio's recorded token usage decides whether either is
worth building for the rest. Ten documents do not justify a queue before one has been measured, and
the usage columns make the measurement free.

**Extraction effort is measured before it is changed.** The first portfolio is imported at today's
settings, adaptive thinking at effort `high` (`src/model/providers/anthropic.ts`). Its chunk rows
record the tokens. The 2026-09-06 entry left lowering effort as "an open decision that wants
numbers", and it is taken against those numbers in an entry of its own.

**Done means the evidence is complete.** Every portfolio is imported and reviewed, every flagged
conflict is resolved, the 112 are re-graded, and all five renders are regenerated and accepted.
Quick capture comes after that. The date the author stops hand-editing the corpus stays the success
criterion in `docs/01`. It is the author's to declare when it happens, and it is not a build
criterion.

The work is five draft issues, labelled `needs-triage` until the author confirms them: #35 (the
document-level employer and the first portfolio), #36 (overlap flags), #37 (re-grading the
112), #38 (the remaining portfolios) and #39 (the renders and closing the docs).

**Revisit if:** go-live slips far enough that waiting costs more than the fallback does, or the first
portfolio's token count makes one document at a time the wrong shape for the other nine.

### [2026-09-28] A portfolio outranks the narrative, and overlap is flagged on the card

PRD §8 requires two documents that assert different numbers for the same thing to be surfaced as a
conflict, never resolved last-write-wins. `docs/03` §11 #1 deferred it because it needs a notion of
"the same thing" across documents, and M1 had one document. The back catalogue is where the case
finally arises: the 112 narrative facts are a first-person retelling of the portfolios.

**The portfolio wins.** When a portfolio restates something a narrative fact already says, the
author keeps the portfolio's fact and rejects the narrative one, so the citation points at the
primary case study rather than at a retelling. The rejected fact is retained like every rejection,
so nothing is lost. First-accepted-wins was rejected because it keeps the weaker citation. Keeping
both was rejected because it can count one achievement twice in a render.

**Overlap is flagged on the Fact Review card, and resolved by Accept and Reject as today.** Each
candidate shows the existing facts at the same employer that likely say the same thing. A likely
match whose number differs is marked as a conflict. There is no merge action and no new write path.
Exact-hash dedupe cannot do this, because the same claim in other words has a different hash.
Leaving it to the author's reading was rejected: about a thousand candidates across eleven
documents is more than memory holds. A resolve-and-merge action was rejected as more interface and a
new write path for the same outcome.

**How "likely the same" is computed is not decided here.** The options are a model call, a lexical
match or both, and the flag can be stored or computed on read. That is the spec question #36
opens with, and its answer gets an entry of its own. `docs/04`, `07` and `10` record the decided
behaviour and mark the rest as open.

**The 112 are re-graded during the overlap pass.** ADR-0002 made re-reviewing them a gate before M3
retires the old workflow. Each narrative fact is graded when it appears beside a portfolio fact. The
ones no portfolio matched are graded at the end, scoped by their import, which ADR-0002 notes is
possible. Grading all 112 first puts 112 cards ahead of the evidence that decides them. Grading them
all after the import risks slipping past the M3 claim. **Unverified:** whether an accepted fact's
provenance can be changed from today's Fact Review. #37 checks that first.

**Revisit if:** the flags are so frequent that the card becomes noise, or so rare that the author
keeps finding duplicates by reading.

### [2026-09-28] A document carries an employer, and the facts extracted from it start with it

Extraction never guesses an employer. Every extracted fact's `employerId` is null, and the author
sets it on the card (`docs/07` §6). A per-employer portfolio has exactly one employer, so picking it
hundreds of times per portfolio adds work and no judgement.

**The employer is set once, at import, on the document. Every fact extracted from it inherits it,
and each fact can still be changed on its own card** through the picker that already exists. The
per-fact picker alone was rejected for the hundreds of picks. Filing each portfolio under a catch-all
project per employer was rejected because it adds fake projects to renders. It also leans on
behaviour that is not uniform. `collectEditableRecord` (`src/server/services/version-edit.ts`) and
the attribution check resolve a fact's employer as `coalesce(facts.employer_id,
projects.employer_id)`, while `collectRenderInputs` (`src/server/services/render.ts`) passes the
fact's own `employer_id` and the project separately. **Unverified:** whether that difference has ever
produced a wrong filing.

**Not settled by the planning, and open until the author decides:** whether a document's employer
can be changed after import and, if so, whether its facts move with it the way they move on a
project refile; and which employer wins when a document's employer and its project's employer
differ. Whether inheritance is a copy onto each candidate or a read through the document follows
from the first answer, and #35 takes it from there.

**Revisit if:** a document turns out to span employers often enough that a single employer is wrong
more than it is right.

### [2026-09-28] The deploy check reads the build from the SPA shell, and no route is opened for it

`docs/12` §3 step 6 and §7 call for `GET /api/health`, returning 200 and the deployed commit SHA.
`docs/07` §1 and `docs/13` §3 say every route except `/api/auth/*` requires a session, and
deny-by-default with the auth callbacks as the only exception is one of the rules `AGENTS.md` calls
expensive to break. The two have disagreed since 2026-08-12. The route was never built, so nothing
depends on either reading yet. This entry reconciles them.

**No new public route.** The build bakes the commit SHA into the SPA shell. The deploy job fetches
`/`, compares that SHA with the commit it deployed, and asserts that an `/api/*` route answers `401`
without a session. That proves the static assets, the Worker and the auth middleware are live, which
is what step 6 was for, and "deny-by-default, auth callbacks only" is left as it is. A public health
route was rejected because it needs a named exception in `docs/07`, `docs/13`, the route enumeration
test and `AGENTS.md`, for a question the shell can answer. An authenticated health route was
rejected because CI would need a production session, which is a credential in CI.

The SHA in the shell is public, and so is every commit of this repository, so it discloses nothing.
The check does not prove the database answers: a `401` is decided before any query. The deploy
job's migrate step is what touches Neon.

`docs/12` §3 and §7 now say this. `docs/07` §1 and `docs/13` §3 already did, and are unchanged. How
the shell carries the SHA and which `/api/*` route the job probes are #34's to choose.

**Revisit if:** a check needs to prove the database is reachable from the deployed Worker, which
this one cannot.

### [2026-09-28] Production is rehearsed while empty, and then the record moves in by `pg_dump`

The hosted decision of 2026-08-12 and `docs/12` §1 put the real record in Neon `main`. In practice it
has lived in the local `track_record_dev` since 2026-09-04 ("The dev database now holds the real
record", in that date's first entry). Production has never been provisioned, and no document named
the gap or said how the record would cross it.

**The rollback and point-in-time-restore rehearsals are an issue of their own, #40, run on the
fresh production project before the record moves in.** `docs/12` §4 asked for them "on a dev branch,
before any real record exists to lose". A real record now exists, and §5's own table says dev
branches have no point-in-time restore. The empty production project is the only place a rehearsal
is both real and safe. The drills stay out of #34, which remains a CI change an agent can build,
because they are owner-run, one-off and sensitive to order. Rehearsing after the move was rejected:
it practises a restore on the only copy of the record. Until #40 closes, M1's exit criteria in
`docs/12` §4 and §5 are still open, whatever issue #1's closure says.

**The record moves by `pg_dump` of `track_record_dev`, restored into Neon `main`.** It is the only
lossless path. `GET /api/export` restores source-document versions as evidence stubs, so every
original would have to be re-imported. Starting production empty would throw away the model spend
and the hours of review. **The dump is made outside the repository, never committed, and deleted
once the restore is checked.** The rule that no database dump is ever committed forbids committing
one, not making one. The move is the owner's, because it needs the production `DATABASE_URL`.
#34 writes the procedure down: the order against the deploy job's migrations, and how the restore
is checked.

**Revisit if:** the record moves anywhere a second time. Nothing here should become a routine.

### [2026-09-28] The Playwright smoke clicks the sign-in button, then loads a prepared session

`docs/11` §2.9's browser half, #33, needed an answer to how a browser run signs in. The OIDC fixture
works by patching `globalThis.fetch` inside the worker isolate (`tests/helpers/oidc-issuer.ts`), so a
browser's redirect would go to the real Google.

**The test clicks the sign-in button and asserts that the redirect goes to Google with exactly
`openid email profile`. It then loads a Playwright storage state made by the code behind
`npm run dev:session` (`scripts/dev-session-core.ts`) and walks the rest of the path signed in.**
`tests/smoke.test.ts` already walks the server's sign-in end to end. What stays uncovered is the
bundle, the SPA mount and the button, and this covers all three with code that already exists. It
also automates `docs/11` §3 item 8. Intercepting Google's URLs and answering from the fixture was
rejected as the most harness code for coverage the server walk already gives. Skipping the button
was rejected because it leaves item 8 manual.

Two constraints go into #33's body as part of the build, not as decisions. The model is stubbed
through a test-only worker entry under `tests/`, with a wrangler configuration that has no
`[[workflows]]` binding, so imports run inline with the stub. `src/pipeline/workflow.ts` builds its
own seam from `createModelSeam(this.env)` and would otherwise call the real API, and `docs/11` §1
keeps any such switch out of `src/server`. And the test runs against the built SPA served by the
Worker's `ASSETS` binding, not the Vite dev server, or "static assets not served" stays uncovered.

**Revisit if:** Better Auth gains a per-provider issuer URL, which would let the browser walk the
whole sign-in against the fixture.

### [2026-09-28] The status, the register and three documents catch up with what was decided earlier

Plain corrections found while planning, each a statement the docs already contradicted. Nothing here
is a new decision.

- **`docs/03` §12.** Rows 6 and 7 shipped (#21, #22, #16) and row 3 was retired by the 2026-09-06
  entry ("No entity extraction was built and none is planned"), so all three leave the register, by
  its own rule. Row 1, cross-document conflicts, moves to M3 as #36. Row 4 now names this
  planning's trigger. Row 9 was a stray line outside its table and is folded into the paragraph above
  it.
- **`docs/09` Flow 7** was still labelled M2. The 2026-09-06 entry keeps the bootstrap import unbuilt
  and in reserve, and the heading now says so. Flow 8 names this planning's trigger.
- **`docs/specs/technical-verification.md`** still listed spike B as blocking M2. It closed on
  2026-09-08.
- **`docs/12` §5** described the restore drill as monthly and automatic. It is a manual command. It
  needs an export file from the author's signed-in session, so a scheduled job could not run it as
  written. Whether to automate it is not decided here.
- **`docs/12` §2** named a pre-commit hook that rejects known key prefixes. None is in this
  repository. `core.hooksPath` points at a machine-level hooks directory whose top-level hooks match
  no key pattern; its `lib/` was not read, so whether it covers this is **unverified**. GitHub secret
  scanning and push protection are enabled on the repository.
- **`docs/00-status.md`** Next listed only the Playwright test. It now holds the go-live issues and
  the import slices.

### [2026-09-28] A document's employer is read through, changes after import, and outranks its project's

The document-level employer entry above left two questions open, and PR #41 put them to the author.
The author took the recommended option on both, the same day.

**A document's employer can be changed after import, and its facts follow it.** A fact's employer is
read through its document rather than copied onto it: a candidate is still persisted with no
employer of its own, and resolves to its document's. Changing the document's employer therefore
moves every fact that reads through it in one write to one row, and no copy can fall behind. This is
the difference from a project refile (2026-09-21), which copies the project onto every fact and so
has to refuse while a version is extracting. A read has no such window.

**A fact whose employer the author set by hand keeps it**, and a hand-set `No employer` counts. The
card's picker is a judgement about that one fact, and a later change to the document is not a
judgement about it. A null `facts.employer_id` therefore cannot mean "read through" on its own. How a
hand set is recorded is #35's to specify in `docs/04` and build.

**When a document's employer and its project's differ, a new fact starts with the document's.** The
document's employer is chosen for that import, for that file. The project's is set on a record
screen, for everything filed under the project. The resolution order is: the fact's hand-set
employer, then its document's, then its project's.

**Every reader resolves the same way.** Today `collectEditableRecord` and the attribution check use
`coalesce(facts.employer_id, projects.employer_id)`, and `collectRenderInputs` passes the fact's own
employer and the project separately (entry above, still **unverified** whether that has misfiled a
fact). With the document in the chain, the render, Version Edit, the attribution check and the
overlap matcher all read the one order. #35 makes them.

`docs/03` §5, `docs/04` §3.6, §3.7 and §3.12, `docs/07` §5 and §6, `docs/10` Screens 3 and 8,
`docs/02` §8 and `CONTEXT.md` now say this.

**Revisit if:** a hand-set employer turns out to be set by accident often enough that following the
document would have been right more often than keeping it.

### [2026-09-28] The overlap flag lands before the first portfolio is reviewed

The slices drafted above ran #35, the document employer and the first portfolio, before #36, the
overlap flag, so the first portfolio's overlap with the narrative would have been found by reading.
The author chose to land #36 first.

**#36 waits on nothing, and #35 waits on #36** as well as on #34 and #40. The first portfolio's
review is then the first to use the flag. The order has no cycle: #36 needs no portfolio to build or
test, since its tests use invented facts. It resolves "the same employer" by the fact's own employer,
then its project's, and #35 adds the document to that order when it lands (entry above).

**How "likely the same" is computed stays open, and is the first thing #36 settles**, as C3 of the
planning left it: a model call, a lexical match or both, and whether the flag is stored or computed
on read. Its answer gets an entry of its own before the matcher is built.

**#37 is not moved.** It still waits on #36 alone. Whether it must also land before the first
portfolio's review, so the narrative facts that portfolio matches are re-graded as they appear, was
not asked. Until it lands, any the first portfolio matches stay in #37's listing and are graded
there.

**The six issues are confirmed.** #35–#40 move from `needs-triage` to `ready-for-agent`. #40 stays
owner-run; the only agent work in it is the write-up after the author's outcomes, and every step
that needs the owner's accounts, credentials or the real record is marked as the owner's in each
issue.

**Revisit if:** #36's spec question takes long enough that holding the first portfolio for it costs
more than reading one portfolio's overlap by hand.

### [2026-09-28] The monthly restore drill stays manual until the record is in production

`docs/12` §5 described the restore drill as monthly and automatic. It is a manual command, and the
correction above recorded that without deciding whether to automate it. **The author chose to keep
it manual for now.** It needs an export file from the author's signed-in session, so a scheduled job
would first need a way to obtain one, which means either a stored session or a credential in CI.
Neither is worth building while the record is still local and production has never run.

**Revisit when the record has moved into production (#40).** That is when the export stops being a
copy of a local database the author can dump directly, and a missed month starts to matter.

### [2026-09-28] "Likely the same" is a lexical match on claims, computed on read and stored nowhere

#36 opens with the question the planning left open (C3, and the entries above): how a candidate's
likely matches are found, and whether the flag is stored. This entry answers it before the matcher
is built.

**A lexical match between claims, computed when the fact list is read.** For each candidate on the
page whose employer resolves, the matcher compares its claim with the claim of every accepted fact
the same user holds at that employer. The score is a weighted overlap of the words the two claims
share: Latin words lightly stemmed, Japanese as pairs of kanji and katakana, and the fact's named
technologies. A word common at that employer counts for little and a rare one for a lot. Numbers
are set aside and compared on their own. A pair is a likely match above one threshold, or above a
lower one when the two claims share a figure other than a year. **A likely match is a conflict when
both claims carry numbers and neither's set of numbers contains the other's**, so "to 90 minutes"
beside "from 6 hours to 90 minutes" is not a conflict and "to 80 minutes" is. At most three are
shown, best first. The matcher is `src/overlap/`, a pure function, and the thresholds are its
constants.

**Why on read.** What the flag is computed against changes while the author works, and it changes
through the very actions that settle it. A candidate is written with no employer: the author sets
one on the card, and from #35 it reads through a document whose employer can change. Accepting a
fact adds it to what every other candidate at that employer is compared with, rejecting one takes it
away, and editing a claim changes one side of every pair it is in. A stored pair goes stale after
each of those, and each would need its own invalidation. Computed on read, nothing goes stale. A
match the author rejects drops off the card on the next read, which is what makes Reject the
settlement. No table is added, so the `(user_id, fact_id, other_fact_id, is_conflict)` shape `04`
§3.12 sketched is not built. The work is small: one user, one employer, a few hundred claims at
most. Measured on invented claims, 100 candidates against a pool of 400 took about 10 ms.

**Why not a model call.** A call on every read cannot sit in the fact list's path, which polls
while an import runs. A call at import time would have to be stored, which brings back every kind of
staleness above. Before #35 it would also run before any candidate has an employer to be scoped by.
Rerunning it on each employer pick or claim edit puts a model call behind `PATCH /api/facts/:id`, or
needs a background job that does not exist. It would add a third function to a seam that has two
(`03` §4), and the flag it serves is advisory. Cost did not decide it: at a portfolio's size a call
costs cents either way.

**Why lexical is enough here.** It compares claims, never quotes. Both sides of every pair were
written by the same extraction prompt, which states a claim plainly in one sentence. By the time the
matcher sees a first-person retelling and a portfolio, both have been reduced to sentences like
"Reduced nightly batch runtime from 6 hours to 90 minutes", and most of the distance between them is
gone. The number a conflict turns on is also the part of a claim a lexical match reads most
reliably. And since the flag is advisory, the thresholds lean toward showing a match: a wrong match
costs the author a glance, and a missed one costs a duplicate the author may still catch by reading.

**The known limit is language.** A restatement in the other language, an English claim beside a
Japanese one, shares only its numbers and technology names and is not found. A paraphrase that
shares few words is missed in the same way. The extraction prompt does not fix the language a claim
is written in. Whether the portfolios' claims come back in the narrative's language is
**unverified**, because nothing in `local/` was read to find out.

**Alternatives rejected.** A model call alone, for the reasons above. Both at once, a lexical
shortlist confirmed by a model, was also rejected for now. It is the upgrade if the language limit
bites: the model judges the shortlist, and the response shape does not change. Embeddings would add
a second provider when Anthropic is the only one (2026-09-21), and stored embeddings have the same
staleness problem. `pg_trgm` in SQL would score English and Japanese on one character-trigram
measure, needs an extension installed on Neon, and is harder to test than a pure function.

**What else this settles.**

- **"Existing facts" means the user's accepted facts at the same employer**, including accepted
  facts from the candidate's own document. Candidates are not in the record yet, and rejected facts
  are out of it, which is what lets Reject settle a flag. The candidate's own document is included
  because a portfolio that says one thing twice would count it twice in a render.
- **A candidate whose employer does not resolve shows no matches.** Matching at "the same employer"
  needs an employer. Before #35 that means the author picks one on the card, or files the document under a project
  that has one. Accepted and
  rejected facts carry an empty list, because the flag is settled on the open card.
- **The employer resolves in one SQL expression**, `effectiveEmployerId` in
  `src/server/services/employer.ts`: the fact's own employer, then its project's. Version Edit's
  `collectEditableRecord` now reads it too. #35 inserts the document between the two, there and
  nowhere else. `collectRenderInputs` and `scripts/check-attribution.mjs` are still #35's to move.
- **Each fact in the list carries `likelyMatches`**: for each match its id, its claim, its document
  (import id, filename, version, or null for a fact with no source) and `conflict`. It carries no
  score, by the same rule that keeps a confidence out of the fact itself (2026-08-12), and no
  `quote`.
- **Nothing is logged.** The matcher writes no log line, so no claim can reach one.
- **The conflict marker takes no semantic colour.** Green, amber and red mean Measured, Generated and
  removed (`05` §9), and a conflict is none of those. It is carried by its wording and its weight.

`docs/02` §8, `03` §5 and §11, `04` §3.12, `07` §6, `10` Screen 1 and `CONTEXT.md` now say this.

**Revisit if:** the first portfolio's review finds restatements by reading that the card did not
show, or its claims come back in a different language from the narrative's. The model confirmation
above is then the next step. Also revisit if the card shows so many matches that they become noise,
the trigger the 2026-09-28 entry on overlap already names.

### [2026-09-28] Re-grading the 112 lands before the first portfolio is reviewed

The entry "The overlap flag lands before the first portfolio is reviewed" left #37 waiting on #36
alone, and recorded that whether it must also land before the first portfolio's review was not
asked. The author has now answered it: **#37 lands first.** This supersedes that entry's "#37 is not
moved" paragraph and nothing else in it.

**#35 waits on #37** as well as on #34, #40 and #36. The first portfolio's review is then the first
to offer the re-grade on the overlap card, so each narrative fact it matches is compared against a
portfolio fact and re-graded in the same pass, once. The alternative left the facts that portfolio
matched in #37's listing to be graded a second time, against no evidence.

**The order has no cycle.** #37 waits on #36, which is closed, and on nothing that waits on #35. It
needs no portfolio to build or test: its listing is scoped by the 2026-09-04 import, and its tests
use invented facts. It does not wait on go-live. The re-grade is a build change, and the author's
grading happens during the reviews that follow it.

**Unchanged:** the 112 are re-graded during the overlap pass, and the ones no portfolio matched are
graded at the end from the listing (entry "A portfolio outranks the narrative").

**Revisit if:** #37's opening check finds that re-grading an accepted fact needs a spec change large
enough that holding the first portfolio for it costs more than grading its matches twice.

### [2026-09-28] `npm run db:down` keeps the local volume, and a reset needs a flag

`db:down` was `docker compose down -v`. The `-v` removes the named volumes the compose file declares,
and `pgdata` holds `track_record_dev`, which is the only copy of the author's record until #40 moves
it into Neon (`docs/12` §1). Stopping the stack could therefore destroy the record. The
infrastructure audit of 2026-09-28 found this, and the author chose to close it.

**`db:down` is now `docker compose down`**: the containers go and the volume stays. **Removing the
volume is `npm run db:reset`**, which refuses and runs nothing unless it is passed
`-- --destroy-local-record`. The suite needs no reset, because it drops and rebuilds
`track_record_test` on every run. The reset remains for an intentional fresh volume, such as after
#40.

**It is proved twice.** `tests/db-volume.test.ts` checks the scripts as written: `db:down` carries no
volume flag, no other script calls `compose down`, and the reset refuses without the flag. The CI job
then runs `db:down` and an unconfirmed `db:reset` against its own stack, and checks that `db:up`
finds both databases already present.

**Alternative rejected:** declaring the volume `external`. Compose never removes an external volume,
even under `down -v`, but the name would then be fixed across compose projects, and the isolated
second stack AGENTS.md describes (`docker compose -p <name>`) would mount the real record instead of
its own.

**Revisit when** the record is in production (#40). A local reset then loses a copy and not the
record, and the flag may be more ceremony than it is worth.

### [2026-09-28] Production is provisioned from this machine, and the deploy job lives beside `ci`

The author decided to go live now and asked for the provisioning to be done for them, using the CLIs
already signed in on their machine. Neon and GitHub were signed in. Cloudflare was not, and no new
sign-in was started. This entry records what was provisioned, and the choices #34 left to its build.

**Neon: project `track-record`, `aws-ap-southeast-1`, Postgres 17**, with one database,
`track_record`, on branch `main`, created empty. Singapore is the nearest of the regions Neon
offers to the author, and so to the edge location that serves them. Postgres 17 matches the local
`postgres:17` image, so the `pg_dump` that moves the record (`docs/12` §5) goes between equal
major versions. The Free plan's six-hour restore window is unchanged (`docs/12` §5).

**The deploy job's secrets sit in a GitHub Environment, `production`, that only `main` may deploy
to.** Repository secrets would be readable by a workflow run on any branch, and every push runs
`ci`. The Environment limits `DATABASE_URL`, `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` to the
job that needs them. `DATABASE_URL` is the direct connection, not the pooler, because `drizzle-kit
migrate` holds a session. The value went from the Neon CLI straight into `gh secret set` and was
never printed.

**`main` is protected, admins included**: a PR is required with no approvals, since the author
cannot approve their own, `ci` must pass, and force pushes and deletion are blocked. Without the
admin setting the author's own direct push would skip the PR, and a push to `main` now migrates
production.

**The deploy job is a second job in `ci.yml`, `needs: ci`**, not a separate workflow triggered by
`workflow_run`. The same run then shows the checks and the deploy for one commit, and nothing
deploys a commit whose checks ran in another run. The `ci` job now also builds, checks that the
built shell carries the commit, and bundles the Worker with `--dry-run`, so a bundling break shows
on a `develop` PR rather than at release.

**How #34's two open choices were settled.** The shell carries the SHA as `<meta name="build-sha">`,
injected by a Vite plugin. A meta tag needs no script to read and changes nothing the SPA renders.
The probe is `GET /api/overview`. It is a plain GET behind the session middleware, and the check
also requires the API's own error shape, so a `401` from an edge error page does not pass. The
smoke check also fetches the module script the shell loads, since the SPA fallback would answer
`200` for a missing asset. It checks the URL `wrangler deploy` reports having deployed to, read
from Wrangler's output file (next entry).

**The record moves as data only, into the schema the deploy job migrated.** A full dump would bring
the schema without Drizzle's migration journal, and the next deploy would try to create every table
again. The procedure is in `docs/12` §5. It was rehearsed with invented rows, and the rehearsal found
one thing the first draft missed: `pg_dump` 17 writes a random `\restrict` key into every dump, so a
plain `diff` of two schemas is never empty.

**Revisit if:** a migration adds a foreign-key cycle, which breaks the data-only restore's table
order, or Neon adds a region in Japan before the record moves in.

### [2026-09-28] Production serves from workers.dev, and the custom domain is withdrawn

`docs/13` §3 (2026-08-12) put production on "one subdomain of a domain the author already controls
on Cloudflare" and turned `workers.dev` off as "an unnecessary second front door". Provisioning found
that the premise does not hold. The only domain the author uses is served by DNS outside Cloudflare,
and a Workers Custom Domain needs an active Cloudflare zone. The options were to move that domain's
DNS to Cloudflare, to buy a new domain, or to serve from `workers.dev`. **The author chose
`workers.dev`, on 2026-09-28.**

**What changes.** `wrangler.toml` now says `workers_dev = true`, and production is
`https://track-record.asakurayuta.workers.dev`. The account had no workers.dev subdomain, and
Workflows need one whatever the front door is, so `asakurayuta` was registered, matching the
author's existing domain, rather than the name derived from the account's email address that the
dashboard would pick. That address is `BETTER_AUTH_URL` and the base of the Google OAuth redirect
URI. Renaming the subdomain later changes both. There is no
`[[routes]]` entry. `workers.dev` is the only front door, not a second one, so the reason for turning
it off no longer applies. `preview_urls = false` stays. Preview URLs would still be a second door, one
per uploaded version.

**What it costs, stated plainly.** The address names the Cloudflare account's subdomain, and there
are no zone-level controls such as WAF rules in front of it. Neither is a gate for one user. TLS is
not weakened: `.dev` is HSTS-preloaded, and Cloudflare terminates TLS for `workers.dev`. Cookies are
not exposed to other tenants either: `workers.dev` is on the Public Suffix List, and Better Auth's
cookies are host-only.

**How the smoke check finds the address.** The subdomain lives in Cloudflare, not in this
repository, so the check cannot read it from `wrangler.toml` as the custom-domain draft did. The
deploy step sets `WRANGLER_OUTPUT_FILE_PATH`, and Wrangler writes the URLs it deployed to into that
file. The check reads the `workers.dev` target from it, so it probes what was actually deployed, and a
deploy that reports no URL fails the job. A repository variable holding the address was rejected: it
would be a second copy that could drift from the account.

`docs/12` §1–§3 and `docs/13` §3 now say this. `docs/specs/technical-verification.md` §12 still
records how `workers.dev` is turned off, and is left as it is.

**Revisit if:** a second user is invited (`08` §2.2), or the author wants an address that does not name
the account. Moving to a custom domain is then the steps `docs/13` §3 lists.

### [2026-09-29] The volume guard is proved by behaviour, not by reading `package.json`

Supersedes the "It is proved twice" paragraph of the 2026-09-28 entry "`npm run db:down` keeps the
local volume". A review found that the `tests/db-volume.test.ts` cases for `db:down` compared,
split and regex-searched the script text rather than running anything, and that the
`removesVolumes` flag rule they used was a parallel copy the reset command never called. Both are
removed.

**What remains:** `tests/db-volume.test.ts` proves `resetArgs` refuses without
`--destroy-local-record` and returns `compose down --volumes` with it. The CI job is the proof for
`db:down`: it runs `db:down` and an unconfirmed `db:reset` against its own stack and checks that
`db:up` finds both databases still present.

**Revisit if:** the CI step is ever removed or made optional, since it is then the only check that
`db:down` keeps the volume.

### [2026-09-30] An accepted fact is re-graded from the overlap card, and a grade records who set it

#37 opens with the check the 2026-09-28 entry "A portfolio outranks the narrative" left
**unverified**: whether an accepted fact's provenance can be changed from today's Fact Review.

**The answer is no, from the screen, and yes, from the API.** `PATCH /api/facts/:id` has no status
guard, so it changes an accepted fact's provenance, and `POST /api/facts/:id/reject` rejects an
accepted fact directly. Screen 1 offers neither. An accepted card carries only `Undo` and the
employer picker, and a likely match on the overlap card carries only its claim and a link to its
document. The only path on screen was to open the narrative's Fact Review, `Undo` the card back to a
candidate, grade it and accept it again, which leaves nothing to say it was re-graded. Nothing in the
record tells the 112 apart from a fact the author graded: the import that promoted them called the
same `accept` route the card does. So re-grading is specified in `docs/04`, `07` and `10` before it
is built, as the issue required.

**A grade records when the author set it: `facts.graded_at`.** Accept stamps it, a new
`POST /api/facts/:id/regrade` stamps it, and `Undo` clears it, since a candidate carries no
decision. `Reject` leaves it as it is. A fact accepted before the column existed reads as never
graded, which is exactly the state the 112 are in. "The 112 are re-graded" is then a query that
comes back empty: the 2026-09-04 import's accepted facts with no grade. A rejected narrative fact
leaves that set by being rejected, which is the portfolio winning. Stamping at accept is what keeps
a portfolio's accepted facts out of the same set, so the listing needs no second marker for which
import was graded by default. A per-import flag was rejected because nothing could set it on the
real record but a hand-run write naming a row, and a date-matching migration because a date is not
an import.

**Re-grade is its own action, not `PATCH`.** It takes a provenance, answers `409` on anything but
an accepted fact, and writes the provenance, `graded_at` and `updated_at` and nothing else. Choosing
the provenance the fact already has is a re-grade too: the author confirming Attested is the answer
for most of the 112, and a `PATCH` that changes nothing is not a decision. `PATCH` keeps its
behaviour and stamps nothing, because it is how a candidate is graded before it is accepted.
Measured still needs evidence, with the same `422`.

**On the overlap card, a match with no grade carries a re-grade control and `Reject`.** It shows
the match's current provenance and offers the three as buttons, none marked as chosen, so leaving
the default in place takes a click like changing it does. Buttons rather than the card's radio
group, because a radio group selects on arrow keys and each selection here is a write. `Reject` there is the existing route, and
settles the portfolio-wins case without leaving the card. A graded match keeps today's row. The
listing is the narrative's own Fact Review: a `To re-grade N` filter, shown while N is above zero,
lists its accepted cards with no grade, each with the same control. Its list reads every page, since
the import holds more than the one page of 100 the screen used to fetch.

**Revisit if:** anything other than the author's click calls `accept` again, as the 2026-09-04
import did. It would stamp a grade nobody gave, and `graded_at` would stop meaning what it says.

### [2026-09-30] The Playwright half is built, on a third database

Builds what the 2026-09-28 entry "The Playwright smoke clicks the sign-in button, then loads a
prepared session" decided (issue #33). Nothing in that decision changed. What it left open is below.

- **Files.** `playwright.config.ts`, and under `tests/e2e/`: `smoke.spec.ts` (the one test),
  `worker.ts` (the test entry), `wrangler.toml` (no `[[workflows]]` binding, so imports run inline
  with the stub), `model.ts` (the stub), `fixture.ts`, `env.ts` and `global-setup.ts`. Two files are
  shared rather than copied: `tests/rebuild-schema.ts`, the schema rebuild both setups call, and
  `scripts/dev-session-fixture.ts`, the invented identity and client, kept apart from
  `dev-session-core.ts` so the browser test process loads no server code. `src/server` is untouched. `npm run test:e2e` builds the SPA and runs it; CI runs `npx playwright test` after
  its own build step.
- **A database of its own, `track_record_e2e`.** The setup drops and rebuilds `public` on every run,
  so sharing `track_record_test` would let it race `npm test`, and `track_record_dev` is the author's
  record. `npm run db:up` creates it beside the other two. The same `assertSuiteDatabaseIsNotDev`
  and `current_database()` guards apply, and `E2E_DATABASE_URL` overrides it. The Worker is on port
  8788, not 8787, so a dev worker can run beside it.
- **The session comes from `createDevSession`**, the code behind `npm run dev:session`, run in the
  Playwright global setup against the e2e database. The state file is `.dev-session/e2e-storage-state.json`
  (gitignored). The Worker is given the same `BETTER_AUTH_SECRET` on the command line. That secret
  and the Google client are placeholders that reach nothing.
- **The stub is stateless.** `wrangler dev` may build a new isolate between the import and the
  generation, so nothing is queued. The extraction quote is cut from the source text the call
  receives, so the verbatim-quote rule still runs against the uploaded bytes.
- **Google is never contacted.** The browser clicks the button, and the navigation to
  `accounts.google.com` is answered inside the test. The test reads the `scope` and `redirect_uri`
  from that request.

`docs/11` §2.9 and §3 item 8 now say the half is built.

**Revisit if:** a second smoke path is justified (`docs/11` §2.9 names 履歴書), or the test flakes on
timing, in which case widen the expectation that flakes and do not retry the test.

### [2026-10-01] Both production rehearsals ran, and the record has not moved

#40 made both rehearsals owner-run. On 2026-10-01 the author chose to have an agent run them on
production and to keep the move of the record for themselves. This entry records what ran. The
record is still only in the local `track_record_dev`. The two rehearsals that `docs/12` §4 and §5
make M1 exit criteria have now run.

**Production was not empty.** Before anything ran, a row count found what a sign-in on 2026-09-29,
eleven minutes after the first deploy, had left: one row each in `users`, `accounts`, `sessions` and
`profiles`, and three in `verifications`. The profile holds personal fields. Every record table was
empty. The author's choice followed from this. Production `main` was not restored, reset or written
to, and the rehearsal never touched those rows.

**Rollback, 2026-10-01 11:16–11:17 UTC: passed.** Production was serving build `4b34f8a`, the first
CI deploy, as Worker version `503c69d3`. That is the version the last secret change created. Steps:

1. Built develop's head, `335bc5b`, and deployed it by hand with `wrangler deploy`, as `docs/12` §3
   permits. It differs from `main` only in docs, tests, a local script and `.no-mistakes.yaml`, so
   the Worker code is the same and only the SHA in the shell changes. The smoke check passed against
   it.
2. Ran `wrangler rollback 503c69d3-… --message …`. By 11:17:00 the shell named `4b34f8a` again, and
   `smoke-check.ts --origin`, run with `GITHUB_SHA` set to `4b34f8a`, passed.

The version is named rather than left to the default. Every `wrangler secret put` creates a
version, and the default ("the version uploaded before the latest") is easy to misjudge. Wrangler
does not prompt for confirmation when it runs non-interactively, so a scripted rollback goes through
without stopping.

**Point-in-time restore, 2026-10-01 11:18–11:21 UTC: passed, on disposable branches.**

- **`main`'s own history is restorable.** A branch created from `main` as it stood sixty minutes
  earlier (`neon branches create --parent <timestamp>`) matched `main` table for table in row counts
  and in its schema-only dump.
- **A restore removes a change and leaves the schema intact.** On a branch copied from `main`, the
  run recorded the time T0, then created an invented marker table holding one row. It then ran
  `neon branches restore <branch> ^self@<T0> --preserve-under-name <backup>`, which is the command
  that would restore `main` in place. Afterwards the marker table was gone. The schema-only dump and
  the per-table row counts matched the branch before the marker, the schema matched `main`, and
  Drizzle's journal still held 11 migrations.
- **`main` was unchanged.** Its row counts and schema matched before and after. The three disposable
  branches, the copy, its pre-restore backup and the sixty-minute branch, were deleted afterwards.
  `main` is again the project's only branch.

**What the rehearsal found:**

- `neon branches create --parent` takes a bare timestamp only for the default branch.
  `<branch>@<timestamp>` fails with "Branch … not found". To restore any other branch, use
  `neon branches restore … <source>@<timestamp>`.
- The pre-restore backup branch is created without a compute. Inspecting it needs one added first.
- **Step 1 of the move (`docs/12` §5) does not hold as written.** It requires production to hold no
  rows, and the sign-in rows above are there. A data-only restore of `track_record_dev` would stop
  at the first duplicate key and roll back. That leaves production unchanged, but the record would
  not have moved. Whether to clear those rows first, and how, is the author's decision, made with
  the move.

**Still open:** the move itself (#40, step 4), which stays the author's.

**The drill stays manual (#40, step 5).** The author decided on 2026-10-01 that the monthly restore
drill stays manual for now, and is revisited after the record moves into production (`docs/12` §5).

**Revisit if:** the procedure in `docs/12` §4 or §5 changes, or production moves to a paid Neon
plan with a different restore window. The rehearsal then needs running again.

### [2026-10-01] The record moved into production, and the restore drill stays manual

Supersedes the "Still open" paragraph of the previous entry, "Both production rehearsals ran, and
the record has not moved". Later the same day, at the author's explicit instruction, firstmate
moved the record. The author's words were "just clear both if needed it doesnt really matter that
much" and "you can do all of this. all the stuff that you can do just do it." This closes #40.

**The move, 2026-10-01, by the procedure in `docs/12` §5.**

- The production sign-in and profile rows left on 2026-09-29 were cleared first, so step 1's
  precondition held.
- The data-only dump of `track_record_dev` was restored into Neon `main` in a single transaction.
- Every table's row count matched the local database except `sessions` and `verifications`, which
  the procedure excludes.
- The author then signed in to production to check it.
- The dump files were made outside the repository and deleted after that check.

Only dates and outcomes are recorded here: no connection string, host name or row content.

**The monthly restore drill stays manual (#40, step 5).** The author decided this on 2026-10-01 and
will revisit it now that the record is in production (`docs/12` §5).

**Revisit if:** production turns out to be missing something the local `track_record_dev` holds.

### [2026-10-02] A hand-set employer is a stamp, and every reader resolves through one SQL definition

#35's code half. The 2026-09-28 entries left three things to the build: how a hand set is recorded,
the body and answer of a document refile that changes the employer, and how the fact list tells a
hand-set employer from a resolved one. `docs/04` §3.7 and §3.12, `docs/07` §4 to §6 and `docs/10`
Screens 3 and 8 now say what was built.

**A hand set is `facts.employer_set_at`, and a non-null `facts.employer_id` counts as one too.** The
card's picker stamps it whatever it sets, so a hand-set `No employer` is a stamp with a null
employer. A non-null `employer_id` needs no stamp to count, because extraction has never written one:
every non-null value in the record was set on a card. That is what lets the migration add two
nullable columns and backfill nothing, as `docs/12` §3 requires, and it keeps a pick made by the
previous Worker during the deploy's migration window a hand set. It is a timestamp rather than a
boolean, following `graded_at`. Nothing returns a fact to reading through. No screen offers that,
and the issue asked for none.

**The resolution order is one piece of SQL text, `src/server/db/fact-employer.ts`, with no
imports.** `scripts/check-attribution.mjs` runs under Node and reaches the database through `psql`,
so it could not share a Drizzle expression and had grown its own `coalesce`. It now loads the same
text the Worker does. The fact list, its `employerId` filter, the render, Version Edit and the
overlap matcher read it through `effectiveEmployerId`. The render is the one reader whose output
changes for facts already in the record: a fact filed only through its project now reaches the model
under that project's employer, where it used to arrive filed under nothing. The 2026-09-28 entry
asked whether the old split had ever misfiled a fact. It is still **unverified**, and the next
regenerated render is where a difference would show.

**`PATCH /api/source-documents/:id` takes `projectId`, `employerId` or both**, each optional and
nullable, and answers with where the document is filed and two counts: the document's `facts`, and
how many of them have an employer set by hand and so did not follow the employer. Only a body with
`projectId` is refused while a version extracts. An employer change writes one row and copies
nothing, so it has no window. Screen 8 keeps one refile row for both, and the row still cannot open
while a version extracts.

**The fact list's `employerId` is the resolved employer, and `employerSetByHand` says whether it is
the fact's own.** The card shows the employer the fact is filed under, which is the resolved one.

**An employer with a document filed under it refuses deletion** and names Documents as the remedy,
as a project's refusal does. Read-through facts hold no reference and are not counted.

Left out on purpose, per the issue: item 8's measurement and the author's import of the first
portfolio. They follow the merge, in production.

**Revisit if:** the author asks to send a hand-set fact back to reading through its document. That
would be a third answer on the card's picker, not a change to the stamp.

### [2026-10-05] Light is the default theme, dark is the option, and contrast is a number the build holds

Issue #56. The author's first real import, on 2026-10-03, found the interface too dark, with grey
text too faint to read at the sizes it was set. This supersedes the 2026-08-12 position, `05`'s
"Theme: dark only" and its forbidden-list rule 8, "No light mode in v1". That rule was written to
stop half a light mode, and its replacement keeps that part: a colour token with a value in one
theme only fails the build.

**Light is what a new browser gets. The operating system's preference is not read.** The issue asks
for "a light theme by default (dark as an option)", and following `prefers-color-scheme` would hand
the author the theme they reported as unreadable on any machine set to dark. The choice is one
attribute on `<html>`, kept in `localStorage`. It is not a column: it is a property of a screen in a
room, not of the record, and a second browser may reasonably differ.

**One set of token names, two sets of values, and no `dark:` variant at a call site.** A Tailwind v4
colour utility compiles to `var(--color-…)`, so `@theme` carries the light values and
`:root[data-theme="dark"]` redefines the same variables. No screen changed to gain a theme, and none
can drift between themes, because no screen names one. The cost is that a colour must be picked
twice; the check below is what makes that cost visible at build time.

**The contrast floor is 4.5:1 and `npm run lint` computes it.** Every text token from `text-bright`
to `text-faint`, on every surface, in both themes. The dark theme failed it where the author said it
did: `text-dimmer` measured 3.4:1 and `text-faint` 2.7:1, and they were the tokens on the chunk
counts and status labels. Their dark values were raised rather than their uses re-pointed, because
120 call sites choosing a dimmer token is the same defect again. `text-ghost` is exempt and is kept
for disabled rows and zeros.

**Two things lowered contrast without touching a token, and both went.** The mono label was 9.5px
and the micro role 10.5px; nothing is now set under 11px. Resolved cards were dimmed with
`opacity`, to .78 and .5; they are now carried by surface, text token and strikethrough. Screen 5's
dismissed-proposal row still uses `.5` and is left for its own change, since it is outside the flow
#56 is about.

**The light values have no prototype behind them.** `design/prototype/` is dark only. They were
chosen for `05` §1 and are held to the floor above; nothing else vouches for them, and the author
reading the first build is the review.

**Revisit if:** the author wants the theme to follow the operating system, which is a third value
for the same attribute; or a second user arrives, when a per-browser choice may want to be a
per-account one.

### [2026-10-05] Source documents are rendered from a Markdown syntax tree, and a mark is projected through it

Issue #56. A source document was shown as its stored characters, so a portfolio read as `#`, `**`
and `|`. It is now rendered, with the stored text one press away.

**The parser is `mdast-util-from-markdown` with the GFM extensions, client-side only.** Every node
in its tree carries the start and end offset of the source it came from, and that is the whole
reason for choosing a tree over a Markdown-to-HTML function: a fact's quote is a pair of offsets
into the stored text (`04` §3.7), and placing a mark means knowing which rendered text those
characters became. A hand-written renderer would have had the offsets and not CommonMark; an
HTML-emitting library would have had CommonMark and not the offsets. The renderer over the tree is
ours, about one element per node type.

**A mark is the intersection of a quote's range with each text node, so one fact may draw several
runs.** A quote crossing `**bold**`, two list items or a table row marks the text on each side and
skips the markup between. Inside a text node the characters are aligned to the source by walking
both, which absorbs the cases where they differ: an escaped character, an entity, the indent a list
strips from a continuation line. The alignment decides only where a mark's edge falls. What is
displayed is always the parser's text, so a misalignment can move an edge by a character and can
never drop or invent one.

**Verbatim matching is untouched.** The quote is verified against the stored text at import and
nothing here reads the rendered form back. `Source` shows those characters with the same marks, and
it is the view of record for an exact quote. Suburi's finding about reading rendered structure back
(`AGENTS.md`) is the reason this stays one-directional.

**The rendered view loads nothing and runs nothing.** Links are shown and not followed, images are
their alt text, raw HTML is text. A source document is the one place in the product that holds
internal addresses and client names by design, and a pane that fetches an image from one tells a
third party it was read.

**Plain text is not rendered.** A `.txt` file put through a Markdown parser has its lines joined
into paragraphs and its indented lines turned into code. The filename decides, as it decides the
extractor.

**The contents column is headings 1 to 3 of the rendered tree**, with the section being read marked
by scroll position. It is absent in `Source`, where there are no headings to jump to, only lines
that start with `#`.

**Revisit if:** a quote is reported as marked in the wrong place, which would be the alignment and
has a test waiting for its case; or `.docx` import arrives, whose extracted text is not Markdown and
needs its own decision about structure.

### [2026-10-05] A waiting author is told three things, and the interface says them in plain words

Issue #56, the two additions the author made on 2026-10-03 and the third complaint of the original
report.

**One progress block wherever the author waits on an import**, specified once in `05` §7 and `10`
Shared chrome: that work is under way, how far along it is, and that they can carry on. It shows a
percentage. `05` rule 12 bans percentages as model certainty, and its wording now says so: a count
of sections read is not a confidence in anything. The percentage rounds down, so it never reads
100% while a section is still out.

**It has the product's one looping animation.** `05` §8 said nothing animates and no spinner
outlives its work. Both still hold. A six-pixel dot that pulses while an import runs, and stops when
it stops, is a spinner exactly as long as its work; a 150-section import with a bar that moves once
a minute looked like a hang, and that was the report.

**Every sidebar screen states its purpose and its next action, and neither can be dismissed.** A
dismissible tour teaches the first visit and abandons the second. Two lines whose second one is
computed from state are cheap enough to keep. Fact Review's longer guide, which explains the three
controls on a card, is the one that hides, because it is a dozen lines on the most-used screen.

**The interface stops using the pipeline's nouns.** `open` becomes `to review`, `resolved` becomes
`reviewed`, `chunk` becomes `section`. The API fields keep their names; this is wording on a screen
and changes nothing the review asks of the author, which is #57's question and was out of scope
here.

**Home is not in this change.** Its layout is #58, built in parallel. The shared progress block and
intro are specified for it and adopted there.

### [2026-10-05] Nothing on a fact card changes height with selection

Issue #56. The quoted passage was first built on the selected card only, to keep the rail short.

**A press on an unselected card selects it at mousedown**, because the card selects on focus. The
passage mounted in the same instant, between the claim and the grade, and the grade moved down
before the mouse came up: the click landed on the passage and the grade was never set. The browser
smoke test caught it, as an accepted fact still graded Generated and a `Generate` button that
stayed disabled. The component tests could not have, because jsdom lays nothing out.

**Every open card now shows its passage.** The rail is longer by a passage per open fact, and the
claim and its evidence can be read as a pair down the whole list without selecting anything.
Deferring the mount until the press ended was the alternative; it keeps the short rail and still
moves a card under the pointer once per selection.

### [2026-10-05] The running percentage stops at 99, and a hovered primary button gets darker

Issue #56, two corrections from review. The first supersedes one sentence of "A waiting author is
told three things, and the interface says them in plain words" above: "The percentage rounds down,
so it never reads 100% while a section is still out."

**Rounding down was not enough.** The last section is counted before the import leaves
`extracting`, so for that interval every section was in and the block read 100% under a title that
still said the document was being read. The percentage and the bar are now capped at 99 for as long
as the import is `queued` or `extracting` (`10` Shared chrome). The block is not shown in any other
state, so it never reads 100% at all; the import finishing is what says the work is done.

**The primary button's hover was `filter: brightness(1.1)`**, which lightened `accent` under a white
label from 4.70:1 to about 3.98:1, below the 4.5:1 floor `05` §1 sets for text in both themes. The
hover is now a fill of its own, `accent-hover`, darker than `accent` and the same value in both
themes, with `on-accent` at 5.79:1 on it. The pair is in the design-token check beside
`on-accent` on `accent`, so the build measures it. A filter is not a token and could not be
measured, which is how it got through.

### [2026-10-05] Home says what to do next, in plain words, and its frame is on screen before its data

#58. The author could not say what the home screen showed, and found it too dark to read. `docs/10`
Screen 3 and the sidebar were rewritten before the build, as the issue required; `docs/07` §8 and
`docs/09` Flows 1 and 3 follow.

**The screen leads with one Next step, and it holds the only primary button in the content column.**
The old screen expressed "everything waiting for the author" in the Generated row of a chart, with a
`Review N →` that was never a link. The step is now computed in one pure function,
`src/client/next-step.ts`, as a list in the order to take it: candidates to review, a proposal to
check, accepted facts still Generated, a document never generated, a document out of date. The first
is the step and the rest stand under it as `Also waiting`. Rejected: a banner per condition. Five
banners is the problem the screen already had.

**Plain words lead and the product's term follows.** `Backed by a number`, `Stated by you` and
`Not confirmed` head the three rows, and `Measured`, `Attested` and `Generated` stand beside them in
a chip. The terms are not removed: they are the words on the fact card (Screen 1), and an author who
learns the plain words here has to be able to recognise the card. **A zero is written as words**,
`None yet`, because `Measured 0` in the faintest text on the screen read as a failure to load. The
glossary in `CONTEXT.md` is unchanged; this is wording on one screen, not a rename.

**The sidebar has no row for a screen that is not built**, which supersedes the rule that unbuilt
rows stay visible and disabled so the shape of the application is legible (issue #10, in
`src/client/components/sidebar.tsx` until today). `Facts` was read as a broken link. It returns with
its screen. **The Documents row writes its count out**, `1,085 facts to review`, on a second line.
A badge on a `Facts` row was considered and rejected: the row would need somewhere to go, and where
candidates are reviewed is a document's Fact Review, which Documents already lists.

**One line above the documents says which to act on, and each row has one button.** The honest
answer to "which of five stale documents first" is that they do not depend on each other, so the
line says that. `Version history` and `Download` became the links `History` and `Download`. With no
usable fact the rows offer no Generate at all and the line gives the reason once, where five
disabled buttons each gave it in a tooltip. **This supersedes PRD §7's rule that render actions with
no accepted fact are "disabled with a reason, not hidden"**, for the render actions on Home; the
reason is still always stated, once. The section is headed `Your career documents`, because
`Documents` is the sidebar's word for the files facts are quoted from.

**The frame is drawn before any read answers, and the three reads run side by side.** The gate in
`src/client/router.tsx` held every screen behind the session read and then the profile read, so
Home's overview was the third request in a row. Home is now let through at once and shows its frame
until all three have answered; every other screen keeps the gate as it was. `GET /api/overview` went
from up to seventeen queries, each its own HTTPS request to Neon and most of them awaited in turn,
to one batch beside the renders' batch. `importStatus` and `renderState` are each one batch too.
Measured on the local proxy, where a query costs about 12 ms: 230 ms before, 65 ms after, with an
import running. **Unverified:** that this is what made production stand on `Loading your record…`
for about ten seconds. The count of round trips is the likeliest cause and the only one this change
removes; a cold Neon compute would add to it and is untouched.

**The screen polls while an import runs**, at the 1.5 s `docs/07` §1 gives every non-terminal
resource. It did not, so the progress bar moved only on a reload, which is part of why it read as
stalled.

**Readable by rule, with the tokens there are.** No text on Home uses `text-dimmer`, `text-faint`
or `text-ghost`, which measure 3.35, 2.70 and 1.83 to 1 on the panel surface. No token was added or
changed: the theme is #56's, built at the same time, and a screen that names tokens by role takes
whatever values that issue gives them.

Left out on purpose: a Facts screen, the light theme and rendered Markdown (#56), the English and
Japanese split (#59) and the master document (#57).

**Revisit if:** the home screen is still slow in production after this deploys. The next thing to
measure is the session read, which every request pays before its own queries.

### [2026-10-05] A document is out of date only by facts it may use, and Home holds its next step back after a write

Two findings from driving the new Home (#58), both decided by the owner.

**Staleness counts usable facts.** `newFactsSince`, and so `stale`, the `N new facts` on every row
and the `Update your …` step, counted every accepted fact. A fact accepted while still Generated, or
Private, reaches no document, so Home said `Confirm 2 facts … no document uses them` beside
`5 of 5 are out of date`, and updating gave the same document. The count is now the one
`canGenerate` asks about: accepted, not Private, not Generated. Both read one definition,
`usableFacts` in `src/server/routes/renders.ts`. Confirming a Generated fact, or disclosing a Private
one, now makes a document out of date, which is right: that is the moment it becomes usable.
This narrows what `stale_since_fact_count` and `fact_count_at` count; the 2026-09-12 entries stand
in everything else, restore and edit included.

**Migration 0013 restates the stored counts.** They were taken over all accepted facts, and left
alone each would stand above the new count by the unusable facts it included and hide that many new
ones. Each loses the accepted facts that are unusable today and were resolved by the era it
describes; a restored version's era is that of the version it restored. Approximate, as 0008's
backfill was: a fact re-graded or re-disclosed since is judged by what it is now. Checked against a
scratch database seeded with accept, restore-of-a-restore and edit rows for two users. Rejected:
leaving the stored counts and clamping at zero, which would report the author's documents as up to
date until as many usable facts arrived as there were unusable ones.

**Home holds the Next step and the import panel back while a superseded overview is read again.**
Arriving from `Finish review` showed the cached overview, `Reading … 0%` and `Wait for the first
facts`, for an import that was finished, for as long as the read took. The cache is still shown,
but those two areas wait for the read whenever a write has invalidated the overview. A poll and a
plain return invalidate nothing and hold nothing. Rejected: the whole loading frame, which would
unmount the import picker on Home in the middle of an import it had just started.

Not changed: the primary button's label measures 4.23 to 1 on the accent background. The tokens are
#56's.

### [2026-10-06] Staleness stays a count difference, with a known blind spot, and Home tells a proposal being written from one ready to check

Two review findings on the new Home (#58), both decided by the owner.

**The count difference stays, and its blind spot is accepted.** `newFactsSince` is still the usable
facts now minus the usable facts counted when the current version was made, clamped at zero. A fact
can leave the usable set without being undone: made Private, or re-graded to Generated. If one the
current version used leaves and a new usable fact is then accepted, the two counts are equal again,
so the row reads `Up to date`, the line above reads `Every document you have generated is up to
date with your record`, and no `Update your …` step is offered, although updating would drop the
one and add the other. Each fact hidden or re-graded this way hides one later new fact until the
document is next generated.

An exact answer compares two sets: the facts a version could use when it was made, and the facts a
document may use now. The record does not hold the first. A version's content names the facts it
*used*, not every fact that was eligible, and a fact row keeps only its current disclosure and
provenance, not when either changed. Holding it needs a schema change, which this change was told
not to make. The exact rule is
[#62](https://github.com/yutaasakura96/track-record/issues/62). Migration 0013 and the 2026-10-05
entry stand.

**A proposal still being written is not one ready to check.** Generation inserts the proposal and
returns; the document arrives after. Home read every undecided proposal as waiting, so for that
interval it said `A new version is ready`, `Check it first` and `New version waiting` for a diff the
server would still refuse. `renderState` now reports `proposal_generating` until generation lands,
with `pendingProposalId` set as before, and Home says so in all three places: `Wait for the new
<document>`, `A new version of <document> is being written`, `Writing a new version`. A proposal
that is ready, on any document, comes before one that is not. The overview is polled while one is
being written, as it is while an import runs, so the wording changes without a reload.

### [2026-10-08] A document is out of date by a set of facts, not a count, and a version made before that keeps the count

[#62](https://github.com/yutaasakura96/track-record/issues/62), the blind spot the 2026-10-06 entry
accepted. This supersedes that entry's first decision for every version generated from here on.

**A version records the facts it could have used.** `render_versions.usable_fact_ids` holds the ids
of the facts a document could use when the content was generated: accepted, not Private, not
Generated, the definition `usableFacts` already states. Home compares that set with the same set
now. A document is out of date exactly when they differ, and it says by what: `newFactsSince` is
the facts in today's set and not the version's, and the new `withdrawnFactsSince` is the facts in
the version's and not today's. Making a fact Private and accepting another leaves the count where
it was and both numbers at one. Putting both back leaves the document up to date, which the count
could also not have said for the right reason.

**The set is taken when generation reads the record, not when the author accepts.** It comes from
the same read `collectRenderInputs` builds the model's input from, is held on the proposal
(`render_proposals.usable_fact_ids`) and moves to the version on accept. The count was taken at
accept, so a fact that became usable while a proposal waited was counted as used by a version with
no sentence from it. That was a second wrong `Up to date`, smaller than the one the issue names,
and it goes with it.

**An edit and a restore carry the set of the version they were made from.** The 2026-09-12 rules
hold, restated for a set: an edit consumes no facts, so the edited version is out of date by what
its source was; a restore copies content forward, and the set describes the content.

For a version with no recorded set, an edit also carries its source's `fact_count_at`. Otherwise a
later restore of that edit would use the count at edit time and could call older content up to date.
Edits of versions with a set continue to record the current count.

**A version with no recorded set keeps the count rule.** Every version made before migration 0014
has a null set, and so has an edit or a restore of one. The set cannot be rebuilt: a fact row keeps
only its current disclosure and provenance, which is what the 2026-10-06 entry found. Those versions
are judged as before, by `stale_since_fact_count`, blind spot included, and report no withdrawn
fact. The first generation after the migration ends it for that document. Both counts are still
written on every path, so a restore to an old version has its number. Rejected: backfilling the set
from today's usable facts, which would state as recorded something that was not, and would mark
every existing document up to date on the day of the migration.

**What the set is not.** It is the facts any document may use, not the facts this document's
inclusions leave it. Changing an inclusion still does not mark a document out of date (2026-09-13),
nor does changing the skills curation; neither was reopened here. It is ids, so a claim reworded in
place is the same fact and changes nothing. It holds no claim text and only facts that were usable
when it was taken; a fact later made Private stays in an old set as an id, which is what lets Home
count it as withdrawn, and reaches no render by it.

**Wording.** The row reads `N new facts`, `N facts no longer usable` or `N new facts, M no longer
usable`. The Next step reads `N new facts since it was generated.`, `N facts it was generated from
can no longer be used.` or both in one sentence. A proposal's reason gains `… after N facts could
no longer be used`. The line above the rows is unchanged: it already speaks of documents that are
out of date, not of new facts.

**Storage.** An array of ids on the row, not a join table. The read is always one version's whole
set, compared in the Worker with a list of usable ids that replaces the count query in the same
batch, and nothing asks which versions a fact was eligible for.

### [2026-10-08] The importer accepts and grades facts, and flags what is worth a look; the author no longer accepts them one by one

Issue #57, points 4 to 7, and the owner's answer of 2026-10-08 to the question of which automatically
accepted facts may reach a résumé: **the AI grades facts, and flags are advice.**

**What changes.** A fact the import extracts is stored `accepted`, with `auto_accepted_at` set. The
extraction call that finds it also grades it: Measured, Attested or Generated, whether it reads as
confidential, whether the importer is unsure, and one sentence of note. `src/pipeline/flags.ts`
turns that into the stored fact and its flags. A fact graded Measured or Attested and not
confidential is usable by the next document without having been opened.

**What this supersedes.** The PRD rule that *anything a model produces starts as Generated, and
promotion is a deliberate act by the author* (`02` §5), and the first half of the 2026-08-12 entry
on accepting a Generated fact, which assumed an author pressing Accept. ADR-0002 recorded an agent's
default promotion of 112 facts as an exception to explain; it is now the rule, made by the importer
with a grade for each fact and a flag where it doubts one.

**What does not change**, because the owner asked that no confidentiality or visibility rule be
weakened:

- **Generated and Private facts never reach a render**, and the block is still at render time.
  Automatic acceptance moves who sets the grade, not what a grade permits.
- **Nothing imported is Public.** A fact arrives Restricted or Private.
- **The scrub is a floor.** A fact matching a confidential shape is Private whatever the importer
  read. The importer's reading can only add to what is kept Private, never take from it.
- **Making a Private fact usable is by hand, one fact at a time.** There is no default and no bulk
  action, on the Flagged list or anywhere else.
- **Every document is still a proposal read as a diff.** What is automatic is the fact, which is the
  source's own words with a line to check them against. Nothing written *from* facts is applied
  unread.
- **A quote that is not in the document is still discarded**, and counted. It is the one candidate
  that is not kept, and it was never a fact: with no passage there is nothing to check it against.

**Never dropping information (point 7).** The importer has no way to reject. A fact it is unsure of
keeps its grade and is flagged. One it graded Generated is kept and flagged. One it returned no
grade for at all is kept as Generated and flagged, and so is every fact of a batch whose grading
came back short. Measured without a passage is lowered to Attested, the rule the author is held to.
Nothing is deleted, as before.

**What the old rule cost** is what the owner was answering. The sidebar was reading `1,085 facts to
review` (the figure the 2026-10-05 entry quotes), each waiting on a press of its own, and a record
nobody finishes reviewing produces no documents at all.

Rejected: **accepting everything as Generated and flagging all of it**, which keeps the old rule in
name and leaves no document able to use a new fact until each is opened, the same queue under
another word. **Accepting only unflagged facts and leaving flagged ones as candidates**, which makes
a flag a gate and brings back a review queue for exactly the facts that carry numbers, the ones a
résumé most wants. **Letting the importer set Public**, which no one asked for and would widen who
may read a fact on a model's say.

### [2026-10-08] Four kinds of flag, each with its reason stored; a flag is advice and never a step

`fact_flags` (migration 0015, `04` §3.13): one row a fact and kind, a `reason` that is `not null`,
an `explanation`, and `checked_at`.

| Kind | Raised when | What it does to the fact |
|---|---|---|
| `confidential` | a shape matched, or the importer read a client, a person or an internal system | stored Private |
| `number` | the claim states a figure | nothing: it is usable |
| `unsure` | the importer said so, graded it Generated, or gave no grade | nothing beyond the grade it has |
| `repeat` | it likely restates an accepted fact at the same employer | nothing: both are kept |

**Every flag says why** (point 5), and the reason is stored rather than rebuilt, so it reads the
same on the list, on the card and in the export. A confidential reason names the *kind* of
identifier found, never the identifier: a reason is shown in a list and must not become a second
copy of what it is hiding.

**The number rule takes the fact's technology names out of the claim before it looks for a digit**,
and reads a kanji figure with its counter (`三割`, `五名`). `S3`, `EC2` and `Java 17` carry a digit
and state no figure, and a list on which every AWS fact is flagged is a list nobody reads.

**A flag is advice.** No document waits on one and no step on Home asks for one: Home says how many
are open in a sentence under the fact counts, with a link. For the same reason Home's `Confirm N
facts` step now counts only facts **the author** accepted while Generated. One the importer accepted
as Generated carries an `unsure` flag instead; counting it would have made every doubtful fact a
step again. Marking a flag checked stamps `checked_at` and changes nothing about the fact.

Rejected: **a flags column on `facts`** (an array or jsonb), which cannot hold a reason, an
explanation and a checked time for each kind without becoming a table inside a column. **Computing
flags on read**, which is right for the pair behind a `repeat` flag (next entry) and wrong for the
rest: the importer's reason is its own sentence and exists only at import.

### [2026-10-08] The overlap check carries over to automatic acceptance as a `repeat` flag, with the pair still computed on read

The 2026-09-28 entry put a likely restatement on the **candidate's** card, because that was where
the author decided. A fact that arrives accepted has no such moment, so without a change the check
would have stopped running for every new import, silently, and two wordings of one result would
both reach a résumé.

- **The stored flag says a pair exists; the pair is still computed on read**, by the same matcher,
  as 2026-09-28 decided. An accepted fact carries `likelyMatches` while its `repeat` flag is open.
- **Raised** when an import finishes, after a sort, after a fact's claim or employer is changed, and
  after a document is refiled, because a document filed under no employer has no pairs until it is.
- **Not against its own version.** Two facts read from one version of one document are that
  document's own two sentences. A candidate is still compared against everything, as before.
- **Settled** (marked checked) when the pair is gone: the other fact rejected, the claim reworded,
  the employer changed. A list item that opens onto nothing is a broken promise.
- **Never raised twice.** One row a fact and kind, inserted with `on conflict do nothing`, so a flag
  the author checked stays checked.

Rejected: **storing the pair**, which 2026-09-28 already rejected and which a second writer would
now have to keep true. **Suppressing the repeat at import**, which is dedupe's job for exact repeats
only; a lexical match is a likelihood, and dropping a fact on a likelihood is what point 7 forbids.

### [2026-10-08] `Explain this` calls the model only when pressed, once a flag, and stores the answer

Point 6. `POST /api/flags/:id/explain` is the one route that calls the model for a flag. No list,
poll, card or page load does. The answer and its token counts are stored on the flag; a second
press, a reload and the fact's own card read the stored text.

It runs at **`effort: low`**, the first call in the seam that does. The 2026-09-06 entry wrote
`high` down for the calls that decide what enters the record and left lowering it as a separate
decision; it stands for those. This call decides nothing: it restates a reason in plainer words, and it is the
only call the author waits on with a finger on a button.

A failure stores nothing and answers `503`, so the next press tries again. The call is given the
flag's kind and reason and the fact's claim, quote, grade and disclosure, and nothing else of the
record.

Rejected: **writing the explanation at import**, for every flag, which spends the tokens point 6
says to spend only on a press. **Not storing it**, which charges twice for the same sentence.

### [2026-10-08] The model seam grows from two functions to four

`extractFacts` and `generateRender` are joined by `gradeFacts` and `explainFlag`. The 2026-08-12
decision was a seam of two because the product made two kinds of call; it now makes four, and the
alternative was to hide grading and explaining inside the two names. `src/model/` is still the only
place that imports the SDK, and every test still stubs the seam and nothing below it.

`extractFacts` returns the grade with each candidate, so a new import costs no extra call.
`gradeFacts` exists for facts that were extracted before grades were asked for.

### [2026-10-08] Facts imported before automatic acceptance are sorted in batches of twenty-five, at the author's press

The candidates that predate this change, the 1,085 above, are not migrated: a migration cannot call a
model, and accepting them ungraded would make every one Generated and flagged.

`POST /api/facts/sort` takes up to twenty-five, oldest first, makes one `gradeFacts` call, and
accepts and flags all of them by the rules an import applies. The client repeats it until none
remain and shows the count falling. Twenty-five keeps one call well inside a Worker request and
makes a failure cost one batch: what earlier calls sorted stays sorted.

**It never loosens a disclosure the author set**, and makes a fact Private when it reads as
confidential. A fact the model returned no grade for is accepted as Generated and flagged, so
`remaining` falls on every call and the loop ends.

The one-at-a-time review is kept, unchanged, for an author who would rather read them. Rejected:
**a Workflow** for the sort, which is the right shape for a long import and more machinery than a
loop the author is watching needs; revisit if a batch ever nears the request limit.

### [2026-10-08] The master document is a view generated from the record, downloadable in full

Issue #57, point 1, and the owner's answers: one source of truth, and **downloadable in full,
Private facts included**.

`GET /api/master-document` builds it from the record on each read. **No model writes it and nothing
stores it**, so it cannot fall out of step and there is nothing to edit: a fact is changed on its
card. It lists every accepted fact, Private and Generated included, under the employer it resolves
to (`effectiveEmployerId`) and its project, with roles, education and certifications.

**This does not bring back the legacy master document** the brief retired (`01`, out of scope 4).
That was a hand-maintained file kept alongside the record; this is the record, read. The name is the
author's and is kept.

**It is the one place a Private fact leaves the application in a file**, and that is the owner's
decision, taken knowing it: the file is the author's own copy of their own record, and a master
document missing what the résumés leave out is not one. The page says so beside the button, and the
file's first lines say it holds Private facts and is not to be sent to an employer. It carries **no
source text**: a fact names its document and line, never the passage, so the file is not a second
copy of NDA-bound documents. The rule that Private never reaches a *render* is untouched; the
master document is not a render, is sent to no model, and has no proposal, version or .docx.

Rejected: **generating it with the model**, which would make it a document that can be wrong about
the record it is meant to be. **Storing it as a render**, which gives it versions to go stale.
**Leaving Private facts out of the download**, the option the owner declined.

### [2026-10-08] A tailored résumé is a `renders` row with a job description, addressed by its id

Issue #57, points 2 and 3. The main résumé is the `english_resume` row with no job description, and
there is still exactly one (a partial unique index on `(user_id, kind)` where `job_description is
null`). A tailored résumé is another row of that kind with `label` and `job_description` set, and
there may be any number.

**Every render route takes a ref**, a kind or a tailored résumé's id (`render-ref.ts`), so
proposals, the diff, history, compare, restore, edit and download serve a tailored résumé with no
second implementation and no second set of rules to keep equal. A version asked for under another
document's ref is a 404.

**It is given exactly the facts the main résumé is given.** The job description reaches the model as
text to read, marked as such, and decides what leads and what is left out. It is never a source of
facts, and a requirement the record does not meet is not written in. It is stored on the row, kept
out of listings and never logged: it names a company.

Creating one generates nothing. The client then calls the same Generate every document has, so a
refusal is said once, in one place, and the résumé is still there to generate later.

**English only** until #59 separates the languages. Tracking the application a résumé was written
for is #60 and is not here.

Rejected: **a `tailored_resumes` table** with its own versions and proposals, which duplicates the
most rule-laden part of the schema. **A new render kind per tailored résumé**, which the kind enum
cannot hold. **Uploading the job description as a source document**, which would extract an
employer's requirements into the author's record as facts about the author.

### [2026-10-09] The local proxy reuses ports in TIME_WAIT, because a whole suite run nearly spends the range

Found while verifying #57. A full `npm test` on a private stack failed twice the same way: 47 and 49
tests across `renders`, `smoke`, `allowlist` and `dev-session`, every one of them the proxy answering
`Control plane request failed: error connecting to server: Cannot assign requested address (os error
99)`, all inside one or two seconds near the end of the run. No assertion failed, and each of those
files passed when run alone. It is a third signature, and neither of the two a stalled run has
(2026-09-25): nothing times out and the proxy keeps answering.

**The cause is the proxy container running out of local ports.** The proxy authenticates every query
against Postgres on connections of its own (2026-09-19) and closes them itself, so each one leaves a
port in `TIME_WAIT` for 60 seconds. Sampled once a second through a run that passed, the container
held **22,811** sockets in `TIME_WAIT` at its peak, against the **28,232** ports of the default range
(`32768`–`60999`). The runs that failed took 60 to 78 seconds; the one that was sampled took 239 on a
busier machine. A suite that fits inside the 60 seconds asks for more ports than exist.

**The fix is two per-container settings on the `neon-proxy` service** in `docker-compose.yml`:
`net.ipv4.tcp_tw_reuse: 1`, which lets a new outgoing connection take a port that has waited a
second, and `net.ipv4.ip_local_port_range: "1024 65535"` as headroom. Postgres is untouched.

**Checked with the range narrowed on purpose**, because a busy machine hides the fault. With the
range cut to 7,233 ports and reuse left at the default, 239 tests failed and the proxy logged the
error 260 times. With the same 7,233 ports and reuse on, all 965 passed and it logged none.

A stack that is already running keeps its old settings until its proxy container is recreated, which
`npm run db:up` does on its own when the compose file has changed. It does not touch the volume.

Rejected: **running the server project's files one at a time**, which hides the fault by making every
run slow. **Fewer queries per test**, which moves a threshold the next test file crosses again.
**Raising the range alone**, which doubles the room and leaves the same cliff.

### [2026-10-10] The documents are two tabs, and each language's master document is the same view named in that language

Issue #59, and the owner's decision of 2026-10-05: two tabs, `English` and `日本語`, with the master
document at the top of each.

**Home's documents are a tab list, not a filter.** A filter over one list still reads as one list
with rows missing. A tab is a place: the English documents are in one and the Japanese in the other,
and each is led by the document every row under it is written from. The choice is one
`localStorage` key, as the theme is, because it says which tab is open in this browser and nothing
about the record. Screen 10 reads the same key, so `Open` on the 日本語 tab opens the 日本語 master
document without the language being carried in a link.

**A tab says when a new version is waiting under it.** The line above the rows now speaks for one
tab's rows, so without the note a proposal in the other language would be visible only in the Next
step. Out-of-date documents get no such note: nothing is lost by updating one later, and a note on
every tab is a note on none.

**"Its own master document" is the 2026-10-08 view, read in that language.** The issue says each
language has its own because every document in that language is created out of it. The record has
no second set of facts to make a second document from: a fact has no language, and a 職務経歴書 and
a résumé are written from the same ones. What does differ by language is what the record is
*called*, and the renders already have the rule (`nameInLanguage`). So `GET /api/master-document`
takes `?language=ja` and answers the same structure with the employer, role, project, school and
certification each under its Japanese name, the kanji name as the subject, and the other language's
employer name beside it. The page and the file head their sections in Japanese, write a month as
`2022年4月`, and close an education with the 履歴書's words, so a withdrawal reads `中退`.

**No claim is translated, and both documents say so.** A claim is shown as it was written in the
document it was imported from. Translating it is a model's work, and the 2026-10-08 entry rejected a
model-written master document because it could then be wrong about the record it is meant to be.
That holds for a translation as much as for a summary. So a 日本語 master document of a record
imported from English portfolios has Japanese headings over English claims, which is the truth
about that record. The intro says it on the page and the file says it in its first lines.

**The product's terms stay as they are in both.** `Measured`, `Private`, `Flagged` and the rest are
the words on the fact card. The intro, the count line and the header stay English with the rest of
the application's chrome.

The 2026-10-08 entry is otherwise untouched: still a view, still built on the read by no model,
still stored nowhere, still downloadable in full with Private facts and with no source text.
Tailored résumés stay English only, as a variant of the English résumé; that entry said "until #59
separates the languages", and separating them did not add a tailored 職務経歴書, which nobody asked
for and which is nearer #60 than this.

Rejected: **one master document row repeated on both tabs**, which is the same page behind two
links and is not "its own". **A language column on facts, so each master document lists only the
facts written in its language**, which would leave a Japanese document blind to most of the record
it is generated from. **Translating claims on the read**, above. **Carrying the language in the
URL** (`/master?language=ja`), which would make the sidebar's `Master document` row always open English
for an author working in Japanese; the stored choice follows them instead.

**Revisit if:** the author wants the claims themselves in Japanese. That is a translated render with
versions and a diff to read, not a view, and would be a new document kind.

### [2026-10-10] A tab carries its name and nothing else

Supersedes one paragraph of the entry above, "A tab says when a new version is waiting under it".
The rest of that entry stands, the remembered tab included.

**The note `new version waiting` beside a tab's name is removed.** Issue #59 asks for two tabs, each
led by its master document, and not for a status on the tab. Home's Next step already names a
document with a version waiting, whichever tab is open, so a proposal in the other language is not
hidden. The line above the rows still speaks for the rows of the open tab.

**Revisit if:** the Next step stops naming a waiting proposal, or a waiting version in the other
language is missed in use.

### [2026-10-11] Applications are in scope: one area, a fixed list of steps, and a tailored résumé lives inside its application

Issue #60, by the owner's decisions of 2026-10-05 and 2026-10-10 and the prototype review of
2026-10-10. Supersedes the second half of the 2026-08-11 entry "Renders are dated versions;
applicant tracking is LATER". Its first half stands: a render is still a dated version. Its revisit
condition was a real job search with applications tracked somewhere else, and that is what
happened. Non-goal 5 in `02` §9 and "not built at all in v1" in `03` §13 are rewritten to match.

**One area, `Applications`.** Each job is one **application**, and it holds the job description as
posted, the résumé for that job, where it stands, and how each interview went. A tailored résumé
exists only for a job, so it lives inside its application, and making one is an action on the
application. **Applications replaces the Tailored résumés screen** of 2026-10-08: the sidebar row
and Home's section go, and every tailored résumé already made is carried over as an application at
Not applied with its job description, with the company and the position left for the owner to
confirm. The row stays a `renders` row addressed by its id, as the 2026-10-08 entry made it, and the
main résumé's index keeps its meaning.

**A job is added by pasting its description**, with an optional link to the posting. The company,
the position and the key requirements are read out of the text and the owner confirms or corrects
them before anything is saved (the entry below on the fifth model function).

**The status is a fixed list of seven steps**: Not applied, Applied, Résumé passed, First interview,
Second interview, Final interview, Offer. **Rejected and Withdrawn close an application at the step
it had reached**, and a closed one can be reopened there. Any step can be skipped: a company that
never says the résumé passed is not made to. A step saves its date when it is set and the date can
be corrected. A skipped step has no date unless one is added, and "since the résumé passed" and
"since the first interview" are shown only when those steps carry a date.

**Gone quiet is derived, never stored.** An application is gone quiet when nothing about it has
changed for 14 days while the owner is waiting to hear back: Applied through Final interview, and
not closed. A step set, an interview entry added and a sent copy recorded each count as a change.
Not applied, Offer, Rejected and Withdrawn are never marked. Nothing is emailed and there is no
notification: the mark is on the list, on the application and in the sidebar's count.

**An application can hold several documents.** A tailored résumé, or documents the record already
has (the main résumé, 履歴書, 職務経歴書), or both. A Japanese application sends 履歴書 and 職務経歴書
together. **Tailoring stays English only.** A tailored 職務経歴書 is its own later piece.

**Saving an interview entry for a later round moves the status to that round**, says so, and offers
Undo. The steps and the interview entries say overlapping things, and one being behind the other is
the failure to prevent.

**A status has no colour of its own.** Green, amber and red mean measured, not usable yet and
removed (`05` §9, rule 9). The current step is the accent; Not applied and a closed application are
muted. A green Offer or a red Rejected would spend those meanings on something else.

**An application is never deleted.** One added by mistake is marked Withdrawn. This is the standing
rule, restated because the entry below on recordings makes the first exception to it.

**Suburi is reached by two hand-carried exports and nothing wired**: the job description downloaded
as a text file, which Suburi already imports, and the questions asked copied as plain text, one a
line. Both apps would otherwise hold postings and questions with no line between them. The line is
that this one keeps what really happened and Suburi keeps practice. No API, no shared database, no
shared bucket; whether Suburi takes the questions in is Suburi's to decide.

**The reviewed prototype is committed** as `docs/prototype/applications-prototype.html` and is the
reference for how each screen looks, reads and behaves. `02` and `10` are the contract; where the
prototype and they disagree, they win, and `docs/prototype/README.md` lists where they already do.
The schema (`04`), the API (`07`) and the flows (`09`) are written by the issue that builds each
part (#70 to #77), not here.

Rejected: **keeping the Tailored résumés screen beside Applications**, which is two places for one
thing. **A free-text status**, which cannot be filtered or counted and makes "since the résumé
passed" a guess. **Marking everything open as gone quiet**, which flags a job saved and never
applied to. **Exactly one document an application**, which a Japanese application breaks on the
first try. **A wired link to Suburi**, which both repos rule out.

**Revisit if:** the fixed steps turn out not to fit the applications actually made, for instance a
company with five rounds, or the owner wants reminders that leave the application.

### [2026-10-11] Applications works at phone width, and the rest of the app stays desktop only

Issue #60, prototype question 1. Supersedes the desktop half of the 2026-08-12 entry "Dark theme
only; desktop only" for the Applications screens and nothing else. That entry's revisit condition
named one narrow surface the author would want on a phone. It expected quick capture; it turned out
to be this.

**Noting an interview is a phone job.** The owner walks out of one and wants the questions written
down before they are forgotten, and the laptop is not open. So the Applications routes are exempt
from the wider-window message, and are laid out for a phone as the prototype shows at 390px: no
sidebar, a `Menu` button in the header, rows and panels in one column, the steps as a vertical list.

**Every other screen keeps the message under 1024px.** Fact Review and Diff Review are two panes and
do not survive a phone, and the reason given on 2026-08-12 still holds for them. The menu says so in
a sentence, so the other rows are not read as broken.

Rejected: **the whole app on a phone**, a much larger job for screens nobody opens there. **Keeping
Applications desktop only**, which sends the interview note to a notes app and loses the reason to
track it here.

**Revisit if:** another screen turns out to be wanted on a phone. Each is its own exception, argued
on its own.

### [2026-10-11] A status step's date is a real day

Issue #60. **The rule that calendar columns are month precision is a rule about the career
record**, where a period is `2022-04 to 2024-09` and a day is never known or rendered (`04`,
`AGENTS.md`). An application's dates are a different kind of thing: the day it was added, the day
each step was reached, the day it was closed, the day of an interview, the day a copy was sent, the
day a recording was uploaded or removed. "16 days since the first interview" and "gone quiet at 14
days" cannot be counted from a month.

**So these dates are stored and shown to the day**, and a count of days is the number of calendar
days between two of them. The date is saved as today when the step is set, and the owner can
correct it to any day up to today; the figures follow the corrected date.

**The carve-out is this list and no wider.** A period on an employer, a role, a project, an
education or a certification stays month precision with the day pinned to `01`. Nobody "fixes" an
application date to the first of the month, and nobody widens a record date to a day because
applications have them. `AGENTS.md` states the month rule without this exception today; the issue
that adds the first day-precision column (#70) corrects it there.

Rejected: **month precision with a day count from the first of the month**, which is wrong by up to
thirty days on a figure whose threshold is fourteen. **A timestamp of when the row was written
instead of a date the owner can correct**, which makes a step noted two days late two days wrong
for good.

### [2026-10-11] A sent copy is the file of the day, not a pointer to a version

Issue #60, prototype question 4. **When an application moves to Applied, every document attached to
it is frozen as sent**, automatically, with that day's date. A document recorded as sent later, for
a company that asks for an updated one, is frozen the day it is recorded.

**The copy is the file as generated at that moment, stored.** Render versions are permanent, so a
pointer to the version looks like enough. It is not. A document's header, the name and the contact
details, is assembled at download and is not in the version, and a 履歴書 version holds only its two
prose blocks while its three tables are filled from the record at download (`10`, Screen 5). A copy
"sent on 3 September" and downloaded in December from a pointer would carry December's tables and
December's address. The sent copy therefore keeps the `.docx` as it was, and what the page needs to
show it, taken at the same moment. The stored file is never changed: nothing edits it, and later
changes to the document or to the record do not reach it. Only two things touch the copy's record,
both the owner's own corrections of the move that froze it: its sent date follows a correction of
the Applied date, and Undo of that move removes the copies it froze.

The files are small; a résumé `.docx` was measured at 13,574 bytes (2026-09-04 entry). Where the bytes
are kept is for the issue that builds this (#71).

Rejected: **a pointer to the render version**, above. **A separate `Mark as sent` button**, which is
a second thing to remember at the moment the owner has just applied. **Freezing on every status
change**, which keeps copies nobody sent.

### [2026-10-11] A recording can be removed, and it is the only thing that can; recordings are audio only

Issue #60, prototype questions 10 and 12. An interview entry can carry recordings: an uploaded file,
or a link to a recording kept somewhere else.

**A recording can be removed for good.** It is the first real delete in the product. Everything
else stays, as it has since the start: an application, a status step, an interview entry, a sent
copy, a render version, a source document, a rejected fact. A recording is different in two ways.
It carries other people's voices, and the owner may be asked to delete one; and it is the only
large object the product holds. Removing an upload deletes the file from storage and it cannot be
brought back. Removing a link removes only the link. **The interview entry keeps a line saying a
recording was removed and when**, so the record shows that something was there. Remove asks once.

**Audio only, not video.** The prototype offered both, up to 2 GB a file, and the review changed
it. An hour of audio is tens of megabytes and an hour of video is several hundred, and what the
owner needs afterwards is what was said. The 2 GB figure was sized for video and does not carry
over; the limit on an audio file is set by the issue that builds upload (#76), with the type limit,
and both are explained in the interface.

**No transcript.** What was said goes in the notes the owner types. Suburi already has a
speech-to-text path and a correction step that is its core; a second one here would be the
duplication the two repos exist to avoid. **A recording is never sent to a model**, is private to
its owner, and is not in the JSON backup, which the Backup panel will say.

**A link comes first and needs no storage** (#74); upload waits for object storage, which only the
owner can set up (#76).

`AGENTS.md` says nothing is ever deleted, and that stays true of the code until removal is built;
the issue that builds it corrects the line.

Rejected: **nothing removable, recordings included**, which leaves the owner unable to honour a
request to delete someone else's voice. **Deleting an application that was never applied to**,
which the owner declined: Withdrawn says the same thing and keeps the history. **Removing the
recording's row with the file**, which leaves an interview that silently used to have one.

**Revisit if:** the owner wants video after all, or a transcript, each of which is a storage and a
privacy decision of its own.

### [2026-10-11] Reading a pasted posting is a fifth model function, and what it returns is never a fact

Issue #60. Supersedes the count in the 2026-10-08 entry "The model seam grows from two functions to
four": it will be five. The seam itself is unchanged, one module that nothing outside `src/model/`
reaches around.

**The function takes the pasted job description and returns three things: the company, the
position, and the key requirements as a short list.** They are proposed on a confirmation screen
where every field can be corrected, and nothing is saved until the owner saves. A call that fails,
or finds nothing, leaves the same screen with the fields empty to type in, so adding a job never
depends on the model.

**A posting is somebody else's text.** What is read from it describes a job, not the author. It
never becomes a Fact, never reaches a render as a claim, and is not stored anywhere a fact is. This
is the 2026-10-08 rule that a job description is never a source of facts, applied to the reading
as well as to the writing. The company is not an Employer and the position is not a Role (`CONTEXT.md`).

**The existing rules for the text carry over**: 20,000 characters at most, kept out of listings,
and never logged. A company's name, a position, a requirement, an interviewer's name, the notes on
how an interview went and the questions asked join the list of things a log never contains; a log
line carries ids and counts.

It follows the rules every model function follows (the pinned model, a prompt of its own, tests
against invented fixtures) and is built by #73. `03` §1 and §4 and `AGENTS.md` say four functions
until then, and #73 corrects them.

Rejected: **parsing the text without a model**, which reads the first line of a tidy English
posting and nothing else. **Extending `extract`**, whose output is facts with quotes and Provenance,
the opposite of what this must return. **Saving what was read without a confirmation**, which puts
a model's guess at a company name on the list as if the owner had typed it.

### [2026-10-11] Application activity, closed-day counts and later sent copies

Issue #69, review of #60. An application keeps one last-activity timestamp: the time the owner
last changed its record. Status changes and date corrections, interview additions or edits,
document choices and sent copies all update it, as do other owner edits to the application.
List order and the derived gone-quiet mark use that timestamp. The event dates remain separate:
the résumé-passed and first-interview figures use their step dates, and `since it was closed`
uses the close date even after later activity. This supersedes any event-date calculation of
last change in the reviewed prototype; the prototype stays as reviewed.

**Sent copies are recorded at two moments, and nothing is ever compared.** On moving from Not
applied to a later step, every document attached to the application that has no sent copy yet is
frozen as one; after a move back, a document that already has a copy is not frozen again by the
move. From Applied onward the
application offers one explicit action, `Record another sent copy`: the owner picks any document,
an existing one, the same one again, or a tailored résumé made after Applied, and it is frozen as a
further sent copy with its date, always. Each copy carries the time it was recorded, and the
latest is the most recently recorded, independent of the correctable sent date. The list row shows
only the latest sent copy of each document; the application page lists every copy with its date. This completes the later-copy path
in the sent-copy decision above, whose rejected `Mark as sent` button was about the move to
Applied; the prototype's picker remains a visual reference where it differs.

Rejected: **working out whether a document has changed since it was sent**, by version number or
by comparing files. A 履歴書 changes with the record at the same version, and a download stamps
the day's date into the file, so neither comparison says what the owner sent. The owner knows, and
says so.

### [2026-10-11] Editing the job fields is not activity, and neither is a save that changes nothing

Issue #70, review of the change. Supersedes one clause of the entry above, "Application activity,
closed-day counts and later sent copies": `as do other owner edits to the application`. The
last-activity timestamp moves only when a counted field actually changes value: a status set,
closed, reopened or undone; a step or close date added or corrected; and later an interview entry
and a document added or recorded as sent. Editing the company, position, link or requirements does
not move it. A save that leaves the status and every date as they were does not move it either:
the same day saved again, the step it is already at, the standing it already has. Such a save
writes nothing. Everything else in that entry stands.

Gone quiet is about hearing back. Correcting a typo in a company name says nothing about whether
the company has answered, and it must not clear the mark or move the application to the top of
the list. The same holds for pressing Save on a date that was not changed.

Rejected: **every owner edit counts**, which lets a spelling correction hide an application that
has been waiting three weeks. **Counting a write whether or not it changed anything**, which makes
the mark depend on which button was pressed, not on what the record says.

### [2026-10-12] An interview entry: questions are rows, the move is part of the save, and an entry is saved once

Issue #72, the build of S22. Three things the specification left to the build.

**Each question is a row of `interview_questions`, with a position, and not an item in an array
column.** The acceptance says the questions are stored as separate items in order, and an array
would satisfy the words. A row gives a question an id. The hand-off that copies the questions asked
(#77) reads them one by one, and anything later that points at a single question, a note on it or a
practice round made from it, has something to point at without a migration that splits arrays.
`requirements` on an application stays an array: nothing addresses one requirement.

**The entry, its questions and the status move are one write.** `POST
/api/applications/:id/interviews` saves all of it in one `db.batch`, through the same
`saveStanding` every other change to where an application stands goes through, so the dates a move
replaces are superseded and Undo is the existing `PUT …/standing`. The step's date is the entry's
date, not today: an interview noted three days late happened three days ago, and "since the first
interview" counts from when it happened. The round's values are the three interview steps' own
names plus `other`, so the entry's round and the step it moves to are one word and no mapping can
drift.

Rejected: **two requests from the screen**, the entry and then the step, which can save an entry
and fail the move, leaving exactly the disagreement the rule exists to remove. **Storing on the
entry that it moved the status**, which would have to be kept true through every later Undo and
date correction and is asked by nothing. **Ask each time** and **never move it** were the
prototype's other answers to question 7 and were not chosen at the review.

**An entry is saved once: no edit and no removal.** `10` left correcting an entry to this issue.
The reviewed prototype shows none, the issue's acceptance asks for none, and nothing in this
product is deleted. An edit raises questions the review did not see: whether the old text is kept
as an earlier version, as a corrected step date is; whether changing an entry's round or date moves
the status again or moves it back; and what happens to a recording attached to it. Building an
answer to those unasked would be deciding them. Until it is decided, a mistake in an entry is
lived with, or put right in a further entry.

Revisit when the owner first wants to correct an entry, which will be soon after real use, and
decide those three questions then.

**Not built here, by the split of #60:** the recording rows and `Attach a recording` on a card,
and the form's line `A recording is attached after you save`, belong to #74 and #76. The form does
not promise an action the card does not yet offer.

### [2026-10-12] An interview entry dates an earlier skipped interview step

Issue #72, owner decision during review. When an open application has passed over an interview
step without a date, saving an entry for that earlier round fills the missing step date with the
interview's day. The current status does not move back. A step that already has a date keeps it;
its date remains correctable through the ordinary step-date action. An entry for Other conversation
or on a closed application changes no step date. This supersedes the no-date-for-earlier-round
clause in the issue #72 API and screen specifications. The entry, its questions and any step date
are saved in the same batch. Undo restores the standing from before the entry and keeps the entry.

The first-interview figure is counted from the first interview step's date. A real first interview
recorded after the application had already reached Second interview should make that figure
available without claiming the application moved backwards.

### [2026-10-12] How a posting is read: asked for, not forced, and the same text is read once

Issue #73, which builds the fifth model function decided on 2026-10-11. That entry settled what
the function returns and where it goes. These are the choices the build made that it left open.

**`readPosting(jobDescription)` returns `{ company, position, requirements }`, behind
`POST /api/applications/read-posting`, which stores nothing.** The application is still made by
`POST /api/applications`, unchanged, when the owner saves. The route takes the text and nothing
else: the link is never sent to it. A posting that states no company is an empty string and a
`200`, because "the text does not say" is an answer; a model failure is a `503`, and the screen
treats every failure of this request alike, as the fields empty to type in.

**The tool is asked for by the prompt, with `strict: true`, and not forced.** `generateRender`
forces its tool, which `claude-opus-5` accepts. The models after it answer a forced `tool_choice`
with a 400, and a 400 here would look exactly like "the reading failed" for ever: the hand-typed
path would hide a feature that had stopped working. Asking is the form that survives a model
change, and it is what `gradeFacts` already does. An answer with no usable tool call is a failed
reading. Revisit `generateRender`'s forced call before `ANTHROPIC_MODEL` moves.

**It runs at low effort**, as `Explain this` does. It copies three things out of one page, the
owner checks all three before anything is saved, and they are waiting on it with the form open.

**What was read is held to a saved application's limits before it is proposed** (200 characters,
30 requirements of 300), so no proposal is one the save would refuse. The prompt asks for at most
eight requirements; the reader keeps twelve at most, drops blanks and repeats, and trusts nothing
about the shape.

**The same text is not read twice.** Going back to the text and on again with it unchanged opens
the check step as it was left, with the owner's corrections. The prototype read again and
overwrote them. Changed text is read again and replaces the fields, with one exception: fields
typed in after a failed reading survive a second reading that finds nothing.

**Text under 40 characters is refused by the route as well as the screen**, so a stray request
cannot spend a model call on a title. `POST /api/applications` keeps its own rule (any non-empty
job description), because an application carried over or added through the API is not this screen.

Rejected: **saving a draft application before the check**, which is the thing the confirmation
step exists to prevent. **Sending the link for the model to read**, which nothing asked for and
which would make a stored field a fetched one. **Structured output without a tool**, which the
seam has no other use of; one more shape of call to keep in step with model changes buys nothing
over a strict tool.

### [2026-10-12] Read it always reads: the read-once rule is withdrawn

Supersedes the paragraph **The same text is not read twice** in the entry above, *How a posting is
read*. The rest of that entry stands.

**`Read it` reads every time it is pressed, and what is read replaces the company, the position
and the requirements.** A reading that fails empties those three. The text and the link are kept
either way. This is what the reviewed prototype does, and "matches the prototype's add a job flow"
is the first acceptance criterion of #73.

The read-once rule kept a record of the text the fields were last read from, and skipped the call
when the text had not changed. Review of the build found what that cost. Read posting A, go back,
paste posting B, and have the reading fail: the fields still held A's company, position and
requirements, under the line saying the description could not be read, and saving paired them with
B's text. Going back to A's text then skipped the read and left the failure line over a good
reading. The exception for fields typed after a failure was partial as well: a second reading that
found only requirements emptied a hand-typed company.

Every one of those came from the screen holding two things that could disagree, the fields and
which text they belonged to. With no record of the text there is nothing to disagree: the fields
are always the last reading, or empty.

**What is given up:** corrections made in Step 2 are lost by going back and pressing `Read it`
again, and an unchanged text costs a second model call. Both were what the prototype did when the
owner reviewed it.

Rejected: **keeping the rule and emptying the fields only when changed text fails to read**, which
keeps the record of the text and the second state it makes possible, to protect corrections the
owner can retype in three fields.

### [2026-10-12] A recording by link: what is stored, what removing empties, and what opens

Issue #74, the first half of S24. The entry of 2026-10-11 decided that an interview entry can
carry a link to a recording kept elsewhere and that a recording can be removed. This is how the
link was built. Upload (#76) adds to it and changes none of it.

**One table, `interview_recordings`, with a `recording_kind` that holds only `link`.** #76 adds
its own kind and its own columns. A removed recording is the same row, and what the page reads is
one of three shapes: a link, later an upload, or a line saying one was removed.

**Removing empties the link; it does not hide it.** `removed_at` is set and `url` and `label` are
set to null and empty in the same statement, and a check on the table refuses a removed row that
still has either. So "removed for good" is true of the database and not only of the page, and the
row that stays holds an id and a time, which is all the line `A recording was removed on <date>`
needs. The label goes with the link because it is the author's words about a call with other
people, and a removed recording that kept `Their recording of the call` would still say whose it
was. The date shown is the day in Japan, like every other day on these screens.

**The routes sit under the application**, `…/applications/:id/interviews/:interviewId/recordings`,
and not at `/api/recordings/:id` as the prototype report sketched. Attaching and removing are
activity on the application (`10`, What a change is), so both write through the same
`saveStanding` as every other change to it: `last_activity_at` moves, and a write over a newer
one is refused as changed somewhere else. The path names the application that write needs.

**`http` or `https`, checked three times.** The form refuses anything else before a request is
made; the route refuses it again, since the form is not what the server trusts; and `Open` is
drawn only for an address that passes the same rule when it is read back. The rule is one
function, `isWebLink` in `src/shared/recording.ts`: the scheme, a host, and no whitespace. The
link becomes an `href`, so `javascript:` and `data:` are what this is for, not tidiness. `Open`
is `target="_blank"` with `noopener noreferrer`: the place the recording lives is not told which
application page the click came from.

**Not in the export, a link included.** S24 says recordings are not in the exported record. A
link is small and could have been, but one rule for both kinds is the one the Backup panel can
say in a sentence, and it now says it.

**`AGENTS.md` is corrected**, as the entry of 2026-10-11 said the issue that builds removal would:
nothing is ever deleted, except a recording.

Rejected: **deleting the row**, which leaves an entry that silently used to have a recording
(2026-10-11). **Keeping the link on the removed row**, which is hiding, and fails the owner who
was asked to take one down. **A text column for the kind**, where the enum is how the rest of the
schema names a closed list. **Exporting links and not uploads**, which makes the Backup sentence
two rules.

**Revisit if:** the owner wants links in the backup after all, which is one more read in
`GET /api/export` and a change to that sentence.

### [2026-10-12] Sent copies are kept in Postgres, and an application's documents are pointer rows

Issue #71. Settles what the 2026-10-11 entry "A sent copy is the file of the day" left open: where
the bytes are kept.

**The `.docx` is a `bytea` column on the copy's own row, with the page beside it as `jsonb`**
(`04` §3.17). The move to Applied and the copies it freezes are one `db.batch`, so Applied is never
saved with nothing kept and a copy is never kept for a move that did not happen. A file in object
storage could not be written in that transaction, and a failed second write would leave exactly
the half-saved state the Screen 14 spec rules out. The files are tens of kilobytes and there is one
user. The page is stored, never rebuilt: rebuilding it would read today's profile and today's
record.

**What an application is sending is a separate table of pointer rows**, `application_documents`.
A document on an application before Applied is the live document, read at its current version
every time; it becomes a file only when it is sent. Taking one off stamps `removed_at` and deletes
nothing. The tailored résumé is a row there too, so "written for this application"
(`renders.application_id`) and "being sent with it" are two facts, and taking it off loses neither
the résumé nor its versions.

**A copy knows which move froze it by the step row that move wrote**, `frozen_step_id`. A date
correction supersedes that row and writes another, and the copy is pointed at the new one, so its
sent date follows. Undo of the move finds the copies naming a live step row and stamps
`undone_at`; no route reads a copy so stamped. A plain move back to Not applied supersedes the row,
which is what makes those copies stay: the row they name is no longer live. A copy recorded by
hand names no row and is reached by neither.

**"Removes the copies it froze" is a stamp, not a delete.** The 2026-10-11 entry on recordings says
a recording is the only thing that can be removed, and that stands: an undone copy leaves every
screen and every route and stays in the table and in the export.

**An application has at most one tailored résumé, by a unique index** on `renders.application_id`.
Two requests at once cannot make two; the second is answered with the first.

**The export carries a sent copy's record and its page, not its file**, as it carries a profile
without its photo.

**On an application the untailored English résumé is called `Main résumé`** and the tailored one
`Tailored résumé for <company>`, as the reviewed prototype has them. A copy keeps the title it was
sent under. Screens 2, 5 and 6 keep the names they had.

**Two places follow `10` where the reviewed prototype differs.** The button from Applied onward is
`Record another sent copy`, and a document's row says nothing about being newer than what was
sent: nothing is compared (entry "Application activity, closed-day counts and later sent copies").
Screen 15's notice puts `Download` and `Back to the application` on its right, as `10` says, where
the prototype stacks them under the sentence.

Rejected: **R2 for the files**, above; it arrives with #76 for audio, which is large and is not
written in the same transaction as anything. **Copying the documents onto the application when
they are chosen**, which would freeze what nobody has sent yet. **Deleting undone copies**, which
would be the second thing in the product that can be deleted. **Rebuilding the page from the
version**, which is the pointer the 2026-10-11 entry rejected, by another route.

### [2026-10-12] Leaving Not applied freezes the unsent documents, by a move or by Undo

Issue #71, review of the change. Extends the 2026-10-11 entry "Application activity, closed-day
counts and later sent copies", which said the freeze happens "on moving from Not applied to a
later step" and did not say what Undo does.

**One rule, whatever made the change.** Whenever an application leaves Not applied for Applied or
any later step, by a move or by Undo, each attached document that has no sent copy yet is frozen.
Any arrival at Applied does the same. A document that already has a copy is left alone, and
nothing is compared. Further copies stay the explicit `Record another sent copy`.

The case that forced it: an application is moved back to Not applied, a document is attached
there, and Undo puts the earlier standing back. The application then stood at Applied, or at
Résumé passed, with a document on it and no copy of it. The freeze is decided in the one place
every change to the standing goes through, so no route can leave Not applied without it.

**Undo still takes back the copies the undone move froze** when it returns to Not applied
(entry "Sent copies are kept in Postgres"). The two do not meet: one Undo either leaves Not
applied or returns to it.

**Undo says what it froze.** Its confirmation is `Undone.`, followed by the sentence a move uses,
`<title> v<N> was frozen as sent.`, when it froze anything (`10`, Screen 14).

Rejected: **freezing on Undo only when it lands on Applied**, which leaves the same hole one step
further on. **Leaving Undo out of the freeze** because it restores a past standing: the documents
on the application are today's, and a standing at Applied with an unsent document is what the
freeze exists to prevent.

### [2026-10-12] Only leaving Not applied freezes; arriving at Applied from a later step does not

Issue #71, review of the change. Supersedes one sentence of the entry above, "Leaving Not applied
freezes the unsent documents, by a move or by Undo": `Any arrival at Applied does the same.`
Everything else in that entry stands.

**The rule is the one sentence.** Whenever an application leaves Not applied for Applied or any
later step, by a move or by Undo, each attached document with no sent copy yet is frozen. Nothing
else freezes automatically. A move or an Undo between steps from Applied onward freezes nothing,
including one that lands on Applied.

A document with a version and no copy can exist past Applied: a tailored résumé can be made at any
step. Stepping back to Applied, or undoing a step forward from it, froze that résumé as sent on
the old Applied date, which could be a day before the version existed, and said so. The owner had
sent nothing. Undo takes copies back only when it returns to Not applied, so that copy could not
be taken back by any route.

From Applied onward the owner says what was sent, with `Record another sent copy`.

Rejected: **keeping the freeze on arrival at Applied and teaching Undo to take those copies
back**, which adds a second take-back rule to repair a freeze nobody asked for.

### [2026-10-12] An interview entry's move freezes like any other move

Issue #71, on rebasing over #72. Extends the entry above, "Only leaving Not applied freezes", to a
route that did not exist when it was written. It changes nothing in that entry.

**The freeze is in `saveStanding`, the one write every change to where an application stands goes
through.** #72 added a second caller: saving an interview entry for a later round moves the
application there, and can take it out of Not applied. With the freeze in the step and standing
routes only, that move left an application at an interview step with documents attached and no
sent copy, which is what the freeze exists to prevent.

The copies are dated with the entry's day, which is the date the move saves. The entry, its
questions, the move and the copies are one batch, so a file that cannot be built refuses the entry
too. Undo of that move takes the copies back, as it does for any move. The screen says the same
sentence after the entry's confirmation (`10`, Screen 14).

Rejected: **freezing in the interview route as well**, a second copy of the rule to keep in step
with the first.

### [2026-10-14] An interview entry can be corrected and deleted: overwritten in place, kept when deleted

Issue #81. Supersedes the paragraph **An entry is saved once: no edit and no removal** in the
entry of 2026-10-12, "An interview entry: questions are rows, the move is part of the save, and an
entry is saved once". That entry said to revisit when the owner first wanted to correct an entry,
and named three questions to decide then. The owner asked for editing on 2026-10-12, and #81
answers the second question. The build answered the other two, and they are the owner's to
overrule.

**The old wording is not kept as an earlier version.** `PUT …/interviews/:interviewId` overwrites
the entry. A step's date is superseded and not overwritten because Undo has to put it back, and
because it is a fact about the application. An entry is the owner's own note, and the note is what
they last wrote; nothing reads an earlier draft of it, and the company and position on an
application are already overwritten the same way. **A question that stays keeps its row and its
id**, which is why the correction names each kept question by id. The 2026-10-12 entry made a
question a row so that something could point at one, and a correction that deleted and re-made
every row would break whatever pointed.

**A corrected day is followed by its round's step date, when that date was the entry's.** #81:
"the matching status step's date and the since-the-first-interview figure follow". The step's date
moves only while it still equals the entry's old day. A date the owner has set by hand since is
theirs, and so is one that came from another entry for the same round. In every other case a
changed day or round does what saving the corrected entry new would do, so the two rules cannot
drift: a later round moves the status forward, a reached round with no date takes the day, nothing
moves back. **A correction of the words alone changes nothing about where the application
stands**, including after an Undo: fixing a typo must not move the status a second time.

**Deleting an entry stamps `removed_at` and keeps the row.** #81 asks for a delete with a
confirmation, and that deleting does not move the status backwards. From the page the entry is
gone and there is no way to bring it back. In the database it stays, with its questions, as a
superseded step date and a document taken off an application stay. So `AGENTS.md` is still right
that a recording is the one thing removed for good, and the decision of 2026-10-11 stands
unchanged. The migration is one nullable column, 0021.

**A deleted entry's recording links are removed with it**, emptied in the same batch as removing
each would. The promise of 2026-10-11 is that a link can be removed for good; a link that could no
longer be reached to remove, on an entry no page shows, would break it. The confirmation says so
when the entry has one.

**Both count as activity, and both go through `saveStanding`**, so each is one transaction under
the conflict guard like every other write to an application. A correction that changes nothing
writes nothing.

Rejected: **deleting the rows**, which makes an entry the second thing in the product that is
gone for good, for no reason the recording decision gave: it holds the owner's notes, not other
people's voices, and it is not large. It can still be done later to rows already stamped; the
reverse cannot. **Keeping each earlier wording as a version**, a history nobody asked to read.
**Moving the status back when the entry that moved it is deleted**, which #81 rules out. **The
step's date always following the entry's**, which overwrites a date the owner corrected by hand
the next time they fix a typo in the entry. **Refusing to delete an entry that has a recording**,
which makes the owner remove each link first to do one thing.

**Revisit if:** the owner wants a deleted entry gone from the database and the export too, or
wants to see or restore what an entry said before a correction.

### [2026-10-14] A shared interview day leaves the step date in place

Issue #81, review of the edit rule. Supersedes the claim above that equality alone establishes
which entry supplied the step date. When another live entry on the same application and round
has the edited entry's old day, correcting that entry's day leaves the step date as it is. A
deleted entry does not count. This resolves the ambiguous shared day without tracking which
entry first set the step date.

When the owner set the step date by hand to the same day as the entry, and no other live entry
shares it, the step date still follows the edit. That ambiguity is accepted without additional
provenance or a migration.

### [2026-10-14] Omitted interview questions remain in the record

Issue #81. Supersedes the question deletion rule in the entry above, "An interview entry can be
corrected and deleted". A question left out of an edit keeps its row, stamped `removed_at`.
Only live questions appear on the application page, with positions from 0 without gaps. The
export includes stamped questions. The unique position constraint covers live questions only,
so a removed row can retain its former position without blocking another edit. This follows the
standing rule that a recording is the only thing the author can remove for good.

### [2026-10-14] Editing and deleting an interview entry wait for #82's revision precondition

Issue #81, review. Correcting and deleting an interview entry carry no revision of what the
owner was looking at. A stale edit form or delete confirmation left open in a second tab can
therefore overwrite or delete an entry just corrected in the first. The fix is the revision
precondition issue #82 adds for two-tab protection, and these two writes need it as well; it is
not built here. While either write is pending, its Cancel or Keep it control is disabled, so the
form cannot close on a write that still lands.

### [2026-10-14] Applications holds back what leads to a desktop screen, rather than leading there

Issue #75, settling the question `10` left open. In a window under 1024px, Résumé for this job does
not offer `Make a tailored résumé`, `Generate`, `Regenerate`, `Review changes`, `Open it`, `History`
or `Import a document`, and says once in the panel why. The threshold is the width gate's, 1024px,
not the 720px phone layout's, because what decides is whether the screen behind the control would
open; between 720 and 1024 the layout is the desktop one and those screens still ask for a wider
window.

**Rejected:** **Keeping the controls with a note beside them**, which leaves a tap that leads to a
screen saying the window is too narrow, the failure the desktop gate exists to prevent. **Disabled
controls with the reason in a tooltip**, which a phone has no way to show.

**Revisit if:** Diff Review or version history is made to work at phone width.

### [2026-10-15] An uploaded recording streams through the Worker, up to 90 MB, and the limits are the platform's

Issue #76, the proof the issue asks for before any screen. The question was whether an audio file
large enough for an hour-long interview can go in through the Worker to R2 and come back out with
seeking, inside the Worker's limits, without the file ever being held in memory.

**What was measured** (2026-10-15, `wrangler dev --local` 4.124.0 with R2 emulated on disk, an
Apple-silicon laptop; invented files of random bytes behind an MP3 header):

| | 95 MB file | 300 MB file |
| --- | --- | --- |
| Upload, body piped to `R2Bucket.put` through a `FixedLengthStream` | 200 in 3.0 s, size exact | 200 in 11.9 s, size exact |
| Peak resident memory of the runtime during the upload (worker and emulated R2 together) | 132 MB | 133 MB |
| Download, `object.body` returned as the response | 200, SHA-256 identical | 200, SHA-256 identical |
| A ranged read 1 MB long at 90 MB (250 MB) in | 206, the bytes identical | 206, the bytes identical |

Peak memory did not grow with the file: 300 MB went through with the same peak as 95 MB, and 300
MB streamed into a digest in the Worker alone peaked at 69 MB. Nothing is buffered. A body whose
first bytes are not audio was refused with a 422 before anything was stored. One finding shaped the
code: **erroring a stream already piped into `put` crashed the local runtime**, so the format is
checked by reading the first bytes off the body before the put starts, and those bytes are written
back in front of the rest.

**What the platform sets** (Cloudflare docs, Workers limits, read 2026-10-15): a request body is at
most **100 MB on the Free and Pro account plans** and a larger one is refused at the edge with a 413,
before the Worker runs; a response body has no limit; memory is 128 MB an isolate; CPU time on the
paid plan is 30 s as `wrangler.toml` sets it, and waiting on R2 does not count towards it. The edge
limit cannot be reached locally and was not measured; it is the documented figure.

**So the limit is 90 MB a file**, sent as the raw body of one request, never as a form, which keeps
the whole of the 100 MB to the file and leaves room under it whichever way the edge counts a
megabyte. At the bitrates a phone records speech, 64 to 128 kbps, that is an hour and a half to
three hours. **The types are MP3, M4A, AAC, WAV, FLAC and Ogg**, recognised by their first bytes on
the server and by the file's name and type in the browser; the stored type is the one the server
recognised, not the one the browser claimed. WebM is left out because what a browser records as
WebM is as often video. An M4A or Ogg file can in principle hold a picture track; the check is of
the container, not of every track inside it, which is accepted.

**The file goes to R2 first and the row is written after**, so a row never names a file that is not
there; an upload that fails or is cut off leaves no row, which is the state `10` asks for. If the
row then cannot be written, the file just stored is deleted. Removing one deletes the file first and
then empties the row, so a removal that fails half way is finished by trying again. The key is the
owner's id and the recording's id, and never the file's name.

Rejected: **multipart upload in parts under 100 MB each**, which would allow files of any size at
the cost of a second kind of half-finished upload to clean up. Nothing measured so far needs it.
**A presigned URL straight to R2**, which needs an R2 access key as a secret and a bucket CORS
policy, both outside the Worker, for a file the Worker streams within its limits anyway.
**`multipart/form-data`**, whose framing counts against the 100 MB and which Workers parses by
buffering.

**Revisit if:** the owner has a recording over 90 MB, most likely a long WAV, which is the day to
build multipart upload; or the account moves to a plan with a larger request body limit.

### [2026-10-15] A video in an MP4 or Ogg container is refused by the browser, and a removal empties the row before it deletes the file

Issue #76, review of the entry above. Two of its statements are superseded.

**A whole video is refused, not accepted as a container.** The generic MP4 brands `isom`, `mp42`,
`mp41` and `iso2` stay accepted, because that is what an Android phone writes on an M4A; they are
also what a phone camera writes on a video. So before anything is sent, the browser walks the MP4's
boxes by their size headers alone (64-bit sizes and a size of 0 included) to `moov`, wherever it
sits, and refuses the file when any `trak`'s `mdia/hdlr` names a `vide` handler. An Ogg file whose
first stream begins with a Theora packet is refused the same way. The refusal names the file, says
it is a video and that the app keeps audio only, with the kinds and the 90 MB limit.

**The server does not re-inspect tracks.** It keeps the 12-byte check of the first bytes. The body
is streamed straight to R2 and is never held, and an MP4's `moov` can sit at the end of the file,
after the media, so reading the tracks on the server would mean buffering the file or reading it a
second time from R2. The browser's check, with every file reachable only by its owner, is enough
for an app with one owner.

**Removing an upload empties its row first and deletes its file after.** The entry above deleted
the file first so that a failed removal was finished by trying again; but the row is written under
the application's conflict guard, and a removal refused with `409` then left a row naming a file
that was gone. Now the row is emptied, under the guard, and only then is the file deleted, for one
recording and for every upload on an entry being deleted alike. A refused removal leaves the file
playable. A delete that fails after the row is emptied leaves a file nothing names or serves; it is
logged by recording id, never by name.

**Revisit if:** the app has a second user, or the server comes to read a whole upload for another
reason, which is the day to check tracks there too.

---

### [2026-10-16] Import helpers come first, then quick capture

The planning of 2026-10-16 asked the owner seven questions about what to build next. The owner took
the recommended option on six; on the Word question the owner chose to build it, and widened it to
"different kinds of docs". This entry and the three after it record the answers. Supersedes, in the
2026-09-28 entry "The back catalogue is the next feature", the sentence "Quick capture comes after
that": quick capture is built now, not after #39.

**Agents first make the owner's remaining imports quicker, then build quick capture**, so it is
ready the day the import ends. M3 is the milestone that matters and its gap is the owner's import;
quick capture is the one `MUST` story still unbuilt (S12). It was held back on 2026-09-28 for where
the owner's attention goes, and building it costs the owner only these answers and one check. The
work is four issues, in this order: #92 the cost readout, #93 the multi-file import, #94 Word and
PDF, #95 quick capture.

Rejected: **import helpers only**, which leaves the last `MUST` story waiting on the owner's
import. **Quick capture only**, which leaves the import one file at a time. **A later item**, the
LinkedIn text or a tailored 職務経歴書, while M3 is still open.

The owner's import steps (#38, #39) stay the owner's. Fake or seeded data is fine in development
until a feature is fully built (owner, 2026-10-16).

---

### [2026-10-16] Several documents are imported in one go, each filed under its own employer; cost is decided from a readout

Supersedes the 2026-09-28 entry's "One document at a time, through today's Documents screen" for
the queue, and keeps its rule that effort is measured before it is changed.

**The import takes several files at once, and each file gets its own employer in the same step**
(`09` Flow 8, `10` Screen 3, #93). The portfolios sit in four employer folders, so one employer per
set would split one sitting into four. The queue does not change what a reading costs, only how
often the owner comes back, and since #57 removed per-fact review, coming back is most of what is
left. Extraction still runs one document at a time, never in parallel, and a failed document does
not affect the others. Rejected: one employer for the whole set; keeping one file at a time.

**Whether imports get cheaper is decided after a readout shows real numbers.** The token columns
migration 0004 added to `import_chunks` have never been read, which is why the 2026-09-28
measurement was never taken. #92 builds `npm run measure:import`, which prints one import's tokens
and estimated cost, the batch price beside it, numbers only. The owner imports one more portfolio at
today's setting (effort `high`) and reads it; lowering effort or building the Message Batches path is
then decided in an entry of its own (`03` §12 row 4). Rejected: keeping today's setting without
looking, the batch route now, and a lower effort now, which risks thinner facts, the project's named
riskiest assumption (`docs/01`).

**Revisit if:** the readout shows one import costs little enough that neither cheaper path is worth
building, which closes row 4 with no code.

---

### [2026-10-16] The import reads Word and PDF as well as Markdown and plain text

Supersedes the `.pdf` line of `03` §5.1 ("deferred, possibly permanently") and `03` §12 row 19b
("deferred indefinitely"). Some of the owner's documents are Word. In the owner's words, the import
"should accept different kinds of docs. mainly i think its markdown but to be sure lets make it
accept different types."

**In scope, built by #94:** `.md`, `.markdown` and `.txt` as today; **`.docx`**, by the OOXML walk
`03` §5.1 already specifies, because it is the format the owner named and the one their work
documents come back in; **`.pdf`**, through `unpdf`, because a document kept only as a PDF is the
next most likely, and `unpdf` is a serverless build of PDF.js meant for edge runtimes. That it runs
on workerd is **unverified** and is proved first, as `docx` was on 2026-09-08. A PDF's line breaks
are layout rather than paragraphs, so its extractor states its own rule for joining them, and a PDF
with no text layer is refused with that reason.

**Out of scope, refused with a reason that names the types that work:** `.doc`, `.rtf`, `.odt`,
`.pages`, HTML, and images or scans (no OCR). None is known to hold a document of the owner's, and
each is a further extractor whose paragraph rules would have to be pinned like these.

**Each format stamps its own `extractor_version`**, and no existing version is re-extracted (`03`
§5.1). Rejected: converting by hand, which the owner declined; `mammoth` for `.docx`, for the
paragraph-boundary reason in `03` §5.1.

**Revisit if:** a real document of the owner's arrives in a type outside the list.

---

### [2026-10-16] Quick capture: the model splits and words the claims, the owner confirms, and it saves into the record

S12, built by #95. `09` Flow 6 is rewritten to this; it predated #57 and had captured facts waiting
for an accept press.

**The model splits and words; the owner confirms.** A sentence or two becomes one or more claims
worded like imported ones, plain, as the renders rely on (`02` §6.4), with month and employer or
project filled in when the text says them. The screen asks only for what is missing: when, which
employer, what changed, what proves it. This is a sixth model function; `03` §1 and §4 and
`AGENTS.md` say five until #95 lands and corrects them. **If the call fails or finds nothing, a
plain form opens instead** with the text kept, so adding never depends on the model, the rule the
job-posting reader follows (2026-10-11). Rejected: a plain form alone, which leaves splitting and
wording by hand; a back-and-forth chat, which cannot be kept under a minute.

**A captured fact goes into the record on save.** The confirm step is the check, and a second press
is the queue #57 removed; the fact can still be edited or rejected on its card (S2). It has no source
passage and no quote (`04` §3.7) and is **Attested**, never Measured. The model words it but the
owner's confirmation is the ruling, so the grade is recorded as the owner's. That meets the
2026-08-11 rule, kept on 2026-10-08 for a fact captured without a passage, that a model's wording is
promoted only by the author (`02` §5).
Disclosure is **Restricted**, and the confidential-shape check still makes it **Private**, the floor
imports have. Rejected: saving as a candidate to accept later.

**Quick capture works at phone width, and the rest of Home stays desktop only.** A second exception
to the 2026-08-12 desktop rule, argued on its own as the 2026-10-11 entry asks: a win is written down
on the way home, as an interview note is. It is a single-column form laid out as Applications is at
390px (`10` Responsive behaviour). It is reached from the menu on a phone. Rejected: desktop only,
which makes capture wait for the laptop.

**Revisit if:** the plain form turns out to be what the owner uses, which would make the model call
cost without saving time.

---

### [2026-10-16] The import queue is the server's, held in `import_status`

Built by #93, under the 2026-10-16 entry that several documents are imported in one go.

**The server keeps the queue, not the page.** The set is sent in one `POST /api/imports/batch`, and
every accepted file is stored `queued` in one transaction before it answers (`07` §5); the next
waiting version is started by the upload, by a retry and by the end of every run, done or failed
(`03` §5, `src/pipeline/queue.ts`). The owner can close the tab after `Import` and every
document is still read, which is Flow 8's "every import survives independently". Rejected: the page
sending each file only once the one before is read, which stops the rest the moment the tab closes.

**No new table.** A claim is one conditional `update` of `import_status`, and a partial unique
index, one `extracting` version per user, is what makes two racing claims safe on a driver with no
interactive transactions (`03` §5). Rejected: a batch row, which would be a batch that can be half
committed; the set is a `batch_id` on each version instead. **A retry requeues only a `failed`
version**, because requeuing one being read would let it be claimed and read twice. **A run that
throws past its steps is marked `failed`**: left `extracting`, it would now hold every import behind
it, where before it held only its own document. **A claim whose Workflow never started is
relaunched**: the Workflow instance ID is the version ID, so an upload, `start-next` or a Home or
Documents read that finds the `extracting` version's instance missing creates it again, restarts
one that is complete or errored, and leaves any other alone. Rejected: a timeout or cron that fails
a stale claim.

**Revisit if:** a version is ever found stuck `extracting` behind an instance in some other state.

---

### [2026-10-16] Word and PDF import: `unpdf` runs on workerd, PizZip unzips Word, and Word and PDF files may be 10 MiB

Built by #94, under the 2026-10-16 entry that the import reads Word and PDF.

**`unpdf` is proved on workerd, in both runtimes the 2026-09-08 spike named.** In the suite, which
runs inside workerd (`tests/extract-formats.test.ts`, `tests/import-formats.test.ts`), a PDF built
by the test is parsed through `POST /api/imports` and its quotes anchor. Under `wrangler dev`, the
bundler the suite does not exercise, a PDF chosen in the browser was read by the dev Worker and its
facts opened in Fact Review; a PDF with no text was refused on its row. `unpdf@1.8.1`, not the
1.9.0 published the day before. The Worker upload is 7,394 KiB, 1,539 KiB gzipped, under the 10 MB
paid limit; nothing of it reaches the client bundle, which imports only `src/shared/import-file.ts`.

**PizZip unzips a `.docx`, not `fflate`** (`03` §5.1). It is a dependency already, and the 履歴書
render has run it on workerd since 2026-09-08. Rejected: `fflate`, a second zip library proved for
the same job.

**Each format's rule is pinned and named** — `docx-1` and `pdf-1`, beside `plaintext-1`, which is
unchanged (`03` §5.1 states both rules). A PDF's printed lines are joined into paragraphs, so a quote
across a wrapped line anchors as the sentence reads, with a space at the break; a quote that keeps
the printed break is discarded, as any other near miss is. A test asserts that no version is
re-extracted: an older version keeps its text, extractor and file when its document is imported
again in another format.

**Word and PDF files may be 10 MiB; Markdown and plain text stay at 2 MiB.** A Word or PDF file
carries images and fonts the import never reads, so a few pages of text can be several megabytes,
and the 2 MiB limit would refuse documents for what is not read. The file is still kept whole in
`original_bytes`. Rejected: one limit for every type, and limiting the extracted text instead of the
file, which would mean storing a file of any size.

**A set imported together is now 20 MiB, down from 95 MB.** All of a set is written in one database
request (`07` §5, the 2026-10-16 queue entry), and that request carries each file as hex
`original_bytes` and again as `extracted_text`, under Neon's 64 MB limit on a query over HTTP. 95 MB
was Cloudflare's request limit, and a set that size could never have been written in one request;
with 10 MiB files, three would have been enough to fail. The server also bounds each write's
encoded size, which the 20 MiB of uploaded bytes alone does not (`07` §5). Rejected: writing each file of a set in its
own request, which would let a set be half stored.

**Refusals name the reason, before storage and before the model:** any other type names the four
that import, and a `.doc` is told to be saved as `.docx`; a damaged `.docx`, a PDF that will not open
and a PDF with no text each say so. The picker's `accept`, the copy that names the types and the
server's refusal are built from one list, `IMPORT_FORMATS`.

**Revisit if:** a real document of the owner's is refused at 10 MiB, or a PDF of theirs reads with
its paragraphs joined wrongly — which would be `pdf-2`, a new version, never a change to `pdf-1`.

---

### [2026-10-16] Quick capture as built: a month column, the card on the capture screen, and no number flag

Built by #95, under the 2026-10-16 entry that the model splits and words the claims and the owner
confirms. What that entry left to the build:

**A captured fact keeps its month in `facts.occurred_on`** (migration 0025), month precision like
every calendar column. Imported facts read their time from their employer and project and leave it
null; a captured fact has no document to date it, and the owner says when on the form. Rejected:
writing the month into the claim, which a render would then repeat as prose, and dropping it, which
makes `When was this?` a question whose answer goes nowhere. It is stored and shown on the card and
editable there; no render reads it yet.

**A captured fact's card is on the capture screen.** Every other card is beside the passage it was
read from, and a captured fact has none, so the master document and the Flagged list open it at
`/capture?fact=<id>`. Undo on a rejected one returns it to `accepted` with the owner's grade,
never to `candidate`: it was never waiting to be sorted. Rejected: a pseudo-import holding every
captured fact, which would put a two-pane screen with no source in front of them.

**`what changed` and `what proves it` are asked beside the claim, and answered in it.** The month
and the employer or project have fields; a result and its evidence are the claim itself, so the
question tells the owner to say it there. Rejected: separate answer fields joined onto the claim on
save, which saves a wording nobody confirmed.

**No `number` flag on a captured fact.** It asks for a number to be checked against its passage,
and there is none; the owner typed the number and confirmed it. The confidential-shape flag is kept,
since it says why the fact is Private. A captured fact is not repeat-flagged: the repeat check
looks only at facts the importer accepted and nobody has graded, and a captured fact is graded on save.

**The draft is kept in the browser's storage**, not on the server, so nothing is created before
save and a reload opens it where it was left. It is the owner's own device, and it goes on save or
`Discard`.

**Revisit if:** a render needs a captured fact's month, which would add it to what generation is
given (`03` §4.2).

---

### [2026-10-17] A demo seed resets one user to a complete invented record

The owner, looking at the live site, asked for fake data so the screens are not blank, and then
said to delete what is in there and recreate it from scratch so nothing is inconsistent. The
product and UX evaluation of the same day wrote and tested the seed; it is committed as
`scripts/demo-seed/` and run as `npm run db:seed:demo` (`docs/12` §5a).

**Documents go through `runImport` with a scripted model.** Chunking, quote anchoring, the
confidential-shape scrub, grading, flags and repeat detection run as they do for an upload, so the
demo cannot drift from the app's invariants, and a reset needs no API key. Rejected: inserting facts
directly, which skips every rule the import enforces.

**The reset is one user's, in foreign-key order, in one transaction, and keeps the sign-in.** It
deletes everything the user owns except `users`, `sessions`, `accounts` and `verifications`. A test
compares the order with every table that has a `user_id` column, so a table added later fails the
suite until it is listed. Rejected: deleting the user, which signs the owner out and re-keys the
Google account link.

**Refusals, all before a write:** `track_record_test`; a remote host without `--remote-after-backup`;
a user with an uploaded recording not yet removed, without `--recordings-deleted`, because R2 is
outside the script's reach and the objects are keyed by the user id. Production is run only on the
owner's instruction, after a backup.

**Renders are not seeded.** A résumé is the model's work, and Generate is the step a demo is for.

**Revisit if:** a stored render fixture is wanted so Home shows documents straight after a reset (it
needs stable fact ids or a fixture that names facts by claim), or a second persona is wanted.

---

### [2026-10-18] A heading is a change in the diff, and a first version is read, not compared

The hands-on evaluation of 2026-10-17 regenerated the English career story and every chapter title
changed. The review screen showed none of it, because the diff engine aligned and compared blocks
and never read `heading` (issue #105). It also showed a first version as two columns, the left a
wall of `no matching line` boxes.

**A heading is a `DiffChange` with `target: "heading"`**, not a special panel: it takes the same
selection, navigation, counts and rationale bar as a block. Its rationale is its own kind,
`heading_changed`, and says that a heading is written with its section and not from a fact, because
there is no fact to cite and an empty rationale is a defect. Rejected: a separate "headings" strip
above the columns, which would have been a second place to read a change and a second thing to keep
in step with the navigation.

**A section with no blocks is not diffed.** It is not in the document (`docs/10` Screen 9), so a
change to its heading is not one the author could ever read.

**A first version is shown as the document.** The diff response carries `preview`, the proposed
content, only when there is no current version. The footer's `Keep current version` becomes `Discard
draft` there, since nothing exists to keep; dismissing is unchanged and the proposal is retained
as dismissed. The old `v1 kept` result line, which was wrong for a first version, now says nothing
was saved.

**Revisit if:** a heading's rationale should say who set it (a fixed scaffolding heading against a
model-written one), which needs the generator to mark them.

---

### [2026-10-18] The master document becomes the career record, and reads like a CV

The owner, on the live site: "not really human readable … it looks like just a bunch of random
words." The evaluation of 2026-10-17 traced it to the page printing every fact's storage labels at
one weight (`MEASURED RESTRICTED FLAGGED file.md L13`, with Restricted on 55 of 59 lines because it
is the importer's default), to no order inside an employer, and to figures that did not stand out.
Issue #112; the owner chose the name.

**Renamed Career record**, on the page, the sidebar, Home and the file (`career-record-<language>-<date>.md`,
`キャリア記録` under 日本語). The path `/master`, the API routes and the code's names stay, so no
link and no other lane's work breaks. Record keeps its name here; the owner's rename of it to Career
timeline belongs to the issue that redesigns that page.

**A CV's structure.** Contents down the side, an employer a chapter, a project a section, and each
split into **Results** (Measured, including claims with no written number) and **What I did** (the
rest). Figures
are found by rule, not by a model, and skip what the number flag skips: a digit inside a word, a
year, a version or address, a technology's own digits (`figures` in `src/shared/master-document.ts`).

**A mark only where a fact is unusual:** `Private`, `Not confirmed` (Generated, Home's word for it)
and `Added by hand` (quick capture). The rest of what the old line said is one hover away: the claim
links to its card and its title names the document and line. Rejected: a hidden link revealed on
hover, which still took a line's room and left rows uneven; and keeping the labels in a lighter tone,
which keeps the rule printed on every line.

**One sentence of counts, and flags in the sidebar's unit.** The page said `29 flagged to check`
(facts with a flag) beside the sidebar's `34 to check` (flags). Both were true and the pair read as
a bug; the page now counts open flags, as the sidebar and the Flagged screen do (`34 flags to check`).

**Three filters**, kept in `?show=`: Results with a number (Measured facts whose claim has a figure
found by `figures()` with the fact's technologies; an Attested What I did fact stays out even if its
number is highlighted), Kept out of documents (Private or Generated), and Not used in any document
yet: usable, and cited by the current version of no
document, tailored résumés included. Rejected: counting any version ever accepted as use, which
would keep a fact the author dropped from the résumé off this list for good.

**The file follows the page.** The same contents, chapters, Results and What I did, figures in
bold and the same marks; a fact's document and line go in an HTML comment at the end of its line,
the file's version of a hover. Nothing is translated, as before.

**Revisit if:** the rule that finds figures misses or over-reaches on the owner's real record, or
the Results split needs facts the provenance does not separate.

---

### [2026-10-18] A document is read in the app, as its download would hold it

The owner, on the live site: Home offers History, Download and Regenerate for each document, "but
there's no way to view it. the user has to download it to see the document." Issue #106 adds
**View** to every generated document on Home, every row of the version history and every document
on an application, opening Screen 17.

**The page is the download's, assembled today and never stored.** `GET /api/renders/:ref/page`
reads the same inputs `buildDocumentFile` reads (the profile's identity lines, a 履歴書's tables from
the record, today's date) through one shared step, and returns the page a sent copy stores beside its
file, without building the `.docx`. It refuses on the same withheld facts with the same `409`, and
the screen says that refusal where the page would be. Rejected: showing the stored content as it was
accepted, which would show a document that will not leave the tool, or a contact line the file no
longer carries.

**The reader is the sent-copy reader's**, with the page set on a card at the reading measure in
the theme's own tokens. The printed title, identity block and sections follow the file's structure.

**It opens at any width, the third exception** after Applications and Quick capture. A tailored
résumé is read from its application, which works on a phone, and reading needs no second pane.
History, Edit and a new version remain reachable in the header at every width; their destination
screens retain the desktop width gate.

**Revisit if:** the "show where each line comes from" rail is built (evaluation proposal 8), which
needs block ids on the page and so a page built from the version rather than from `SentPage`.
---

### [2026-10-18] The English résumé's header has fields of its own, and its phone is opt-in

The 2026-10-17 evaluation found the English résumé carried a name and an email and nothing else: no
headline, no city, no phone, no links (issue #108). The 履歴書 phone could not fill the gap, because
`docs/02` §6.2 keeps address, phone and date of birth in the 履歴書 alone, and `RenderIdentity`
encodes that by not carrying them.

**The owner chose separate, opt-in résumé fields** (option (a) of the evaluation's Q1): headline,
city, country, LinkedIn, GitHub, portfolio and a résumé phone, seven nullable `resume_*` columns
on `profiles`. Each prints in the English résumé's header only when filled: the name, the headline
under it, then one contact line, `City, Country · email · phone · links`, with links printed without
their scheme. Rejected: reusing the 履歴書 phone (option (c)), which would put a restricted column on
the identity projection and is how a phone eventually reaches a render it should not; and a
checkbox to "show my phone on the résumé", which is the same thing with a switch on it.

**The fields are composed by the renderer, like the name.** They are not sent to the model, and
the career stories and the Japanese renders print none of them. A link without a scheme is saved
with `https://`; anything else that is not an http(s) address is refused, since the résumé prints it
as a link.

**Revisit if:** the career story or a tailored cover note wants a headline, or the layout of the
header (issue #107) wants the links as hyperlinks rather than text.
---

### [2026-10-17] An English document is checked for Japanese before it is offered for review

The owner, reading the English career story downloaded from the live site, said it was not usable.
The evaluation of the same day generated it twice from the demo record: the first was written in
Japanese throughout and respelt three of the record's names, the second had English prose under a
Japanese heading on every chapter. Both reached the review screen, which does not show headings
(issue #104).

**The language is stated inside both English registers, with what to do about the Japanese the
prompt carries.** The record keeps one business description and one industry per employer, and an
author who keeps a 職務経歴書 keeps them in Japanese. An English prompt now marks every free-text
field held in Japanese `[recorded in Japanese only]`, and the registers say to write it in English
or leave it out. 資本金 and 従業員数 are printed in English for an English document. A fact's copy of
its employer's industry and its project's summary is dropped from an English prompt when it is
Japanese, because it cannot be labelled inside the facts' JSON and the lists carry both. Names of
employers, schools and projects are never labelled and never translated: the registers copy them
character for character, in the script the record holds them in.

**What comes back is checked, and a failure is retried once, then refused.** `src/render/language.ts`
measures the share of Japanese script in the headings and, separately, in the blocks, against 5%,
after taking out the names the record holds only in Japanese. Separately because the second story's
Japanese headings came to under one percent of the whole document. A career story's employer
chapter must also name its employer exactly as the record writes it; the chapter is keyed by the
employer's id, so this is a lookup. A twice-failed generation is marked failed with a plain reason
and never becomes a proposal. Both calls' usage is recorded.

**Rejected:** translating the record's Japanese fields before the prompt (a model call per field,
and a translation nobody reviewed standing in for the record); checking the whole document as one
share (misses the heading failure); holding the résumé to the employer-name check (nothing ties a
résumé section to one employer by key, so it would be a match on prose).

**Revisit if:** a legitimate English document trips the 5% line, or Japanese documents are given an
equivalent check (out of scope here).

---

### [2026-10-18] English renders check record names before review

This supersedes the 2026-10-17 decision to leave résumé employer names unchecked. An English
résumé's employer-section heading, education row or project row that names an employer, school
or project must carry one of the record's names exactly. A generic section title — "Experience",
"Education", "Skills", 職務経歴 and the like — names none of them and is not held to it: a
tailored résumé with one "Experience" section was being refused as a changed name. Which entries
appear, and in what order, is left to the register and is not checked here.

Both English renders check headings and rows for altered employer, school and project names,
including short names. Career-story employer chapters additionally use their employer ids to
require the recorded name in the chapter. A near-miss scan of paragraphs and bullets uses only
names of at least six characters and name-like context, to avoid treating ordinary word forms as
misspelt short names. A name failure follows the same retry-once refusal path as a language
failure. Japanese renders are outside this check.

---

### [2026-10-19] Record becomes the career timeline: one card per employer, counts from their own route

The evaluation of 2026-10-17 found the record screen read as five unrelated lists: roles apart from
their employer, projects apart from both, 60 ticked `Appears in` boxes on the demo record, and none
of how long a job lasted, how much backs it, where the profile is edited, or that a certification
has lapsed. Issue #113; the owner chose the name on 2026-10-17.

**Renamed Career timeline** on the page, the sidebar and Home's link. The path `/record` and the
code's names stay, as `/master` did for the career record.

**One card per employer, newest first,** with its roles and projects inside it, so a promotion and a
project are read under the job they belong to. `Add a role` and `Add a project` inside a card start
the form under that employer; the form keeps the Employer select, so a row can still be moved.
Projects with no employer keep a section of their own, as the English résumé gives them one.

**Counts come from a route of their own,** `GET /api/career-timeline`, ids, counts and months only.
Rejected: adding counts to the five collections, which would make a plain list read facts for every
caller; and reading the career record's payload, which carries every claim to show five numbers. An
employer counts what `effectiveEmployerId` resolves to it, so a fact filed through its project or
its document counts where every render files it.

**The gap warning is the 履歴書's own,** `unexplainedGaps` over `collectRirekishoRecord`, so a row left
out of the 履歴書 is a row the warning no longer counts and the screen cannot disagree with the
download. A gap sits above the first card that started before it ended; one before every job sits
after the oldest card.

**Inclusion is one line naming only the exceptions,** with the five boxes behind `Change`. The
setting and its rules are unchanged (2026-09-13).

**Expiry chips say only what is true.** The mockup's `expired · hidden on résumé` is not: an expired
certification still prints. The chip reads `expired YYYY-MM`, or `expires in N months` up to three
months ahead, neutral, since green, amber and red are not decoration (`05`). The profile card shows
what the résumé header shows (name, headline, city and country, email); the address and birth date
are named as 履歴書 only and not shown, and the résumé's opt-in phone and links stay on the form.

**Revisit if:** the author wants an expired certification left off the résumé, which is a render
rule and not this screen's; or a career long enough that a card per employer stops fitting on a
screen.

---

### [2026-10-21] Clarify the English prompt and failed proposal contract

This corrects the 2026-10-17 entry's scope: Japanese free-text fields in the prompt's record lists
are labelled, while fact claims remain in their recorded language. A rejected generation retains
its proposal row with `generation_status = failed` and a plain reason; it stores no reviewable
content. The render pipeline contract is in `docs/03` §4.2 and §6.

---

### [2026-10-21] Career timeline wording follows render inclusion

This supersedes the extra provenance and secondary-school wording in the 2026-10-19 timeline
entry. Employer footers count imported documents and achievements only; quick-capture facts still
count as achievements. Inclusion lines always list every excluded document, even when only one
document remains included. An upper-secondary education chip names the English résumé as excluded;
a lower-secondary chip also names the 職務経歴書. The 履歴書 gap warning remains visible with education
but no employers.

---

### [2026-10-18] The English résumé is laid out from the record; the model writes the summary and the bullets

The owner, on the downloaded English résumé: "It's not something I would submit to an employer." The
2026-10-17 evaluation found the bullets sound and everything around them wrong: the app's title
"Résumé (English)" above the name, each job as one run-on line with its dates printed twice in ISO
form, Skills last, a Japanese faculty name, an expired certification, a TOEIC score inside the
summary, Word's default look and a file called `resume-2026-10-17.docx`. Every one of those came from
asking the model to write data (#107).

**The 履歴書's split, applied to the résumé.** The model writes the summary and the bullets, and the
file is assembled on download from the version and the record (`src/render/resume.ts`): job headers
(company, city, `Mon YYYY – Present`, every title held with its dates when there is more than one),
the skills curation, education at university level and above, current technical certifications and
a Languages line, in the order Summary, Skills, Experience, Projects, Education, Certifications,
Languages. Rejected: keeping the model on the job line with a stricter format, which is a hope, and
storing the record-derived sections in the version, which would go stale on the first correction to
the record, the reason the 履歴書's tables are read at download (`docs/03` §6).

**Bullets are keyed by employer id**, `employer:<id>`, the key the career stories already use, so a
header is joined to its bullets exactly and the attribution check resolves the employer from the key.
After parsing, unknown or duplicate keys and wrong block kinds are refused, while headings are
replaced by the record's. A version from before this one keeps its single `experience` section; its groups are
joined to employers by the attribution check's name resolution and it downloads in the new layout.
`npm run measure` counts the bullets of both shapes. To match `employer:<id>`, `metrics.ts` imports
the prefix from `chapters.ts`, which has no imports of its own, so Node still loads it directly; this
supersedes the 2026-09-08 entry's rule that `metrics.ts` has no imports at all.

**The bullet budget is computed, not left to the model.** Four or five for the two most recent
employers, one or two for an employer that ended more than eight years ago, two or three between;
age wins over position. The maximum, summary length and bullet length are checked after generation
and on edits. It is printed on each employer's line in the prompt. With the demo record a
real generation came back at 5, 5, 3 and 2.

**Three columns.** `employers.city` (English, for the header); `certifications.kind` (`technical`,
`language`, `other`; the migration classifies existing language tests, and a remaining null prints as technical);
`profiles.paper_size` (A4 by default, Letter on request, the owner's choice of 2026-10-17).

**The file is built to be parsed**: one column, no tables, nothing in Word headers or footers, real
list paragraphs, dates on a right tab stop, Calibri throughout (Carlito substitutes for it metrically),
body 10pt, name 20pt, headings 10.5pt small capitals in one navy with a rule, 15.5 mm margins. An
English résumé is refused if an assembled field contains Japanese script.

**The file is `<First>-<Last>-Resume-<YYYY-MM>.docx`, tailored or not.** The month is the month the
version was accepted, in Tokyo. A tailored résumé's file used to carry its label and render id; the
file is what an employer receives, and the label is the author's note to themselves.

**Not yet:** the headline, location, phone and links (#108) and the PDF download (#109). The header
carries the name and email the profile already has, and the contact line is a list they extend.

**Opening check:** firstmate imported the demo-record file `Kenji-Moriyama-Resume-2026-10.docx`
into Google Docs on 2026-10-18 without an error. Every section, job header, bullet list and the
Languages line (`TOEIC Listening & Reading 865`) remained intact. The real Microsoft Word check is
pending the owner (`docs/11` §3 item 1).

---

### [2026-10-19] A 履歴書 is read on the screen out of its own file

Issue #106 asked for the page to show a document "as it will print, in both themes". For a 履歴書 it did
not: the page joined the identity fields into one paragraph, read the 学歴・職歴 rows out as prose
or as a table without its full-width 学歴, 職歴 and 以上 rows, and spaced the title differently from
the file. A sent copy stored before the page carried form cells had only that prose. A downloaded
履歴書 is a filled form with cells and tables.

**The page's form is read back out of the filled `.docx`** (`src/render/sheet.ts`): its lines and
tables cell for cell, with column spans, the vertically merged 写真 cell, column proportions,
alignment, and each run's size and weight bucketed into title, large, body and small. The screen
draws that and knows no field names. A version's page fills the template to read it, and a sent
copy stores what it read from the file it stores; a copy stored before this is read from its own
stored file when it is opened, which is the form as it was sent, not one rebuilt from today's record.

Rejected: a hand-built layout from `RirekishoTemplateData`, which is the duplicate that drifted —
the template is the authority on layout (`docs/04` §4) and a second description of it is a second
thing to keep in step. The reader is not a general `.docx` reader: it reads what the template uses,
and `src/pipeline/docx.ts` stays the one for files the author brings, sharing only its tokenizer.

**Revisit if:** the template gains an image, a nested table or a text box, none of which the reader
draws, or the English résumé moves to a template too and could be read the same way.

---

### [2026-10-22] The local proxy pools its connections and logs at `warn`

On 2026-10-21 every worktree's test stack ran the Neon proxy at 85–745% CPU, logging "throwing away
connection … because pool is full, total_conns=20" thousands of times a minute. Suites timed out
(61 of 117 server tests once) and passed when rerun alone. On a throwaway stack, one full server run
produced 30,843 proxied queries, 30,820 "pool is full" lines and 393,477 log lines in 214s, with
the proxy at 119% mean and 225% peak CPU.

**The cause is the one the 2026-09-19 entry found and set aside.** The proxy draws from its pool
only for requests that send `Neon-Pool-Opt-In: true`, and the driver never sends it. Every query
opened a Postgres connection and returned it to a pool of 20 that nothing drew from, so all but
the first 20 were closed again, and each query wrote about thirteen INFO lines. That entry
measured pooling by query latency, where it saved about 1ms. The cost it missed was the logging
and the connection churn.
There are no client-side pools in the suite to close: every query is one HTTP request.

**`scripts/neon-proxy-start.sh` now passes `--sql-over-http-pool-opt-in=false` and
`--sql-over-http-pool-max-conns-per-endpoint=64`**, so every request uses the pool. A full run
at the default parallelism never held more than 25 client backends, measured once a second, so 64
is headroom that still sits under Postgres's `max_connections` of 100. **`docker-compose.yml` sets
`RUST_LOG=warn`**, and `OTEL_SDK_DISABLED=true` stops an export to an OpenTelemetry collector on
`localhost:4318` that does not exist. That export had failed with an ERROR line 1,017 times in
the run.

| Same stack, same suite | Before | Pool flags | Pool flags and `warn` |
| --- | --- | --- | --- |
| "pool is full" lines | 30,820 | 0 | 0 (and none at `info`) |
| Proxy log lines | 393,477 | 238,763 | 17 |
| Proxy CPU, mean / peak | 119% / 225% | 112% / 208% | 105% / 186%; 97% / 182% on a repeat |
| Suite time | 214s | 183s | 134s; 154s on a repeat |

**What is left is authentication.** The proxy's mock auth backend still runs two role-secret
lookups per query, each a new Postgres login, and no flag caches them. That is the remaining
proxy and Postgres CPU. Removing it would mean changing the proxy itself.

**Existing stacks pick this up on the next `npm run db:up`**, because Compose recreates a container
whose environment changed. Nothing else about starting the stack changes. To read the proxy's
per-query lines while diagnosing, set `RUST_LOG` to `info` in `docker-compose.yml` and run
`npm run db:up`.

### [2026-10-22] The 履歴書 preview's shaded cells get a token of their own, `shade`

The preview filled the file's shaded cells (年 / 月, 学歴 / 職歴, 写真) with `chip`. In light that
is the grey the file prints. In dark, `chip` is `#131416` on a `#101113` card, about 1.03:1, so the
fills could hardly be seen. No existing token keeps the light grey and is visible in dark:
`private-bg` is close in dark but means Private disclosure and is darker in light, and the
border tokens are either too dark in light or still faint in dark.

- **Decision:** a new surface token, `shade`, light `#eceef2` (unchanged from `chip`) and dark
  `#26282b`. It is used only for the 履歴書 preview's shaded cells.
- **Why that dark value:** it is the lightest value that keeps every checked text token at 4.5:1,
  `text-faint` included (4.55:1). `scripts/check-design-tokens.mjs` lists it as a surface, so the
  lint enforces that. On the card it is about 1.28:1, against 1.03:1 for `chip`.
- **Also in this change:** the preview now carries each template paragraph's before-spacing
  (`beforeTwips`) as well as its after-spacing. It is mapped to the spacing scale the same way
  (40 → `mt-4`, 100 → `mt-8`, 400 → `mt-26`).

---

### [2026-10-22] A vocational programme stays on the English résumé, and one rule names what each document leaves out

This supersedes two sentences, and no decision. The 2026-09-12 職務経歴書 entry says 学歴 "keeps a
vocational programme that the résumé's level selector drops", and the 2026-10-18 résumé entry says
the file prints "education at university level and above". Neither matches what was decided on
2026-09-06 or what the code does. The selector drops the two secondary rungs and keeps
`vocational`, `tertiary`, `postgraduate` and a row with no level, and `tests/prompt.test.ts` has
pinned that since the level column landed. Only the wording was wrong.

**The rule now lives once, in `src/shared/education.ts`**: for each document, the rungs it leaves
out. `src/render/resume.ts` filters the résumé's education with it, the prompt test holds the
model's level wording to it, and the career timeline's chip on an education row names the
documents from it. The chip had been a hand-written copy of the same rule. The 職務経歴書 still
applies its rule (drop lower secondary only) in register prose, and `tests/shokumu.test.ts`
asserts that the register text and the shared rule say the same thing.

Kept as decided: a finished vocational programme is post-secondary and a credential an English
reader screens on. Dropping it was the alternative, and it would have reversed 2026-09-06 to
match two sentences that described the rule wrongly. A vocational row carries no chip, because
every document prints it.

---

### [2026-10-22] A line's evidence opens under the line, and the page carries each block's facts

S6 asks to click a line of a document and see the fact behind it and the passage that proves it.
The data was there, as each stored block's `factIds`, but the reader's page dropped them when it
was assembled, and only the Edit screen showed them, as raw ids (#110).

- **Decision:** the page `GET /api/renders/:kind/page` serves the cited blocks' `factIds`, the
  English résumé's included, and the response carries `evidence`: every cited fact once, with its
  provenance, employer and saved passage. It is looked up after the download's refusal, so it never
  describes a Private or Generated fact. Stored sent copies omit the citation fields.
- **Decision:** the chosen line's evidence opens directly under the line, not in a side rail beside
  the page as the evaluation's mock drew it. The reader's content column is 940px and the page sits
  at a 740px measure, so a rail would have narrowed the document it explains. The evidence follows
  the line in reading order and works at phone width without a second layout.
  A 履歴書 keeps its printed sheet on screen; its cells are selectable in place. The two prose
  cells cite facts, while rows copied from the record cite none.
- **Alternative rejected:** a separate evidence route queried per click. One read per click buys
  nothing here, because a page cites a few dozen facts at most, and a second read could disagree
  with the page it describes.

---

### [2026-10-22] Home leads with the documents as cards; the provenance bar moves to the career record

The documents were Home's fourth panel, under a tile grid and a chart of facts by provenance, and
each was a row offering History, Download and Regenerate (#111, evaluation §3.1).

- **Decision:** after the Next step come the documents, each a card with a picture of its first
  page, its status in plain words, and `View` first. The record's counts are one strip of five
  cells under them, and the provenance bar and its three rows sit on the career record (Screen 10),
  over the facts they count.
- **Decision:** `View` is the card's primary action and is drawn as a secondary button. The Next
  step keeps the only primary button in the content column (#58, `docs/10` Screen 3); five accent
  buttons under it would give the eye six places to go. The card's write steps down to ghost
  beside View.
- **Decision:** the picture is the page `GET /api/renders/:kind/page` serves, the same read and
  cache entry View opens, drawn at 36% by one utility, `page-thumbnail`. A page refused for a
  withheld fact leaves the picture blank and says nothing: the card's status already says where it
  stands, and View says why. The career record's card draws its own first lines from the record
  the screen reads.
- **Alternative rejected:** a stored or generated image per version. It is a second copy of the
  page that can fall out of step with it, and a version's page is already assembled on demand.
- **Not changed:** Home and Screen 10 stay desktop screens, held behind the narrow-window message
  under 1024px. The cards fall to one column under the phone breakpoint, so opening Home on a phone
  later needs no change to them.

---

### [2026-10-22] The English résumé downloads as a tagged PDF, built in the Worker with `pdf-lib`

Issue #109, the owner's choice of 2026-10-17 (Q2): PDF by default, Word second. Employer and ATS
guidance asks for a PDF with text that can be selected.

- **Decision:** `?format=pdf` on the English résumé, main or tailored, assembled on request from the
  same document as the `.docx` and never stored (`03` §6.3). The download control offers it as
  `Download` and the `.docx` as `Word` beside it. No other kind has a PDF.
- **Library: `pdf-lib` 1.17.1 with `@pdf-lib/fontkit` 1.1.1.** Its documentation states it runs in
  any JavaScript runtime, and it needs no filesystem, canvas or browser; the suite builds and reads
  every PDF inside workerd, which is where the route runs. The Worker grew to 3.0 MiB gzipped of the
  10 MiB allowed, fonts included. Not chosen: Cloudflare Browser Rendering printing an HTML page
  (a second layout to keep in step with the `.docx`, another binding, and nothing the suite can
  run); converting the `.docx` (needs LibreOffice, which a Worker cannot run); the `@cantoo/pdf-lib`
  fork (maintained, but adds an HTML parser and a colour library the résumé does not need).
- **The layout is computed from the `.docx`'s own constants**, exported from
  `src/render/resume-docx.ts`. Against Word 16.114's PDF of the demo record's `.docx`, every
  baseline was within 0.2 pt, with the same line breaks and the same page break. One rule was found
  only by measuring: between two paragraphs Word leaves the larger of the space after and the space
  before, not their sum.
- **Carlito, embedded whole, not subset.** It is metric-compatible with Calibri, so lines break where
  the `.docx`'s do. `pdf-lib`'s subsets copied correctly but drew most letters as nothing in Preview
  and Quick Look. Whole faces make a file of about 0.9 MB. Committed unmodified, with `OFL.txt`; a
  subset committed to the repo would be a Modified Version and could not keep the name Carlito.
- **Tagged.** Drawing in reading order was not enough: Preview's copy reads by position, took the
  right-aligned dates for a second column and gave them back after each job's bullets. A structure
  tree fixed it; a stretched space between the header and its dates did not.
- **Revisit if:** a résumé needs a character Carlito does not have (it would print as a blank box,
  where Word substitutes a font), or the file size is refused by an applicant-tracking system.
  Until then the PDF refuses such a character with `409` instead of drawing the box (`03` §6.3).

---

### [2026-10-22] A certification's kind is required, and an English résumé needs every job's city and title

This supersedes one clause of the 2026-10-18 résumé entry: "a remaining null prints as technical".
The second review of #107 found two ways the résumé printed wrongly while every check passed.

**A certification's kind.** The column was nullable and the form left it optional, and an unset
kind printed under Certifications. So a TOEIC score entered without a kind sat among the technical
certifications instead of on the Languages line. Migration `0027` also called every row that was
not a recognised language test `technical`, a driving licence included, so the licence printed
although `other` is the kind the résumé leaves out.

- **Decision:** `certifications.kind` is `NOT NULL`. The API refuses a create without it and a
  PATCH that sets it to null, and the form's select starts on 未選択 rather than on its first
  option, for the reason the education level does.
- **Migration `0028`** classifies again before adding the constraint. An unset or `technical` row
  whose name reads as a driving licence (English or 運転免許) becomes `other`. One that reads as a
  language test (the `0027` list, plus 英語技能検定, Duolingo English Test, Versant and TOPIK)
  becomes `language`. Unlike `0027`, a Latin-script test name must not touch another Latin letter,
  so `DELE` inside "Modeler" stays technical while `TOEIC800点` and `HSK6級` still match; the
  Japanese names match anywhere. Any row still unset becomes `technical`. A row already `language` or `other`
  keeps its kind, because nothing but the author wrote one of those after `0027`.
- **Rejected:** keeping the null and printing it nowhere. An unclassified certification would then
  disappear from the résumé without a word, which is the worse failure.

**A job header's city and title.** The 2026-10-18 layout heads every job with its company, city,
dates and title. `employers.city` arrived in `0027` and is empty on every older employer, and a job
may have no role, or roles with no title in either language. The header then printed with those
parts missing.

- **Decision:** generating an English résumé is refused, 428 `precondition_failed`, when any job it includes has no city
  or no titled role. The message names each job and what it lacks. `details.jobHeaders` carries the
  same list with employer ids, and the refusal on Home, the document view and an application links
  each gap to `/record?employer=…&fix=city|role`. That opens the job's form at City, or a new role
  under the job at Title.
- **The city stays optional in the record.** Only the English résumé prints it, and the 履歴書 and
  職務経歴書 must not be blocked for a field they never read.
- **Download, the page and the preview refuse it too.** A job header is read from today's record on
  every one of them, so a check at generation alone would still print a gap: a version accepted
  before this change, when `0027` had left every city empty, and a city cleared or a role removed
  after a version was accepted. The check sits in `assembleResume`, where generation, the document
  page, the proposal preview and the `.docx`, `.md` and `.pdf` downloads all meet, and each answers with the
  same message, `details.jobHeaders` and links. The refusal is lifted by filling the field, with no
  regeneration needed.

### [2026-10-22] Home asks what was shipped after a month with no new fact, and remembers "not this month" on the member

Issue #116. The record goes stale between job searches because nothing asks for it in between,
and M3's "within a week of finishing" had nothing behind it.

- **Decision:** after 30 days in which the record gained no fact, by any road and in any state,
  Home's Next step reads `What did you ship this month at <current employer>?` and opens Quick
  capture with that employer chosen (`10` Screen 3). It ranks after everything already waiting on
  the author (facts to sort, a proposal, facts to confirm) and before generating or updating a
  document, since what is captured now is in the document generated next. A record that has never
  had a fact is not asked; the import step answers it.
- **The current employer** is the one with no `ended_on`; of two held at once, the one started
  last. With none, the step asks `What did you ship this month?` and chooses nothing.
- **`Not this month` is stored on the member**, in `capture_prompt_dismissals` (`04` §3.18), not in
  the browser, so it holds on the author's phone and laptop alike. It is a table of its own, keyed
  by the user, and not a `profiles` column: a profile row exists only once the profile is saved,
  and a member who has imported and never filled it in is asked too, so must be able to answer. It holds until the author's own
  month ends: the client sends its local month and decides with its own clock, because a month ends
  where the author is. The server refuses a month more than one away from its own, so no dismissal
  can be made to last.
- **No email and no notification.** The prompt exists only on Home.
- **Revisit if:** the step proves noisy for an author between jobs, or a second reminder channel is
  ever wanted; either is a new decision, not a setting.

---

### [2026-10-22] The number flag fires only when the quote lacks the number

Issue #115, from the evaluation of 2026-10-17: `States a number` sat on 27 of 59 facts, a talk given
"in 2023" among them, because any digit in the claim counted. A list where half the record is
flagged points nowhere.

- **Decision:** a fact is flagged when its claim holds a figure whose number its quote does not
  (`unsourcedNumber`, `src/pipeline/flags.ts`). The flag reads figures with patterns of its own, kept
  in `flags.ts` so the career record's `figures` and its bolding do not change: a year alone, a digit inside a word, a version and a technology's own digits never
  count. A number matches only on its own (`140` is not `40`), after
  full-width digits and thousands commas are read as plain digits. Its scale and immediate next
  token must also match, whether that token is a word or a counter character. A descriptive word
  between the number and its noun makes the figure unsourced and prompts a look. A 19xx/20xx
  number followed by a word is a quantity (`2023 tickets`); a standalone year is not. Thousands
  commas in full width, scale words after a word number (`five hundred`), abbreviated scales
  (`$2.5M`, `10k`) each side of a range (`30-40%`) and a compound quantity (`5-person`, whose next token is
  `person`) are read too; a number after a word and a hyphen (`COVID-19`, `twenty-five`) is not
  matched on its own. The page
  keeps its own rules. With no quote, any figure is flagged,
  as before.
- **Backfilled:** migration 0031 settles untouched, automatically set number flags when SQL can
  establish that every digit run is a standalone year or matches the quote's number, scale and
  immediate next token, and the claim holds no number word or kanji figure, which it leaves open.
  Ambiguous cases remain open for review. Author-checked or edited flags are left alone.
- **Revisit if:** a quote writes the number another way often enough to matter (`三割` against `30%`,
  `five` against `5`); each is flagged today, which errs toward a look.

---

### [2026-10-22] Skills shows the section it controls, and its chips move by drag, keyboard or tap

The Skills screen was two lists of rows with `↑ ↓ Remove` and an `Add to` select on each, and
nothing on it said it was the résumé's Skills section (#114, evaluation §3.6).

- **Decision:** the screen leads with the Skills section the next English résumé prints, built by
  the résumé's own functions (`resumeSkills`, `skillsSectionPage`) from the names the résumé may
  print, which the curation read now carries as `printable`. The uncurated fallback and the narrowing
  that were inline in `collectResumeRecord` moved into those pure functions so the download and the
  preview cannot diverge, and `curationForRender` moved to `src/shared/skills.ts` for the same reason.
  The preview is computed on the client, so it follows a move before the move is saved.
- **Decision:** skills are chips carrying their achievement count and the last year the record
  places them in. The year is derived on the read, from the quick-capture month, else the project's
  end, else the employer's tenure; nothing new is stored.
- **Decision:** a candidate's suggested group is the group whose skills it is named beside on the
  most facts. A group guessed from a technology's name would be presented as evidence it is not.
  One named beside no listed skill gets no suggestion, and adding it asks which group.
- **Decision:** candidates named once and not in the last five years are folded. Two pieces of
  evidence, or one recent one, keep a candidate in view.
- **Decision:** a chip moves by native drag and drop, by the keyboard (pick up, arrows, place) and by
  a bar of buttons a tap opens. A move is held until placed and written once. No drag library: the
  keyboard path is the specified one rather than a sensor's geometry, and it is testable in jsdom.
- **Decision:** Skills opens at phone width in the Applications frame, as the fourth exception to the
  wider-window message. Choosing and ordering a list is one column of work, unlike the two-pane
  screens the gate exists for.
- **Not changed:** the stale-skill rule. A curated skill nothing names any more stays in place,
  amber, `in no fact`, and is left out of every render and of the preview.

### [2026-10-23] Skills explains its suggestions as they are chosen, and the phone menu names Skills

Supersedes the 2026-10-22 rule that "one named beside no listed skill gets no suggestion"; the entry
above stays as written. Review fix round 4 of #140 added two fallbacks to `suggestedGroup`, and the
screen, the API comment and that entry still described only the first rule (#114 follow-up).

- **Decision:** a candidate's suggested group is the group whose skills it is named beside on the
  most facts; failing that, the group whose skills' facts share the most employers with its own;
  failing that, the largest group. The earlier group wins every tie. None only while there is no
  group. The Skills screen, `src/client/api.ts` and `src/server/routes/skills.ts` say so. Copy only;
  `suggestedGroup` is unchanged.
- **Decision:** the phone menu's guidance names Applications, Quick capture and Skills, the three
  rows that work at phone width. Reading a document works there too but is reached from a document
  row, not the menu.

---

### [2026-10-24] The 履歴書's 退社, 現在に至る and 免許・資格 rows read as a Japanese reader expects

Supersedes the `docs/04` §4 rules that the 退社 row reads `<reason>` + employer + `を退社` and that
every certification row ends in 取得; the entries that set them stay as written. The #117 review
found every user with a 退職理由 or a certification name carrying its verb got a visibly wrong
履歴書 (「一身上の都合により退職株式会社…を退社」, 「…試験 合格　取得」), and every user lacked
現在に至る.

- **Decision:** the 退社 row is `<reason>退社` with the employer not repeated, and `employer　退社`
  with no reason. A reason ending in 退職 or 退社 loses it, so either typing prints
  「一身上の都合により退社」. No reason is ever supplied.
- **Decision:** a current employer closes 職歴 with an undated 「現在に至る」 row, then the template's
  以上, which is now right-aligned. The submission date reads 「YYYY年 M月 D日現在」.
- **Decision:** a certification's verb is read from its name: 合格 for 試験 or 検定, 取得 for a
  licence, a score or a vendor certification, none when the name already ends in 合格, 取得 or 登録.
  `kind` cannot tell an examination from a licence; the name the reader sees can. A column was the
  alternative and was not taken: it is one more field the author must get right for a rule the name
  already carries. The rule is `src/render/shikaku.ts`, for the 職務経歴書's 保有資格 to use too.
- **Decision (owner):** an expired certification is left off the 履歴書, by the English résumé's
  rule, now shared from the same module.
- **Not changed:** the template's two-page layout, and the 職務経歴書's 保有資格 rows. Both are
  other #117 issues.

### [2026-10-24] The 履歴書 is two fixed pages, as the 厚労省 form is

The template is one flowing document, so the page break fell wherever the row count put it: through
the 免許・資格 table with no header on page 2, and page 2 otherwise empty (#117 review §3.2).
Supersedes the `docs/04` §4 note that "the break falls wherever the rows land".

- **Decision:** page 1 is the identity block and 学歴・職歴 to the foot of the page; page 2 opens with
  学歴・職歴 continued under its repeated 年 / 月 header, then 免許・資格, 志望動機 and 本人希望欄. That is
  the 厚労省 様式例's page 1 and page 2. 学歴・職歴 is padded with blank rows after 以上 until it runs
  three rows onto page 2, and the 志望動機 cell grows into what page 2 has left. A record too long for
  this runs on, unpadded.
- **Decision:** the break is computed, not left to Word. A conditional page break before 免許・資格
  sends it to page 3 whenever 学歴・職歴 already overran page 1, and no Word construct breaks only
  when the previous table did not. So `src/render/rirekisho-layout.ts` lays the filled document out —
  fixed-pitch MS Mincho, Japanese and Latin wrapping, Word's ¼-em autospace, 0.2pt of border a row —
  and pads to the page it computes. Three continued rows and a row and a half left under 本人希望欄
  absorb the model's error, which was one row at most across 66 records printed by Word.
- **Decision:** every paragraph gets an exact line height of 1.3 times its size, the height Word gives
  MS Mincho at single spacing. Nothing moves on the page; the height stops depending on which font
  Word finds, which is what makes the count hold.
- **Decision:** every row is `cantSplit` and the two 年 / 月 header rows are `tblHeader`, so a row
  never breaks across the pages and a continued table names its columns.
- **Decision:** the layout is applied to the template's XML at fill time, not baked into
  `templates/rirekisho.blank.docx`. The template is rebuilt only from the author's file, on the
  author's machine; a pass in code holds for any template that build produces.
- **Decision:** the in-app view does not draw the blank rows that close a table. They are the print's
  page fill, and the screen is one page. An empty single-cell row, such as an unwritten 本人希望欄,
  is still drawn: it is the form's, and the sent copy's citations read it.
- **Not changed:** row wording (退社, 現在に至る, 免許・資格 verbs) and the 以上 row. Those are the
  rows fix in #117's first item.

---

### [2026-10-23] The number flag compares the whole quantity, and 0032 re-raises what 0031 settled too early

The #115 review, after #141 landed: the comparison still read `3カ月` as sourced by `3カ国` (it compared
one character after the number), and it flagged `5 million users` against `5 million active users`.
This supersedes the matching and backfill bullets of 2026-10-22 above.

- **Decision:** a figure is sourced only when the quote holds the same complete quantity
  (`unsourcedNumber`, `src/pipeline/flags.ts`): the same number on its own, the same scale or none,
  and the same unit. The unit is the next word, the whole counter (`カ月`, `人月`) or the run of kanji
  and katakana it starts, or a sign (`%`, `+`). A plain descriptive word (`active`, `senior`, from a
  short list) may stand before the unit on either side; a scale, a comparison or an amount
  (`million`, `more`, `additional`) never does, so `5 more users` stays flagged. A number in the quote
  does not count after a currency sign the claim lacks (`$5`) or as a rate's denominator (`one in 5`).
  A word number followed by a descriptive word and its unit (`five senior engineers`) is a figure.
  Anything outside these rules stays flagged.
- **Backfilled:** migration 0032 re-raises a number flag 0031 settled when the new rule keeps it. It
  ports the rule as functions it drops at the end, and `tests/number-flag-reraise-migration.test.ts`
  holds it to the code case by case. It reads only flags that are system-settled, unexplained and not
  updated since. It settles nothing and writes no fact, and it re-raises any claim with a number word
  or a kanji figure, which 0031 never settled.
- **Decision:** the restricted rationale in the diff reads `From N restricted fact · Restricted, so check
  the wording names no client or system`. The old `written in general terms, without the client or
  system named` claimed a check that nothing makes: only the fact's disclosure is known.
- **Revisit if:** the descriptive-word list misses a word the record uses often; each miss flags the
  fact, which errs toward a look.

---

### [2026-10-24] The number flag retains trailing quantity qualifiers

This supersedes the next-word matching detail of 2026-10-23. A quantity phrase carries its scale,
following words and trailing rate or scope qualifier. The quote must hold the same phrase after
normalisation, with only `active` and `senior` allowed as inserted descriptive words. A ratio
denominator, whether preceded by a word or digit numerator, does not source a plain count. Unknown
qualifiers stay distinct, so an uncertain match remains flagged. Migration 0032 applies the same
rule when re-evaluating system-settled digit flags.

---

### [2026-10-24] Clarification on the 0032 backfill scope

The 2026-10-23 backfill bullet overstates what 0032 can re-raise. Migration 0031 left claims
containing a number word or kanji figure open, so 0032 cannot encounter those claims among the
flags it re-evaluates. It re-raises only previously system-settled digit flags that fail the new
comparison; it does not settle or change other flags.

---

### [2026-10-24] The number flag stops at the counted unit

This supersedes the unlimited following-word scan of the earlier 2026-10-24 entry. A figure's
quantity ends at its unit or counter, plus an immediately attached rate or comparison such as
`per second`, `a day`, `/日`, `以上` or `% of requests`. The predicate after the unit does not
change whether the number is sourced: `5 engineers built APIs` matches `5 engineers maintained
APIs`. `active` and `senior` remain the explicitly ignored descriptive words; rates and scope
words remain part of the quantity. The demo seed's cited figures keep the flag list quiet, while
a captured fact with no quote still raises the number flag. Migration 0032 uses the same boundary
for digit figures it re-evaluates.

---

### [2026-10-24] Model calls draw on the plan's included API credits, and running out is not an outage

Issue #144. Track Record already calls `api.anthropic.com` with a server-side key, so Claude Max and
Team plans' included monthly API credits apply with no change to the model path
([API credits for Max and Team plans](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers),
read 2026-10-24). What was missing was the app's own behaviour when the balance reaches zero.

- **Decision:** the production key is issued by the Console organisation linked to the plan, from a
  workspace with its own spend limit. Linking, the workspace and the secret are the owner's steps
  (`docs/12` §9); nothing in the repository holds a key or a balance.
- **Decision:** `asModelError` reads 400 `invalid_request_error` with "credit balance is too low" as
  `ModelCreditsExhaustedError`, a subclass of `ModelUnavailableError`. Status and type alone match
  every malformed request, so the sentence is checked as well. The provider's body is still never
  carried.
- **Decision:** every place that surfaces a model failure says the same plain sentence: generation
  is paused until credits are topped up or next month's arrive. Import and generation store it as
  their error, so Retry and generating again behave as for any unavailable model; Explain this,
  sorting facts, reading a posting and quick capture answer 503 `upstream_unavailable` with it.
- **Decision:** the log event is `model_credits_exhausted` with a step name, in place of
  `import_chunk_failed` or `generation_failed`, so the owner can tell no credit from an outage by
  event name alone.
- **Not changed:** the model, the effort settings and every prompt. No credit-balance read or
  warning-before-zero: the API exposes no balance to a workspace key, and a billing alert on the
  Console organisation (`docs/12` §7) is the early signal.

---

### [2026-10-25] Give credit pauses their own public reason

Issue #144. Supersedes the response-code part of the 2026-10-24 decision above. A credit pause
retains a retryable `failed` import or proposal state, but its public `error.code` is
`credits_exhausted`, rather than `extraction_failed` or `generation_failed`. Stateless model calls
still answer `503 upstream_unavailable` with `error.details.reason: "credits_exhausted"`. The
member-facing message and distinct log event are unchanged; the API contract is in `07` §2, §5 and §7.

---

### [2026-10-25] The 履歴書's 写真: an optional photo on the profile, placed in the cell

The 写真 cell always printed empty and nothing said so (#117 review §3.2). The owner chose option
(a): an optional photo upload, cropped to 3:4 and placed in the cell, and a plain note when there is
none. Supersedes the `docs/04` §4 note that the cell is an anchored 35.1 × 34.1 mm image left empty
for want of an image module; the entries that recorded the gap stay as written.

- **Decision:** the photo is stored in `profiles.photo`, the `bytea` column the schema has carried
  since the first migration. No new store and no new cloud resource: the 2026-08-12 reasoning that
  keeps documents out of object storage holds for one photo of a few hundred kilobytes, and the R2
  bucket is the recordings' alone.
- **Decision:** the browser crops. The chosen image is moved and zoomed under a 3:4 frame and only
  the framed part is sent, re-encoded as a 600 × 800 JPEG, so the original file and its metadata
  never leave the browser and any image the browser can open (HEIC on Safari, WebP) is accepted. The
  server does not trust that: it reads the type from the first bytes (JPEG or PNG) and the size from
  the header, and checks the whole file's structure without decoding it — for a PNG, a chunk
  sequence with valid CRCs, IHDR first, at least one IDAT and a final IEND with nothing after it; for
  a JPEG, SOI at the start, a SOF carrying the size, an SOS and EOI at the end. It refuses anything
  else with the plain error, and anything not 3:4 to within a pixel, under 300 × 400 or over 2 MB.
- **Decision:** the photo goes into the cell as an **inline** picture at 30 × 40 mm, centred, by
  string edits after the fill (`src/render/rirekisho-photo.ts`), not through a docxtemplater
  image module and not as a floating picture. Inline, the cell grows to hold it and the layout model
  counts its height; floating, it would sit over the rows below wherever the reader's Word put it.
  The cell is 31.75 mm wide inside its margins, so 30 mm fits; it is about 8 mm taller than the three
  rows it spans, and page 1 holds a row of 学歴・職歴 fewer. Its paragraph is the one line in the file
  that is not an exact height, because an exact line clips an inline picture.
- **Decision:** a page never carries the image. The sheet marks the cell `photo: true`; the screen
  draws `/api/profile/photo?v=<photoVersion>` for a page built today and the stored file's photo for
  a sent copy, which is read out of that file by its own route. Both answer `private, no-store`.
- **Decision:** without a photo the review footer and View say, in the owner's words,
  「写真欄は空欄です。必要な場合はWordで貼付してください」. The footer's line follows the profile as it
  is when the proposal is read; View's follows the file.
- **Decision:** Remove sets the column to `null` for good. A sent copy keeps the photo inside its
  stored file, as it keeps every other line it was sent with; the form says so under the photo.
- **Not changed:** the export, which already carries `hasPhoto` and not the bytes. No PDF of the
  履歴書 exists yet; when one does, it is set from the same file.

---

### [2026-10-25] The number flag holds every word before the unit to the passage, and reads `2/5` as a ratio

This supersedes the descriptive-word and ratio details of "The number flag stops at the counted unit"
above; the boundary it set, the unit or counter plus an attached rate or comparison, stays.

- **Decision:** a word before the unit that is neither a scope nor a listed descriptive word was
  dropped, so `5 clinic reports` was sourced by `5 hospital reports`. Each such word is now kept: the
  claim may carry one only when the passage uses it as a whole word elsewhere (`five clinic reports`
  from a passage about the clinic), and the passage may carry none the claim lacks. A percentage's `of`
  reads through determiners (`all`, `the`, `our`) to its unit and attached rate, so
  `5% of all clinic reports` is not `5% of all clinic revenue`. A slash ratio (`2/5`) is one figure,
  like `one in 5` and `3 out of 5`, and
  neither number of any ratio sources a plain count. `以上` and `以下` after a counter were already
  compared; tests now hold both directions.
- **Decision:** the words held to the passage are only those before a unit or counter that is found.
  With none, the first word stands for the unit as before and the clause after it is not compared, so
  `a team of 5 shipped the app` is sourced by `a team of 5 shipped the mobile app`. A year after `in`
  dates a count rather than dividing it, so `top 3 in 2022` still sources `top 3`.
- **Decision:** only `active` and `senior` are ignored when the passage adds a word before a unit.
  Other words remain part of the quantity, so `three diverging component libraries` and
  `21 consecutive days` flag two demo facts whose passages add a word.
- **Backfilled:** migration 0033 ports the rule and re-raises a number flag the system settled and
  nobody touched since when the rule now keeps it, as 0032 did. It settles nothing and writes no
  fact, and `tests/number-flag-phrase-migration.test.ts` holds it to the code case by case.
- **Measured:** the demo seed's Flagged count rises from 14 to 16, with 9 of its 56 candidates
  carrying the number flag.
- **Revisit if:** a count-neutral word the record uses often is missing from the list; each miss
  flags the fact, which errs toward a look.

---

### [2026-10-24] The 職務経歴書 prints no English and no doubled verbs (#117, item 4)

The Japanese documents review found three kinds of English in the 職務経歴書 and a doubled verb in
保有資格, each ordered by an instruction rather than slipped by a model: skill group names copied "as
given" from a curation that holds English names, a project summary copied from a column that holds
English, and 保有資格 written 「名称（YYYY年M月取得）」 against names that already carried 合格.

- **Decision:** a curated group carries an optional Japanese name (`skill_curations.group_name_ja`),
  edited on Skills. A 職務経歴書 prompt gives it; without one it gives the English name marked
  `[recorded in English only]`, and the register says to write it in Japanese, never to copy it.
- **Decision:** a project carries an optional Japanese summary (`projects.summary_ja`). Every
  Japanese prompt marks an English-only field with that label, the way the English prompts mark a
  Japanese-only one, and the three Japanese registers say to write it in Japanese or leave it out.
  Names and technology names are the exception, as they are in English.
- **Decision:** 保有資格 and 学歴 are filled from the record, by the 履歴書's own row functions
  (`src/render/rirekisho-rows.ts`), and spliced into the generated content before it is stored
  (`src/render/shokumu.ts`). The two documents sent together cannot disagree on a name or a month,
  and the review, the view and the file all show the rows. They read newest first, as the rest of
  the document does. A certification's verb is the 履歴書's (`src/render/shikaku.ts`): 合格 or 取得
  read from the name, none when the name already ends in one. A finished vocational course moves
  from 学歴 to 保有資格 as 修了, as it is on the 履歴書. An undated certification, which the 履歴書
  cannot print, closes 保有資格 undated.
- **Decision:** a lapsed certification — one whose expiry month has passed — is left off the
  Japanese documents and out of their prompts (owner, 2026-10-23). The English documents are
  unchanged.
- **Decision:** the employer list sent to every prompt states 雇用形態, and the 職務経歴書 register
  copies it into each employer's opening paragraph.
- **Not changed:** the 職務経歴書's headings (経歴要約, 活かせるスキル・経験, 学歴 and the rest), by the
  owner's choice; and its typography, which is a later change.

---

### [2026-10-25] Role titles and certification names are copied into a Japanese document (#117)

Supersedes the names exception in "The 職務経歴書 prints no English and no doubled verbs"
(2026-10-24), which named employers, schools, projects and technologies only. A role title or a
certification name held only in English was marked `[recorded in English only]` in the Japanese
prompts, so the register told the model to translate it or leave it out, while the experience rule
copies role titles and 保有資格 prints certification names verbatim.

- **Decision:** in a Japanese prompt a role title and a certification name are given as recorded —
  the Japanese form when one is recorded, otherwise the English — and never labelled. The names
  exception in the Japanese registers names them, so they are copied, never translated or omitted.
  The English prompts still label a Japanese-only title or name.
- **Decision:** a blank `projects.summary_ja` is stored as `null`, as a blank group name in Japanese
  is, so it falls back to the English summary rather than hiding it.

---

### [2026-10-25] The 履歴書 and the 職務経歴書 download as PDF, in one Japanese face embedded from BIZ UD

Issue #117, the review's issue 3 (S1, S2, S5–S8). The 職務経歴書 and the Japanese story printed in
Word's defaults (Times New Roman beside a Japanese font, blue headings, each employer's line running
into the employer before it), no Japanese document had a PDF, and every file was named in romaji.
doda and Recruit both recommend sending a Japanese application as a PDF unless the employer asks for
Word.

- **Decision:** `?format=pdf` for the 履歴書 and the 職務経歴書, the default download for both with
  Word beside it, built in the Worker with `pdf-lib` as the résumé's is (2026-10-22): assembled on
  request, never stored, tagged, text selectable in reading order (`03` §6.4). The stories stay
  Markdown.
- **Decision: the face is Morisawa's BIZ UD family.** BIZ UDPGothic Regular and Bold for the
  職務経歴書 and the story, named in their `.docx` for every script and embedded in the PDF; BIZ
  UDMincho Regular for the 履歴書's PDF, standing in for the template's MS Mincho. Licence verified
  before use: both are published by Google Fonts under the SIL OFL 1.1, which permits embedding,
  redistribution and modified versions, and their `OFL.txt` names **no Reserved Font Name**, so a
  cut-down face may keep its name; every face's OS/2 `fsType` is 0 (installable embedding). Both
  licence files are committed beside the faces. BIZ UDPGothic ships with Windows 10 and later; a Word
  without it substitutes a Japanese gothic by the `fontTable` entry the file carries. BIZ UDMincho
  is fixed-pitch, as MS Mincho is, which is what keeps the 履歴書's cells wrapping where the layout
  model (2026-10-24) counts them. Not chosen: 游ゴシック, licensed with Windows and macOS and not
  ours to commit to a public repository or ship inside a Worker;
  Noto Sans JP, a different design from anything Word would show beside it; embedding the face in
  the `.docx` (a cut face would draw blanks where the author types a new character in Word, and a
  whole one is 2 MB a face).
- **Decision: the faces are cut twice.** At build time, by `scripts/build-japanese-fonts.py`
  (fonttools 4.67.0), to the CP932 repertoire plus the Latin, punctuation and symbol blocks, with no
  hinting, GSUB, GPOS or vertical metrics: whole, the three faces are 15 MB and would have taken the
  Worker past the 10 MiB a paid Worker may be; cut, the Worker is 7.6 MiB gzipped. Per file, by
  `src/render/font-subset.ts`, to the outlines the page draws, keeping every glyph id: `pdf-lib`'s
  own subsetting drew most characters of these faces blank in Preview, Quick Look and Ghostscript,
  the fault 2026-10-22 found with Carlito. A 職務経歴書 is about 200 KB, a 履歴書 about 300 KB.
- **Decision: the 履歴書's PDF is its filled `.docx`, drawn** (`src/render/rirekisho-pdf.ts`): the grid,
  borders, fills, merges and exact line heights read from the same bytes the Word download and the
  screen's form come from, so the three cannot disagree, and a photo placed in the 写真 cell is drawn
  where the file holds it. Not chosen: a second layout of the form in PDF terms, which would be a
  second grid to keep in step with the template.
- **Decision: each employer's header in the 職務経歴書 is the record's.** The register now asks for
  the employer's name alone as each 職務経歴 group's opening paragraph; the renderer joins it to the
  record by the attribution check's name resolution and prints 会社名 in bold, 雇用形態 beside it,
  the period at the right margin and the roles under it, as the record holds them at download. A
  version written before this resolves the same way, so it downloads with the record's header in
  place of the model's line. The headings stay the author's own (経歴要約, 活かせるスキル・経験, …):
  the owner kept them.
- **Decision:** the 職務経歴書's 作成日 reads `YYYY年M月D日現在`. File names are
  `履歴書_<kanji name>_<YYYYMMDD>.<ext>` for the three Japanese documents, dated the day they are
  built, sent as RFC 6266 `filename*` with an ASCII `rirekisho_<Latin name>_<YYYYMMDD>.<ext>` beside
  it; one helper serves documents and recordings.
- **Revisit if:** a name or a 職務経歴書 needs a character outside CP932 and the Latin blocks (the PDF
  refuses it by name and the Word file prints it), the Worker's size approaches its limit (a face
  could be fetched from the static assets instead of bundled), or the owner's Word check of the new
  `.docx` (`11` §3 item 1) finds the face or its fallback wrong.
---

### [2026-10-25] Japanese blocks align on character bigrams, and every change says where it sits

- **Decision:** the diff's alignment pass compares Japanese blocks on character bigrams (whitespace
  removed), not on the BudouX phrases it shows. A phrase carries its particle, so a short bullet that
  changes one particle loses half its phrase matches: three lightly reworded bullets in the #117
  review scored 0.23–0.33 on phrases against the 0.4 threshold and showed as a whole line removed
  and another added. On bigrams they scored 0.50–0.67, and an unrelated pair 0.00, so the threshold
  stays 0.4 for both languages. English still aligns on words.
- **Decision:** what is shown stays BudouX phrases. Bigrams decide only which blocks are the same
  block; a mark on two characters is the scatter Screen 2 rules out.
- **Decision:** every change carries a `location`: the current version's section heading for a
  removal, the proposal's otherwise, and, inside an `experience` section, the opening paragraph
  of the employer group the block falls under, as `src/render/attribution.ts` reads the groups. A
  職務経歴書 holds every employer in that one section, and a changed bullet could not be placed
  without opening the document. The employer line is the document's own words, not a record lookup,
  so the restore preview gets it too. The line is null for the opening paragraph itself and for
  headings.
- **Revisit if:** two unrelated Japanese bullets in one section align. Bigrams of a shared stem
  (`削減`, `プロジェクト`) are where a false pair would come from.

---

### [2026-10-25] Blocks align only within their employer group (#117)

Supersedes the alignment scope of "Japanese blocks align on character bigrams, and every change says
where it sits" (2026-10-25), which aligned blocks across the whole section.

- **Decision:** a block pairs only with a block in the same employer group. Inside an `experience`
  section the opening paragraphs pair first, and each pair of groups then aligns its own rows and
  bullets; outside one, the whole section is one group. A 職務経歴書 repeats its template rows
  (資本金, 従業員数, 技術スタック) under every employer, and two employers' 資本金 rows scored 0.52 on
  bigrams, so dropping one employer and adding another paired the old row with the new one and
  labelled the old figures with the new employer.
- **Decision:** two opening paragraphs are the same employer when they name the same company, and
  the record decides which company that is: each opening resolves to a record employer as
  `resolveEmployer` resolves an attribution heading, and that employer's id is the group's identity.
  The route loads the user's employers for it. Only an opening no record employer matches falls back
  to the name written before the period: NFKC-normalised, corporate form (株式会社, ㈱ and the like)
  dropped, cut at the first bracket, `—`, `・`, `·`, `｜` or digit, and trimmed. An opening with
  nothing left names no one, and its group pairs with nothing.
- **Decision:** not bigram similarity: an opening carries the name, period, 雇用形態 and role
  titles, and two employers' openings sharing 正社員 and a role title scored 0.45–0.73. The same
  company with a changed period, 雇用形態 or role stays one group, and its opening pairs as an edit.
- **Decision:** a block that moves to another employer is one removal and one addition, the removal
  under the current version's employer and the addition under the proposal's.
- **Revisit if:** an employer is renamed in the record, or an opening names a company the record does
  not hold and writes it differently in two versions. Either group shows as removed and added in
  full, every bullet with it.

---

### [2026-10-26] The company-name fallback cuts at the period, not at any digit

Supersedes the cut in "Blocks align only within their employer group" (2026-10-25), which cut the
fallback name at the first digit of any kind.

- **Decision:** the name written before the period is cut at the first bracket, `—`, `・`, `·`, `｜`
  or the period's first digit: a four-digit year, or one or two digits followed by 年 or 月. A digit
  inside the company name stays in it.
- **Why:** cutting at any digit left a name that begins with one (3M) empty, so an employer the
  record does not hold had no identity, and its opening and rows showed as a removal and an addition
  whenever only its period changed. `tests/diff.test.ts` holds the case.
- **Revisit if:** an opening writes its period in a form neither pattern reads, such as `'21`.

---

### [2026-10-25] Japanese renders are checked before review

The 2026-10-17 entry left Japanese documents without an equivalent of the English check. The
2026-10-23 review of the Japanese documents (#117, §4.4) found every rule of the three Japanese
registers enforced by the prompt alone, and English printed in a 職務経歴書: curated skill group
names copied as given (E1), and a project's English summary after its Japanese プロジェクト label
(E2).

- **Decision:** `src/render/japanese.ts` checks every Japanese proposal at the place the English
  check runs. 御社 anywhere and a line in English are defects, retried once and then refused with a
  plain reason, as `englishDefect` is. 貴社 outside the 履歴書's 本人希望欄, full-width digits, a
  職務経歴書 bullet over 120 characters and a 職務経歴 bullet ending in です・ます are advisories, read
  off the stored content when the proposal is read and stated in the review footer beside the
  履歴書's own warnings.
- **Decision:** "English" is decided per physical line of each heading or block, then per statement,
  not as a share. The share the English check uses cannot see E2, a Japanese label followed by one
  English sentence. A line with no kana or kanji is English when something Latin remains after the
  record's own terms are taken out, even when another line of the block is Japanese. Otherwise a
  statement inside the line (split at ：。！？ and the ideographic space, never at 、) is English when
  it has no kana or kanji and three or more Latin words carrying an English function word. In a
  statement with kana or kanji, each Latin run between them and brackets (full-width or half-width)
  is judged alone and is a sentence only at five or more words carrying two or more function words:
  E2's summary after a Japanese name with an ASCII space is caught, and 「Infrastructure as Code」 or
  「Software as a Service」 inside Japanese is not. The terms are the record's names, titles held,
  qualifications, every technology a fact names and the curated skills, but never a skill group's
  name, which is the label E1 printed.
- **Decision:** an advisory names the section by the register's own name for it (職務経歴, 本人希望欄)
  or, for a story chapter, by its place, and counts blocks. It never quotes the document.
- **Rejected:** blocking on the advisories. Each is a slip the author can see and fix in one word,
  and a 職務経歴書 refused for one long bullet costs two model calls and a regeneration.
- **Revisit if:** a legitimate Japanese line trips the English rule (a technology no fact names,
  printed alone on a line), or the advisories prove common enough to be worth retrying for.

---

### [2026-10-26] A gap is answered with a ※ row on the record, and warns wherever the 履歴書 is (#117)

From the Japanese documents review (§5, G1–G5).

- **Decision:** the gap warning is read from the record, not from the review. It was raised only on
  the generation response and the proposal, so an accepted 履歴書 said nothing about a gap still in
  the table being sent. View and Home now read the same gaps the career timeline does, over the rows
  the download prints.
- **Decision:** a gap is answered by the author's own ※ row, stored in `career_gap_notes` (`04`
  §3.19), and an explained gap no longer warns. doda's convention puts the note in the 職歴 column
  under the 退職 line; the app had no free row, so its own advice could not be followed in it. The
  row is `※2020年2月〜2020年6月　<text>` with empty 年 and 月 cells, under the row the gap follows: in
  職歴 after a job, in 学歴 after schooling with no job ending that month.
- **Decision:** a note is keyed by the gap's first and last uncovered months and explains only the gap
  with exactly those months. Not keyed to the employer row above it, because a gap may follow a
  school. Not "covers the gap", because the months are printed on a signed document: a note written
  for 2020年2月〜6月 is not true of a gap that has since become 2020年3月〜6月. Such a note is kept,
  listed on the timeline as no longer printed, and the gap warns again.
- **Decision:** a gap is named by the months nobody covers, in Japanese and English:
  `2020年2月〜6月（5か月）` and `February–June 2020 (5 months)`, not "between 2020-01 and 2020-07".
  Full-width brackets around the count, as Japanese text sets them. One module
  (`src/shared/career-gap.ts`) words it for every screen and both prompts.
- **Decision:** the two career stories receive the 履歴書's gaps (`RenderSpec.careerGaps`), explained
  or not, with the author's note as their words and not a fact, and the routing table gets a row for
  each. An interviewer holding the 履歴書 asks about an explained gap too. The 職務経歴書 is not given
  them: it has no row a gap belongs in.
- **Decision:** an employer card says when a role or project is dated outside the employer, for as
  long as it is true, rather than refusing the edit that caused it: the author shortens the employer
  first and the role second, and a refusal would make that order impossible. A role with no end under
  an ended employer is outside it; a project with no end is not, because a project's end is often not
  recorded.
- **Revisit if:** an author needs a ※ row that explains something other than a gap, such as a
  leave of absence inside an employment. That is a free row in 学歴・職歴, which this is not.

---

### [2026-10-26] A 職務経歴書's record rows are checked before generation

The 2026-10-25 entry ran the Japanese check on the model's output, before `withRecordSections`
put the record's 保有資格 and 学歴 rows in. A stored row carrying 御社 reached the proposal unchecked,
and a row the model wrote, discarded anyway, could cause a refusal. Its English rule also read a
line of recorded technology names joined by 「and」 as English, because the connector was all that
remained once the terms were taken out.

- **Decision:** the check reads the 職務経歴書 as assembled, on each attempt. The record's rows are
  the same on every attempt, so they are checked once before any model call; one that fails refuses
  the proposal without a model call, with a reason naming the section, the row and the record entry
  to correct, never "the model wrote" or "generate again".
- **Decision:** supersedes the 2026-10-25 entry's terms rule in one respect: recorded terms joined
  only by and, or, &, /, a comma, ・ or 、 (an Oxford comma included) are taken out together with
  what joins them, so 「React, TypeScript, and PostgreSQL」 passes.
- **Revisit if:** a vocational course's 修了 row, which sits in 保有資格 but is kept under Education,
  ever fails the check; the reason names Certifications for it.

---

### [2026-10-26] A tailored 履歴書 per application, with its 志望動機 and 本人希望欄 drafted for the author to confirm

Item 9 of the Japanese documents review (#117). Applications already hold the posting, so a 履歴書
made from one knows what its 志望動機 is for. The plan proposed that the author type their own reason
and request, and that with no reason the cell state only the fit. The owner answered its four
questions on 2026-10-26:

- **Q1, the reason for applying.** "i like the suggested approach. but what if im not sure why i like
  the company? can it be the other way around? like AI writes the reason, then asks me to confirm or
  edit? if AI writes it i think AI can think of the best answer anyway based on the job description,
  company info, and my info."
- **Q2, 本人希望記入欄.** "i like the suggested approach. but what if im not sure what to request to
  the company? can it be the other way around? like AI writes the request, then asks me to confirm or
  edit? if AI writes it i think AI can think of the best answer anyway based on the job description,
  company info, and my info."
- **Q3.** The main and the tailored 履歴書 are one or the other on an application until it is marked
  Applied.
- **Q4.** Build it now.

Decisions:

- **Decision:** a tailored 履歴書 is a `renders` row of kind `rirekisho` with its application's job
  description and `application_id`, made the way the tailored résumé is (2026-10-08, 2026-10-11).
  `renders_application_uq` is unique on `(application_id, kind)` (migration 0036). Only the two prose
  cells are tailored: the identity block, the dates, 学歴・職歴 with its ※ rows, 免許・資格 and 写真
  are the main 履歴書's, from the same facts and the same record.
- **Decision:** **supersedes "the register refuses to write a 志望動機" (2026-09-11) for a tailored
  履歴書 only.** The main 履歴書 keeps that register and `MOTIVATION_NOTICE`, unchanged. A tailored one
  has a register of its own (`TAILORED_REGISTER.rirekisho`) and a tailoring block of its own in the
  prompt: the 志望動機 first, then アピールポイント, about 300 characters; 貴社, never the company's name
  and never 御社; no requirement claimed that the facts do not support, and the posting not quoted.
- **Decision, Q1 and Q2 as the owner asked:** the model **drafts** the reason for applying and the
  本人希望欄 request from the posting, what the application knows about the company (its confirmed
  position and requirements) and the record. An optional note per application, `motivation_note` and
  `kibou_note`, leads the draft when the author writes one; the 本人希望欄 falls back to
  `profiles.desired_role_note`, then to a draft from the posting, then to 「貴社規定に従います。」.
  The register forbids inventing anything about the author: an experience, an interest, a value, a
  memory or a feeling no fact or note states. The notes are the author's words, never facts, never
  logged, exported with the application, and editing one is not activity and marks nothing stale.
- **Decision:** a drafted part is marked on its block (`drafted: true`) in the proposal. The model
  marks the 志望動機 paragraph; the server also marks every 本人希望欄 block and any 志望動機 paragraph
  citing no fact, and strips the mark from every other document. Diff Review lists the drafts under
  **Drafted for you**, each confirmed as written or edited (`POST /api/proposals/:id/drafts/:blockId`),
  and **Accept is refused while any is left**. So no version carries a draft, and nothing reaches a
  sent copy that the author did not confirm; the freeze checks it again. This is the one part of a
  review confirmed piece by piece, and the 2026-08-12 all-or-nothing rule holds for everything else.
- **Decision, Q3:** before Applied an application holds one 履歴書. Putting the tailored one on takes
  the main one off in the same batch and says so; ticking the main one while the tailored one is on is
  `409`, and the tick card shows it disabled with the reason. From Applied onward, `Record another
  sent copy` takes either.
- **Decision:** `POST /api/applications/:id/tailored/:kind` (`english_resume` | `rirekisho`)
  replaces `…/tailored-resume`, with its semantics. Titles are `Tailored 履歴書 for <company>` on the
  application and in sent copies, and in Diff Review. The download name stays
  `履歴書_<氏名>_<YYYYMMDD>`, with no company.
- **Decision:** a tailored 履歴書 says `TAILORED_MOTIVATION_NOTICE` only when its application holds no
  reason of the author's, so the confirmation is an informed one. The proposal read passes the row's
  tailoring to the checks: 貴社 in a tailored 志望動機 is no advisory, 御社 stays a defect, and the
  company's name in either cell is an advisory that names the section and quotes nothing.
- **Decision:** supersedes "Tailoring stays English only" (2026-10-11) for the 履歴書. A tailored
  職務経歴書 and a tailored JA story are still later pieces. No new model function: `generateRender`
  writes the cells, and the seam stays at six.
- **Revisit if:** an author confirms drafts without reading them, which a review of real proposals
  would show as drafts confirmed unchanged within seconds; or a company asks for a 志望動機 longer
  than the cell's 300 characters, which the layout already holds at four times that.

---

### [2026-10-26] The demo seed finishes the record and seeds every document

The owner could not judge the live site after the 2026-10-26 release: the demo record left flags to
check, documents never generated and applications with nothing sent, and asked for a record where
everything is complete so that the only thing left is to test and judge. This supersedes **Renders
are not seeded** in the 2026-10-17 entry, and answers its Revisit with the fixture it named: one that
names facts by claim.

- **Decision:** after the import, the seed does what the author would, through the app's routes in
  its own process (`scripts/demo-seed/app.ts`): rejects the two Generated facts whose figures no
  passage states, marks the other 12 flags checked, adds an invented drawn photo, explains the one
  gap, generates and accepts each of the five main documents, and builds each application as the
  screens do (choose documents, write Northwind's tailored résumé and 履歴書, confirm the 履歴書's
  志望動機 and 本人希望 drafts, accept both tailored versions, move to Applied, which freezes the chosen
  documents, then on).
  Rejected: inserting renders and sent copies directly, which skips the checks a document meets on
  generation and the freeze a move to Applied makes.
- **Decision:** the documents' text is written in `scripts/demo-seed/renders.ts`, citing facts by the
  start of their claim and resolved to ids at generation. It passes through `parseGeneratedRender` and
  the route's English and Japanese checks; a refused document stops the seed with the route's reason.
  A cited claim the render was not given also stops it.
- **Decision:** Kestrel now ends in September 2023, so the record holds one three-month gap and its
  ※ note, and the 履歴書, the timeline and the stories' routing tables all show an explained gap.
- **Decision:** the routes date what they write today, so the seed sets each application's
  `created_at`, `last_activity_at` and its sent copies' `recorded_at` back to the fixture's days
  afterwards. Steps, sent-on dates and interviews already carry those days. Harbor Ledger stays the
  one gone quiet: applied with the main résumé 22 days before the run, and nothing since.
- **Decision:** `npm run db:seed:demo` runs under a Node loader for the `.docx` and `.ttf` imports
  (`scripts/demo-seed/binary-modules.mjs`), which the Worker build and the suite load as `Data`
  modules.
- **Revisit if:** the record's facts change, since the documents name claims and stop the seed when
  one is missing; or a second persona is wanted.

---

### [2026-10-27] Fixes from the demo record's usability check

The owner reviewed a usability check of the demo record and said to fix its findings before judging
the site. Six changes; the rest of the check's list (low items and three product questions) is not
part of this.

- **Decision:** at phone width the wider-window message names the real minimum, 1024px (it said
  1280), and links to Applications, Quick capture (while the record is not empty) and Skills. A
  document's View under 1024px no longer shows `History`, `Edit` or the new-version action, and
  leads back to Applications and not Home, since each of those opens the message. This supersedes
  the Screen 17 row that kept them reachable under 1024px (2026-10-18). `Add a photo`, `Open in
  source` and a job header's links on View still lead to a gated screen; they were not part of the
  check's finding.
- **Decision:** `unsourcedNumber` reads a unit abbreviation as its word (`6.8 s` is `6.8 seconds`;
  `min`, `h`, `hr` likewise), a rate said `a quarter`, `per quarter` or `in the quarter` as one rate,
  a ratio the claim states without a noun (`one in five`) as sourced by the same ratio before any
  noun, and a participle before the unit (`three diverging component libraries`) as describing and not
  changing the count. A different unit, scope, scale or number still flags, and so do the figures
  with no passage behind them (`30% costs`, `40% faster`). Any other extra word before the unit is
  still held to the passage. Flags already stored are not recomputed.
- **Decision:** the demo seed's own claims were brought to what their quotes say, where the claim,
  not the check, was wrong: the Hokushin sentence now carries the job count (`約 480 本`) its claim
  states, `21 clean days` is `21 consecutive clean days`, and kanjigrid's downloads are worded as the
  passage words them. The seed therefore leaves 2 number flags (both on rejected Generated facts)
  where it left 9, and 5 checked flags on accepted facts where it left 12.
- **Decision:** a tailored 履歴書's `TAILORED_MOTIVATION_NOTICE` is about a draft, so the proposal
  carries it only while a drafted part is unconfirmed (and while generating, before there is
  content), the application card only until the document has a version, and View never: a version
  is one the author confirmed.
- **Decision:** the demo seed freezes each application's documents with the clock set to the day it
  was applied, so a sent copy's 作成日 and a 履歴書's age agree with its sent date. Everything else it
  writes is still dated afterwards, as before.
- **Decision:** accepting a proposal returns to Home on the accepted document's language tab with
  `Saved as v<n> of your <render>.` (the flash line Applications already used), and the review's
  breadcrumb starts with a link, Home or the application, in place of the plain text `Outputs`.
- **Revisit if:** more of View's links to gated screens are reached from a phone; or a figure the
  participle rule lets through turns out to change a count.

---

### [2026-10-28] Bound the number-flag wording exception

- **Decision:** the preceding entry's participle exception applies to `three diverging component
  libraries` sourcing `three component libraries`, not to arbitrary `-ing` words before a unit.
  An explicit `in the day/week/month/quarter` matches the same period or its `a/per` rate, never a
  bare count or a different period. The period aliases `each` and `every` are excluded.
- **Reason:** a broader exception would treat `5 engineering reports` as evidence for `5 reports`,
  or a count in one period as evidence for another. `tests/flag-rules.test.ts` holds these boundaries.

---

### [2026-10-28] Usability-check polish: names, downloads, skill suggestions, history links

- **Decision:** a tailored document has one name wherever a title stands: `Tailored résumé for <company>`
  or `Tailored 履歴書 for <company>` (`tailoredDocumentTitle`). The review header and history used
  `Résumé for <company>` for the résumé, so one document had three names.
- **Decision:** every download is named `<Name>-<Document>-<YYYY-MM-DD>.<ext>` in ASCII
  (`src/render/filename.ts`): `Kenji-Moriyama-Resume-2026-10-27.pdf`, `…-Career-Story-EN-…md`,
  `…-Career-Record-EN-…md`. A Japanese document keeps its Japanese name (`履歴書_森山健二_20261027.pdf`)
  and the same ASCII pattern is its `filename`. The résumé's name was month-dated and the stories carried
  no name. Contents of the files are unchanged.
- **Decision:** a download control names the format it saves (`Download PDF`, `Download Markdown`,
  `Download Word`), the second format keeps its own label (`Word`).
- **Decision:** a skill suggestion weights each fact beside it by how few facts name the neighbour
  (`1 / facts`) and needs a total of 0.5, then falls to the single group sharing the most employers,
  each weighted `log(employers / the group's employers)` so a group at every employer counts for
  nothing (none on a tie); there is no "largest group" fallback. Raw counts sent every skill to the languages
  group, which is named beside everything, and a tie fell to the earlier group. A skill with no
  evidence gets no suggestion.
  Supersedes the suggested-group rules of 2026-10-23 (employer, then largest group).

---

### [2026-11-02] Generation runs in a Workflow

- **Decision:** a generation is a Workflow of its own (`GenerationWorkflow`, `track-record-generation`),
  with the proposal ID as its instance ID. It supersedes the `waitUntil` run of the generate route.
  Moved without running the production test the planning report proposed: the docs' 30-second limit
  and the measured 75 to 145 seconds already say a real document cannot finish there, and a document
  that fails only under load would be worse than the move.
- **Decision:** one step, carrying ids. The run reads the record itself and writes the proposal, so
  nothing the model reads sits in a Workflow's parameters or stored state. `usable_fact_ids` is written
  again when the document lands, because this read is the one the document came from.
- **Decision:** one retry, and a 20-minute timeout per attempt. An attempt holds up to two model calls
  (the language retry), at most about eleven minutes. Model failures are written to the proposal and
  do not retry the step, so a step retry is a lost run or a database that did not answer, and it is
  billed; the default of five would multiply that. A proposal no longer `pending` and `generating`
  costs nothing when a run reaches it.
- **Decision:** `generating` always ends. The Workflow's last step fails the proposal when the
  generate step runs out of attempts, a Workflow that will not start fails it at once, and reading a
  proposal past `GENERATION_DEADLINE_MS` (45 minutes, past both attempts) fails it. The Generating
  screen has no way out, and the failed screen has two. Every ending now writes only over `generating`:
  a run landing after it was given up on would otherwise put a second waiting proposal on the render.
- **Reason:** Cloudflare's docs give `waitUntil` 30 seconds after the response, and a Workflow step
  unlimited wall time with 30 seconds of CPU (read 2026-11-02). Waiting on the model is not CPU.
- **Decision:** inline generation without a Workflow binding is limited to disposable tests and the demo seed; a deployed Worker without the binding fails the proposal.
- **Revisit if:** a real generation fails at the deadline or the step timeout; or generation gets a
  way to cancel a run, which dismissing does not do: the model call runs on and its usage is recorded.

---

### [2026-11-02] A fact budget per employer

- **Decision:** a document is sent at most `FACTS_PER_EMPLOYER` (150) facts per employer, and 150 more
  of those filed under none. Four employers send at most 750, about 112,500 input tokens, about $0.56 of input a
  document. Uncapped, 4,000 facts cost about $3.50 a document and 7,000 pass the context window. Per
  employer, not one total, so the largest portfolio cannot crowd out the smallest job.
- **Decision:** an employer under budget loses nothing. One over it keeps facts in tiers: no open flag,
  then an open flag other than `repeat`, then an open `repeat`, because a repeat's content is carried
  by another fact. A checked flag does not count: the author ruled on it.
- **Decision:** the last tier that fits only in part is sampled evenly by source position. Taking the
  first 150 would have written every document from a portfolio's first case studies.
- **Decision:** provenance is not a tier. Measured facts alone can fill a budget, and a 職務経歴書 and a
  story need the attested account of the work too. An even sample keeps the document's own mix.
- **Decision:** the budget applies only to what the model is sent (`forModel`). Staleness still reads
  the whole usable set, so a fact left out still makes a document out of date. The skills list, the
  résumé's skills and the check on a drafted part read every fact, so a curated skill stays when the
  fact naming it was not sent. The count left out is logged, as numbers only, and not shown on a screen.
- **Revisit if:** first drafts from the real record read thin or repeat one project; a document type
  proves to need far fewer facts than another (the 履歴書 is a candidate); or the author wants to see
  which facts a draft was not sent.

---

### [2026-11-02] A record can be cleared and loaded without the demo

- **Decision:** `npm run db:load:record` empties one user's record and loads a JSON file of what only
  the author types: profile, employers with their roles, educations, certifications. Format and
  runbook are `docs/12` §5b. The file stays out of the repository and the command refuses a path
  inside it, including `local/`.
- **Decision:** JSON, validated by the API routes' own schemas made strict. A file that loads is one
  the screens could have written, and a misspelt key is refused rather than loaded as an empty field.
- **Decision:** the deletes and the inserts are one transaction, not `resetUser` then inserts. A load
  that fails leaves the record it found. `RESET_ORDER` moved to `scripts/demo-seed/reset.ts` so both
  commands share it and the load needs no part of the demo.
- **Decision:** the load always deletes R2 objects by prefix, not by row, because an object can
  outlive its row, and checks the prefix is empty after the database transaction commits. A failed R2 delete leaves only orphaned objects for a rerun to clear. Production goes through
  Cloudflare's REST API, since wrangler has no list command and a script has no binding. The code has
  no verb that reaches the bucket.
- **Decision:** beyond the seed's refusals, it refuses while an import or generation is running: a
  Workflow writing into rows being deleted is either a failure or rows nobody wrote. It has no default
  user, and it prints no value from the file, including a JSON parser's message, which quotes the text.
- **Revisit if:** the export becomes a restore path (`docs/12` §5), or projects or gap notes prove worth
  loading rather than entering on the screens.

---

### [2026-11-02] Activity on an application, previews in dark mode, a quiet application on Home

- **Decision:** only a status change or an interview entry is activity on
  an application. Correcting a date, making, attaching or recording a document is not, so it no longer clears gone quiet:
  gone quiet means the employer side has been silent. Supersedes the date and "a document added or
  recorded as sent" parts of the rule in `02` Applications and `07` §9c (#71).
- **Decision:** a document preview stays paper-white in dark mode, so View looks as it will print. The
  app chrome around it follows the theme.
- **Decision:** Home's Next step names an application that has gone quiet and suggests a follow-up,
  linking to it. It sits after every existing step and before `You are up to date`.

---

### [2026-11-04] A skills list is chosen and bounded, and one long bullet does not cost the document

- **Context:** the first English résumé generated from the real record (14 documents, about 9,300
  facts) was not accepted. With nothing curated, its Skills line printed every technology any fact
  named, about 800 of them, with case and alias duplicates. One generation failed outright because a
  single bullet ran past 240 characters, which refused the whole document before the defect retry
  could see it. The education line printed the field a second time when the degree already named it.
- **Decision:** with nothing curated, a document lists the twenty best-evidenced skills
  (`AUTO_SKILL_CAP`, `src/shared/skills.ts`). Spellings fold to one skill by case, width and
  punctuation, plus a short alias table (`S3` and `AWS S3` are `Amazon S3`). The line is the same
  for every version of the English résumé and is the line the Skills screen previews; it is not
  re-ranked by the facts a version cites. An author's curation is deduplicated the same way and never
  cut.
- **Decision:** the 職務経歴書 is handed that list as a `skillShortlist` when nothing is curated, and its
  register groups only what is on it. Whatever comes back, `src/render/skill-lists.ts` names each
  technology once in the skills section (at most twenty, and nothing off the list) and once in each
  `技術スタック` row (at most twelve). It removes only an item that is itself a technology the record
  names. Prose, and a phrase that merely contains a technology, stay as written. The 履歴書 has no
  skills section.
- **Decision:** a résumé bullet over 240 characters, or a summary of 50 words or more, is rewritten
  alone, from the facts it cites, in one further call inside `generateRender` (the seam keeps its six
  functions). The document is refused only if a line is still over afterwards. A generated employer
  section over its bullet budget keeps its first `max` bullets, the ones the register asks it to lead
  with, instead of being refused; this supersedes any earlier entry that refuses a generation for
  exceeding the budget. The bounds and the 240-character limit are unchanged, and so is their check on
  an author's edit.
- **Decision:** the degree and field print once when the degree names the field
  (`Bachelor of Science in Computer Science`), in the English résumé and in the career record
  (`studiedText`, `src/shared/education.ts`). The 職務経歴書's 学歴 rows print 学部・学科 and never
  the degree, so nothing there repeats.
- **Not done here:** an education fact the model wrote as a Projects bullet (a bootcamp, filed under no
  employer) was set aside in the record, not routed in code.
- **Revisit if:** twenty proves the wrong length for a real résumé, the alias table needs a name it
  lacks, or the rewrite call starts failing often enough to show in proposal errors.

### [2026-11-04] The date of birth is a real day

- **Context:** the profile form collected the date of birth as a month and a year, like every other
  calendar field, and stored the day as `01`. The 履歴書 prints the full date (年月日生) and computes
  満N歳 from it, so a pinned day printed a wrong birthday and could put the age a year off.
- **Decision:** `profiles.date_of_birth` is a real day. The form asks for year, month and day, and the
  server refuses a date that does not exist or falls outside 1900 to today. It joins
  `application_steps.happened_on` and `interviews.happened_on` as an exception to the month-precision
  rule in `docs/04` §0; every other calendar column keeps the day pinned to `01` and never rendered.
  This supersedes any earlier entry that treats the date of birth as month precision.
- **Revisit if:** another render needs the date of birth at a different precision.

---

### [2026-11-04] A career story is written in parts, and a call that runs out of room says so

- **Context:** on the real record (about 9,300 facts, 488 sent to a story under the per-employer
  budget) the English career story failed twice, each after about eleven minutes, as "The model
  returned a document in an unusable shape". The story was simulated through Claude Code on
  `claude-opus-5` at effort high, with the app's own prompt, payload and checks: written in one call it
  spent 98,834 output tokens (about 34,600 of them thinking) and was cut off at 64,000 before it
  finished, against the app's `max_tokens` of 32,000. The Japanese story spent 55,032. A forced tool
  call cut off at the limit arrives with whatever input had streamed, often none, and `{}` has no
  `sections`. The story written in one call also ran to about 63,000 characters against the
  register's 17,000. One run was refused for a routing row that shortened an employer's name.
- **Decision:** a career story is written in parts, in three rounds (`writeStoryRound`,
  `src/model/generate.ts`): each employer chapter as one call, sent that employer's facts, the employer calls side by side and
  the first to fail aborting the rest; then the chapters of no employer as one call, given the
  employer chapters as written and sent the facts filed under none with the employer facts those
  chapters cite; then the two tables, from the chapters as written and the facts they cite. The
  register keeps an unfiled fact out of an employer chapter but not an employer's fact out of the
  opening or what comes next, which are about the whole record; written first and sent only the
  unfiled facts, those chapters had no evidence at all on a record that files everything. Each prose
  part is told its share of the register's length, more for an employer with more facts. The joined
  story is held to the whole plan by the same check as before. Each `generateRender` call for a story
  writes one round onto the story so far (`RenderSpec.storySoFar`) and returns it.
- **Decision:** every generation call may spend 64,000 output tokens (`GENERATION_MAX_TOKENS`), and a
  call that stops at the limit is refused as having run out of room rather than read as an unusable
  shape. The cap is not lowered for a single-call document.
- **Decision:** a generation run is one Workflow step per round of model calls (`GenerationStage`,
  `src/server/services/render.ts`): the document, or each of a story's three rounds; an English
  résumé's over-long lines written again; and, when the language check fails, each of those once more.
  A round's calls run side by side, so no step holds more than one call's worst case, and a step that
  times out retries only its round rather than paying for every part again. The longest call measured, a 職務経歴書
  of 44,101 tokens at about 48 a second, is about fifteen minutes, and a call at the full 64,000 about
  22, so a document and its language retry in one step could pass the step's 30 minutes (Cloudflare's
  advised ceiling), retry, and end lost after paying for up to four calls. Each step now has the whole
  timeout. What a step wrote waits on the proposal row, still `generating` and shown nowhere, and is
  cleared if the run fails; between steps the Workflow holds only the stage's labels. Every step of
  one generation uses exactly what the first step read: that step carries a SHA-256 of its
  `RenderInputs`, spec and facts, as an id-like label to the next, and a step that continues a draft
  reads the record again and fails the proposal when the digest differs ("The record changed while
  this document was being written. Generate it again."). A draft checked against one read and landed
  against another could strip a citation a fact made Private since needs, cite a fact staleness then
  counts as new, or plan a chapter (work outside employment, an employer) its facts no longer back;
  pinning only the facts left the spec on the later read. Each step adds its usage to the row. The seam gains a seventh function, `shortenResumeLines`, taken out of
  `generateRender` so the rewrite can be a step. The deadline is past both attempts of all six
  steps a run can take (a story's three rounds, and all three again), 365 minutes.
- **Decision:** a story's table rows write an employer, school or project name in full, as the lists
  write it, because the record-name check reads a shortened one as a changed one.
- **Measured, simulated the same way after the change:** the English story in six calls, 64,672 output
  tokens, the largest call 15,853 (about five and a half minutes at 48 a second); the Japanese story
  67,668, the largest call 18,120 (about six and a half). Those runs wrote the chapters of no employer
  beside the employer chapters, about seven and nine minutes end to end; written after them, in a
  round and a step of their own, a story's run is three rounds back to back, each as long as its
  longest call. Both passed the plan and language checks with no unknown fact
  ids and no fact cited under another employer. The 職務経歴書, still one call, spent 35,886 and 44,101
  in two runs, past the old 32,000 in one of them, and passed. A story in parts costs about $2.60 at
  list price, less than the one call would have (about $3.50) had it been given room to finish.
- **Not done here:** the prose chapters still run long, about twice the register's length in English
  and one and a half times in Japanese. That is a register question, not a limit one.
- **Revisit if:** a part's call approaches the limit, an employer comes to hold more facts than one call
  can write about, or the tables start pointing at headings the prose calls did not write.

### [2026-11-04] What a screen or a job reads from the database is what it uses

- **Context:** Neon warned at 95% of the month's network transfer: about 4.97 GB of the free plan's
  5 GB sent from the database between 2026-11-01 and 2026-11-04, almost all from `main`, against a
  record of about 50 MB (about 9,300 facts after the real-data import). Compute and storage were
  fine. Measured on a disposable database holding a synthetic record of the same size
  (`tests/egress.test.ts`, 9,000 invented facts across 24 documents), the bytes the database
  returned per use of each path showed where it went. The heaviest were the routes the client polls
  every 1.5 s while an import runs or a document is written. `GET /api/imports/:id` read the whole
  `source_document_versions` row, the uploaded file (as hex) and its extracted text included, for
  326 KB a poll. `renderState`, behind `GET /api/overview`, `/api/renders`, `/api/renders/:ref/page`
  and `/api/applications/:id`, read every usable fact's id and, for each current version, every id
  in its `usable_fact_ids`: about 870 KB a poll for two numbers a document. The page added every
  fact in the record to check the dozen it cites. Home open through a batch import read about
  1.2 MB every 1.5 s, close to 3 GB an hour. Off the polls, `collectRenderInputs` read every column
  of every accepted fact (generation once a stage, the skills screen twice), and every fact accept
  or edit read the whole accepted pool's rows two or three times.
- **Decision:** each of those reads asks for what its caller uses, and the rest happens in SQL.
  `importStatus` selects the columns it answers with. `renderState` counts each version's added and
  withdrawn facts with `except` in Postgres, the same set difference `factsSince` took over two
  Sets, and reads whether a render is tailored rather than its posting. A document page checks the
  facts it cites (`citedFactStates`), and reads a version without its fact ids (only a restore
  copies them). `collectRenderInputs` reads the columns it maps, counts Private and Generated facts
  instead of reading them, reads claims only where they are sent, and for a model call reads them
  after the budget has chosen the facts (a few hundred, not every usable fact). The skills and résumé
  readers, which use only technologies, read no claims. The overlap pool reads id, claim,
  technologies, employer and document; a match's grade and document are read for the matches
  alone; and one request shares its pool read across flagging, settling and the card it answers
  with, because nothing between those calls writes a fact. The fact list reads whether a fact has a
  quote, not the quote it never returns. The flag list reads the flag columns it answers with. The
  import reads a version's text once per run, not once per chunk (a version's text never changes),
  and still reads the document's project each step, because that can change while the import runs.
  Every response and every document is unchanged; the existing suite, the browser smoke test and
  the generation checks pass as they did.
- **Measured, bytes from the database per use, before → after:** import status 326 KB → 2 KB;
  overview while an import runs 1.2 MB → 13 KB; overview 880 KB → 11 KB; a document's page 1.67 MB
  → 39 KB; an application 881 KB → 12 KB; `/api/renders` 872 KB → 4 KB; Fact Review's rail, every
  page of a 375-fact import, 338 KB → 193 KB; generating a résumé 19.2 MB → 2.6 MB; the skills screen
  6.6 MB → 1.4 MB; accepting a fact 3.1 MB → 2.2 MB; refiling one 5.0 MB → 2.3 MB; importing a 40 KB
  document 3.3 MB → 2.3 MB; the flagged list 1.2 MB → 864 KB.
- **Decision:** `tests/egress.test.ts` holds every one of those paths to a byte budget at this
  volume, metering the driver's `fetch` (`tests/helpers/egress.ts`), so a path that goes back to
  whole rows fails the suite. Run against the code before this change, 13 of its budgets fail.
- **Not done here:** the master document (2.7 MB) and the flagged list show every fact they hold, so
  what they read is what they show. Settling `repeat` flags still reads the claims of every accepted
  fact at each employer that holds one, on every accept, undo or edit, because the matcher weighs
  words against the whole pool; narrowing it to the employers a change touched would be correct only
  while every path that changes a pool also settles. Fact Review's rail still re-reads every page on
  each poll while an import runs. The export reads the whole record because it is the backup.
- **Revisit if:** the transfer graph climbs again with no import or generation running, a new
  polled route reads a list, or the record grows past the volume the budgets were set at.

### [2026-11-04] A running import or generation is polled until it stops changing, and a lost one ends

- **Context:** the database moved to Neon's Launch plan, where network transfer has 500 GB a month
  included and compute is billed by the hour it is awake, suspending after five idle minutes. An
  audit of every read on the synthetic record of the entry above (and with twenty more versions of
  each document) found nothing that keeps the database awake on its own: no cron, no keep-alive,
  no refetch on focus, and no polling in a hidden tab. Two things could keep it awake for good. A
  version left `extracting` by a lost run had no timeout, so every sidebar screen polled the summary
  every 1.5 s for as long as a tab was visible; a lost generation was failed only after 365 minutes,
  and only when the proposal itself was read, so Home, the document page and the application polled
  it until then. And after the entry above, the largest polled read left was the proposal screen
  the client opens after every Generate: `GET /api/proposals/:id` read every usable fact and its
  claim on each poll, 1.94 MB. Home's career-record card read the whole master document (2.7 MB) to
  draw three employers and two claims each, and its résumé card, the résumé page and its downloads
  read every accepted fact (840 KB) to rank the skills line.
- **Decision:** a run that goes silent past one step's bound is lost, and the next read that reports
  it fails it. A generation's bound is one step of `GENERATE_STEP`, both attempts at the full
  timeout and the delay between them, measured from the proposal's `updated_at`, which every step
  that hands on stamps; `renderState` fails such proposals first in its batch, so every polling
  screen sees it. An import's is one step at Cloudflare's default config (six attempts of ten
  minutes and the backoff between), measured from the version's `updated_at`; the summary, the
  overview, the listing and the status fail it and start the next queued one. Both add five minutes
  for a step to start.
- **Decision:** the client polls through `pollInterval`: every 1.5 s while the answer changes, then
  5 s, 15 s and 60 s as it stays the same, and no more after 75 minutes, past both bounds. Those
  bounds are per step, so a generating proposal carries `progressAt`, its `updated_at`, in its own
  answer and in every document row reporting it: each step changes what is polled and starts the
  75 minutes again, and a run of six steps is followed to its end or its failure.
- **Decision:** a proposal still generating answers from its own row and the two withheld counts;
  the record is read once it is ready, which is when the drafts, the advisories and `unchanged`
  need it. Accept copies the proposal's fact ids inside the insert instead of reading them out.
  Home's card reads `GET /api/master-document/preview`, which orders an employer's first claims as
  the document does. The résumé's file and page, and the Skills screen's pool, read the usable
  facts' technologies grouped into sets in SQL (`technologiesOnly`), with the same four filters, and
  rank them as before. The applications list reads whether a document is tailored, not its posting.
  The export pages `render_versions` and `render_proposals` twenty rows at a time, since every row
  carries every usable fact's id and one read of them all passed the 10 MiB the local proxy allows
  at about 95 versions (64 MB in production at about 550), and asks whether there is a photo rather
  than reading it. Every document's output is unchanged.
- **Measured, bytes from the database per use, before → after:** the proposal while it is written
  1.94 MB → 4 KB; the English résumé's page 838 KB → 55 KB; Home's career-record card 2.7 MB → 4 KB;
  the applications list with ten tailored résumés 56 KB → 5 KB; the Skills screen 1.36 MB → 573 KB;
  generating a résumé 2.58 MB → 1.80 MB. The overview, the import listing and the import status
  each add one statement, the lost-import check, about 0.2 KB.
- **Not done here:** settling `repeat` flags on each fact click (2.2 MB), Fact Review's rail reading
  the overlap pool once per page that holds a repeat flag (3.0 MB per open), the photo's `no-store`,
  Better Auth's two session queries on every request, and the per-row employer subqueries behind
  the career timeline and the Skills screen. Each carries a trade-off or saves little on Launch.
- **Revisit if:** the compute's active hours climb with nobody using the site, a step's config
  changes (both bounds are derived from it), or a new screen polls without `pollInterval`.

---

### [2026-11-04] A draft is edited by hand before it is accepted, and lands as two versions

- **Context:** a fresh draft could only be accepted, dismissed or generated again. A draft that was
  right except for one line pushed the author to a paid regeneration, which writes the whole document
  again and may not fix the line. Most of the small fixes an author wants are not in the generated
  text at all: the name, contact details and photo come from the profile at every download, and on
  the English résumé, the 履歴書 and the 職務経歴書 the job and school rows and their dates come from
  the career timeline. An accepted document's current version could already be edited by hand
  (Screen 6, S16); a waiting draft could not, because the edit route refuses while a proposal waits.
- **Decision:** `POST /api/proposals/:id/edit` takes the whole edited document, as the edit route
  does, and in one batch accepts the draft **as it was generated** as v<n> and appends the edit on
  top of it as v<n+1>, `origin: "edited"`, its source the version just accepted. The history then
  says what happened in the words it already had: `ACCEPTED · from a proposal`, then `EDITED BY HAND
  · Edited from v<n>`. What the model wrote stays readable, downloadable and restorable beside what
  the author made of it.
- **Rejected: editing the proposal's content in place before accept.** It would have lost the
  generated text, or needed a new column on both tables to keep it and a new origin to say a version
  was edited before it existed. Two rows in the shapes the history already reads need neither a
  migration nor a new word. The drafted-part route (2026-10-26) does edit a proposal in place, and
  that stays right for it: a 志望動機 is drafted *for* the author to rewrite, and no fact states it.
- **Decision:** it runs every check accept runs and every check the edit route runs, through one
  function (`checkHandEdit` in `src/server/routes/renders.ts`) both routes call: a drafted part
  still unconfirmed is `409` as on accept; the shape and block-id rules of `parseEditedContent`, with
  ids kept from the draft so the next proposal diffs against the same blocks; the English résumé's
  bounds against the record's names; `409` when it changes nothing (accept it as it is instead); the
  four citation refusals. It calls no model. Staleness is set as accept sets it, because the
  accepted content was generated from today's record; the edit consumes no facts. Attribution
  warnings come back on the `201` and land on Screen 6's saved panel, as for any hand edit.
- **Decision:** the editor is Screen 6 itself at `/proposals/$proposalId/edit`, with the same rules:
  citations removed and never added, no block moved between sections, section keys never shown. The
  draft's content is read from `GET /api/proposals/:id/content`, kept off the polled
  `GET /api/proposals/:id`.
- **Decision:** `Edit` is offered wherever a document is listed or read: Home's cards, the
  application's documents, Screen 17 and the diff review's footer (`Edit draft`). While a draft
  waits it opens the draft, since editing the current version would be refused; while one is being
  written it is absent. One line beside Regenerate says what that document takes from the profile
  and the career timeline, with links, and that changing them there needs no regenerating. It is
  worded per document, because a career story takes nothing from the timeline.
- **Unchanged:** the edit route still refuses while a proposal waits. Accept is still all or
  nothing; a hand edit is the author's own version on top of an accepted one, not a partial accept.
  A wrong fact is still fixed in the record, and a hand edit does not survive the next generation.
- **Revisit if:** an author wants to edit, then read the diff, then accept; that needs the edit held
  on the proposal, which this deliberately does not do.

### [2026-11-04] A name from code is a name in the Japanese check, and a story part is retried alone

- **Context:** after the story-in-parts release the English story and the 職務経歴書 generated on the
  live site, and the Japanese story failed after about 25 minutes: "The model wrote part of this
  Japanese document in English, twice". It was simulated without the live site: the record read-only
  from the pre-release backup branch, `collectRenderInputs(..., { forModel: true })`, the released
  `writeStoryRound`, and every part's prompt run through Claude Code on `claude-opus-5` at effort
  high, then the app's Japanese check run on each part alone. Four stories passed. Two more were run
  with thinking off, because a forced tool call on the API spends less on thinking than Claude Code
  does (the live 職務経歴書 fit in 32,000 tokens where the simulation spent 44,101). In both, one
  employer chapter failed the check on a Japanese sentence that named SQL functions side by side,
  names of the `TO_DATE` kind. The check split each name at its underscores into Latin words, found
  five words with 「to」 twice among them, and read the run as an English sentence. The same chapter
  named such functions in five of the six
  stories and passed only while one at a time sat in a run. One of those runs also failed its routing
  table, which had written fact ids into a row's text. 484 of the 488 facts sent are written in English,
  so every part of a Japanese story is written from English text.
- **Reading the check found two more misjudgements.** A recorded term was taken out of any word that
  contained it: 「TDE」 leaves 「setDefault」 as 「se fault」, and 「CI」 leaves 「decision」 as two
  words, each cut a word more counted against the line. And a line with no kana or kanji failed on any
  Latin left, so a row of figures such as 「120ms → 40ms」 read as English.
- **Decision:** the check (`src/render/japanese.ts`) counts a name joined by 「_」 or 「.」 —
  `TO_DATE`, `ALL_TAB_COLUMNS`, `report.json` — as one word, never a function word, and
  passes a line of such names; takes a recorded term out only where it stands as a word; and passes
  a line that carries a digit and whose only Latin is a number's unit or a capital abbreviation of up
  to five letters. A line with no digit, such as a heading in capitals (「ABOUT ME」), is still read
  as English. An
  English sentence beside them is still a defect, as are E1 and E2.
- **Decision:** each part of a Japanese story is held to the Japanese check as it arrives
  (`writeStoryRound`), against every fact's technologies as the joined story is, and a part with a
  line in English is written again, once, by itself. The check reads one line at a time, so the joined
  story fails it exactly where a part does. Checked only once joined, one slip cost every part of the
  story again and a second slip anywhere refused it; now it costs one part's call, and the story is
  refused only when the same part slips twice, with the same reason as before. Each retry is logged
  as `generation_part_retried` with the proposal id, the part's chapter keys and the defect's name,
  so the next slip on the live site names the part. An English story is not checked a part at a time:
  its check weighs the share of Japanese across the whole document. The check on the whole story
  stays where it was, and so does its retry.
- **Decision:** both tables' rules say a fact id goes in `factIds` and is never written in a row's text.
- **Measured, simulated the same way on the fixed code:** the Japanese story with thinking on, 6 calls,
  85,005 output tokens, 822 seconds; with thinking off, 6 calls, 55,456, 762 seconds; the English
  story, 6 calls, 70,746, 598 seconds. All three passed the plan, language and record-name checks with
  no part retried, no unknown fact id, no fact cited under another employer and no fact id in a row's
  text. Under the fixed check every part the six earlier runs returned passes; under the released check
  the two thinking-off employer chapters and the routing table with ids do not.
- **Not done here:** a part with a line in English is written again with the same prompt, as the
  whole document was; telling the part which line slipped was not needed in any simulated run. An all-capital English word longer than five letters on a line of its own (「CONVERT」)
  is still read as English.
- **Revisit if:** `generation_part_retried` names one chapter again and again, or a Japanese story is
  refused with a part retried.

### [2026-11-17] Claude reaches the record through a claude.ai connector, behind OAuth the app issues

- **Context:** the MCP server (#178, `docs/specs/mcp-spike.md`) let Claude Desktop and Claude Code
  write documents on the author's own Claude plan instead of the app calling the API, but only from
  the author's machine against a local database. claude.ai and the phone need a remote server: a
  public HTTPS endpoint that claude.ai can register with and get a token from (Anthropic's connector
  docs: DCR or CIMD, PKCE S256, RFC 8414 and RFC 9728 discovery, `WWW-Authenticate` on a 401).
- **Decision:** the Worker serves the same `createTrackRecordServer` at `/api/mcp` over Streamable
  HTTP, stateless, one server per request (`src/server/routes/mcp.ts`). Better Auth's own
  `@better-auth/mcp` plugin, with `jwt`, is the authorization server: the existing Google sign-in
  and allowlist are the login, a consent screen in the SPA (`/consent`) is where the author allows a
  client, and access tokens are JWTs bound to the `/api/mcp` resource. Rejected:
  `@cloudflare/workers-oauth-provider`, which would need a KV namespace and a second login path
  beside Better Auth's.
- **Decision:** `/api/mcp` is the one route that checks a bearer token instead of a session
  (`BEARER_PATHS` in `src/server/http/registry.ts`). It is not public: without a token it answers
  `401` with the RFC 9728 challenge, so the enumeration test still sees it fail closed. The token
  must be signed by a key in `jwks` (read in-process; a Worker fetching its own workers.dev URL for
  the JWKS was avoided), issued by this deployment, for this resource, with the `record` scope, and
  for a user who still exists and is still on the allowlist. The user id the tools are bound to is
  the token's subject.
- **Decision:** the Worker now answers three paths outside `/api` (`run_worker_first`,
  `DISCOVERY_PATHS` in `src/server/index.ts`): `/.well-known/oauth-authorization-server/api/auth`,
  `/.well-known/oauth-protected-resource` and `/.well-known/oauth-protected-resource/api/mcp`. Each
  is public metadata served by Better Auth, with nothing of the record in it. Everything else
  outside `/api` is still the static assets'.
- **Decision:** open dynamic client registration. A registered client holds nothing; a token needs
  the author's Google sign-in on the allowlist and their consent. CIMD was not added: claude.ai falls
  back to DCR when the metadata does not advertise CIMD, and CIMD would have the Worker fetch a
  client-chosen URL, which is more surface than one user needs.
- **Decision:** Better Auth moves from 1.7.1 to 1.7.15, exact versions with `@better-auth/core`,
  `@better-auth/mcp`, `@better-auth/oauth-provider` and `better-call` pinned together (npm resolved
  the plugin's peer to a newer core otherwise). 1.7.15 was the newest release at least two weeks
  old. 1.7.3 and later no longer write `accounts.issuer`, so migration 0038 makes it nullable, drops
  its unique index and makes (`provider_id`, `account_id`) unique, as Better Auth's 1.7 upgrade guide
  says; the same migration adds the eight OAuth tables (`docs/04` §3.20).
- **Not changed:** Google is still asked for `openid email profile` and nothing else. The `record`,
  `openid`, `profile`, `email` and `offline_access` scopes are this app's own provider's, granted to
  the client, and say nothing to Google.
- **Verified:** `tests/mcp-connector.test.ts` walks claude.ai's path against the deployed
  configuration with the suite's OIDC issuer for Google: discovery at the root paths, registration,
  authorize while signed out, sign-in carrying the signed query, consent, the token exchange with
  PKCE, then `initialize`, `tools/list` and a tool call on `/api/mcp`. A missing, altered or
  out-of-scope token is refused.
- **Not done here:** connecting from the real claude.ai, which needs this deployed. An access token
  is a JWT and holds until it expires. A screen listing connected clients and revoking their refresh
  tokens is not built; until it is, removing the connector in claude.ai stops it being used, and
  revoking server-side is a database change.
- **Revisit if:** claude.ai stops falling back to DCR, a second user is invited (each token is
  already bound to one user, but consent and client listings would need a screen), or a tool is
  added that a token should not reach.

### [2026-11-21] A connected app is ended from the profile, at once

- **Context:** the 2026-11-17 entry left revocation as a database change. A refresh token lasts 30
  days and renews on every use, signing out does not end it, and Better Auth's own
  `/oauth2/delete-consent` deletes the consent row and leaves the refresh tokens working.
- **Decision:** the profile carries a `Connected apps` panel (`src/client/components/connected-apps.tsx`)
  listing each client the author allowed, with the host Allow sends them back to, the day it was
  allowed and when it last signed in. `Disconnect` calls `DELETE /api/connections/:clientId`
  (`src/server/routes/connections.ts`), which deletes that author's consents and refresh tokens for
  the client in one transaction; the access tokens issued from them go by cascade. The client's
  registration stays, since it is Claude's and connecting again reuses it.
- **Decision:** `/api/mcp` also requires the consent row for the token's user and client (`azp`) on
  every request. A JWT access token cannot be recalled before its hour is up, so without this check a
  disconnected client would keep working for up to an hour; with it, the next call is refused with the
  same `401` challenge, and the client has to send the author through sign-in and Allow again.
- **Decision:** the panel sits on the profile, not on a new `Settings` screen with a sidebar row. One
  panel does not earn a destination, and the profile is already where the author's own account lives.
- **Verified:** `tests/mcp-connector.test.ts` connects, ends the connection, and finds the token still
  inside its hour refused, its refresh token refused, the listing without it and a second delete
  `404`; another user can neither list nor end it. `tests/client/connected-apps.test.tsx` covers the
  panel.
- **Revisit if:** a second user is invited (the listing and the delete already filter by user), or a
  second kind of connected client appears that needs more than one Disconnect.

### [2026-12-03] Client registration is rate limited, and unused clients are pruned

- **Context:** registration at `/api/auth/oauth2/register` is open (decision log 2026-11-17). It takes
  only Claude's callbacks, so a registered client is no step toward a token, but nothing stopped a
  loop of POSTs growing `oauth_clients` without bound, and claude.ai itself registers a new client on
  every connect. Better Auth has a limiter, and `@better-auth/oauth-provider` already gives
  `/oauth2/register` a rule of five a minute, but none of it ran: Better Auth switches the limiter on
  by default only where `NODE_ENV` is `production`, which a Worker never sets, and counts in memory,
  which Worker isolates do not share.
- **Decision:** `createAuth` switches the limiter on with `storage: "database"` (a new `rate_limits`
  table, migration 0039) and counts `/oauth2/register` alone: five an hour per client IP, then `429`
  with `X-Retry-After`. Every other auth path keeps its earlier, uncounted behaviour (`"/**": false`),
  because each counted request is a database write and nothing else had a reason to be counted
  today. The IP is `cf-connecting-ip`, the address Cloudflare saw, which a client cannot set.
- **Rejected:** Cloudflare's Workers rate limiting binding. Its period is 10 or 60 seconds, too short
  for a handful an hour, and its counts are per location and eventually consistent. A Durable Object
  counter would be exact, but is a new binding for what one table row does here.
- **Decision:** each registration that passes the callback check first deletes clients registered
  without a user, more than a day ago, holding no consent and no refresh token
  (`pruneUnusedClients` in `src/server/auth.ts`). That covers a registration nobody allowed and a
  connection the author ended. Pruning on registration rather than on a Cron Trigger needs no
  scheduled handler, runs only when the table is about to grow, and the limit above caps how often.
  It deletes OAuth client rows and, by cascade, nothing a live connection holds; the record is not
  touched, so "nothing is ever deleted" is not affected.
- **Supersedes** one line of the 2026-11-21 entry: an ended connection's client registration no
  longer stays for good. claude.ai registers afresh when it connects again, so nothing reuses it.
- **Verified:** `tests/mcp-connector.test.ts` takes five registrations from one address and refuses
  the sixth with a retry of about an hour, while another address still registers; ten sign-ins from
  one address are not refused, so the limiter's built-in sign-in rule stays off; a day-old unused
  client and a day-old disconnected one are deleted by the next registration, and a connected one and
  a new one are kept.
- **Revisit if:** claude.ai starts reusing its registration across connects (then a disconnected
  client should be kept), registrations arrive from several users behind one address, or another auth
  path needs a limit.

### [2026-12-03] A proposal says when Claude saved it

- **Context:** since #178 Claude writes documents through the MCP server's `save_render`, and the
  proposal it opens looked exactly like one the app generated. `docs/specs/mcp-spike.md` left this as
  "Labelling" under Still open.
- **Decision:** `render_proposals.origin` (`proposal_origin`: `generated` · `mcp`, default
  `generated`, migration 0040) records who wrote the proposal. `openProposal` takes it as a required
  field, so a third writer has to say what it is. A new enum column with a default is additive: the
  Worker before it keeps inserting without naming the column, and migrations run before the deploy.
- **Decision:** the screens say `Saved from Claude` and nothing decides on it. The checks, accept and
  dismiss are the same, which is the point of `save_render` being held to the generator's own checks.
  Wording and placements are in `docs/10` Screen 2, "Saved from Claude".
- **Decision:** `mcp`, not `claude`, as the stored value: it names the path, which is what the row
  can know. The screen names Claude because that is the only client the connector and the local
  server are built for.
- **Decision:** the stored `reason` is worded for the writer. `Regenerated on request` and
  `Generated for the first time` describe the app's run, so an `mcp` proposal stores none there and
  lets the chip speak; a changed record still reads `Written after N new facts entered your record`.
- **Decision:** no backfill. The proposals saved over MCP between #178 and this change read
  `generated`. A guess (`ready` at insert, no token counts) would also catch a 履歴書 proposal, and a
  wrong label is worse than none.
- **Decision:** an accepted version does not carry the origin. A version's `origin` already says
  `accepted` · `restored` · `edited`, and once the author accepts it the document is theirs.
- **Verified:** `tests/mcp.test.ts` saves through `save_render` and finds `origin: "mcp"` on the
  proposal, `pendingProposalOrigin: "mcp"` on `GET /api/renders` and on the dismissed row of the
  history, then generates through the app and finds `generated`. `tests/client/diff-review.test.tsx`
  and `tests/client/overview.test.tsx` cover the note and its absence.
- **Revisit if:** a second MCP client that is not Claude is supported, or the origin should follow a
  version into its history.

### [2026-12-09] The 職務経歴書 is laid out from the record; the model writes text only

- **Context:** the 2026-11-14 review of every render (#177) found the 職務経歴書 unsendable as a
  document: one employer with 20 bullets, a 4–6 page file, no skills matrix, and 事業内容, 資本金 and
  技術スタック copied or listed by the model inside one `experience` section. The English résumé had
  already moved to a record-driven layout (#125); the 職務経歴書 had not. The owner's hand-made
  職務経歴書 reads better mainly for its structure: a skills table, and a short description of each
  job before its outcomes.
- **Decision:** a 職務経歴書 is written as the résumé is, one section per employer keyed
  `employer:<id>`, and one per project filed under an employer keyed `project:<id>`. Each holds one
  paragraph (what the author did there) and the outcome bullets. Header, roles, 事業内容 and
  資本金・従業員数 are printed from the record when the file is built (`assembleJapanese`). Design:
  `docs/specs/shokumu-template.md`.
- **Decision:** 技術スタック is computed at settle time from the technologies of the facts each
  employer's blocks cite: most-cited first, folded by `skillKey`, at most 12, with formats, protocols
  and status codes removed. When the author has curated their skills, only curated skills are
  listed, because a restricted fact can tag a client's own system as a technology. The row is stored
  on the version, so the review, the view and the file agree.
- **Decision:** a per-employer bullet budget, 4–6 / 2–4 / 1–2 by position and age, printed into the
  prompt and enforced in shaping. Over budget keeps the bullets written first. Page caps were
  rejected: tailoring per application decides what is sent, and the owner's own documents run long.
- **Decision:** the skills section prints as a two-column table (label | description) in the
  `.docx`, the PDF and the Markdown. The screen shows it as labelled rows for now.
- **Decision:** the register adds screening rules: no account of the author's own mistakes or
  postmortems (the career stories carry those), one bullet per piece of work, Japanese terms where
  Japanese has them, and no formats or protocols as skills.
- **Decision:** a generation or `save_render` that still returns the v1 `experience` section is
  refused, not repaired. A stored v1 version keeps rendering through the v1 path.
- **Verified:** `tests/shokumu-layout.test.ts` (shaping, budget, 技術スタック, assembly),
  `tests/japanese-download.test.ts` (PDF reading order with the record rows and the table, the Word
  table, Markdown, and a v1 version still downloading). The stored real 職務経歴書, converted to the
  new shape, renders in four pages where it had run to five or six.
- **Revisit if:** the 職務経歴書 becomes tailorable per application (#177 layout item 3), or the
  screen should draw the skills table as a table.

### [2026-12-09] A tailored 職務経歴書 per application, one 職務経歴書 on it until Applied

- **Context:** #177 layout item 3. The 2026-12-09 entry before this one rejected page caps because
  each application gets a tailored copy, which was true only of the résumé and the 履歴書. The
  職務経歴書 is the longest document sent and the one that most needs choosing toward a job.
- **Decision:** `shokumu_keirekisho` joins `TAILORED_KINDS`. A tailored 職務経歴書 is a `renders` row
  with its application's job description and `application_id`, made by
  `POST /api/applications/:id/tailored/shokumu_keirekisho` or the MCP `tailor_document`, as the
  other two are. Titles are `Tailored 職務経歴書 for <company>`; the download name stays the main
  one's, with no company.
- **Decision:** it has a register of its own, `TAILORED_REGISTER.shokumu_keirekisho`: the whole main
  register with a closing part in the register's own section names. Tailoring chooses and orders
  and never adds: every employer keeps its section and its record-printed dates; bullets are chosen
  toward the job inside the same per-employer budget (`shokumuBulletBudget`), never a larger one;
  経歴要約 and 自己PR are written toward the role; a curated skills list keeps its groups and only
  their order follows the job; no skill is claimed because the posting asks for it; the company is
  never named and neither 貴社 nor 御社 is written. The prompt gets a tailoring block of its own
  (`shokumuTailoring`): the posting fenced as data, the confirmed position and requirements, and
  not the company or the 履歴書's two notes, which are for cells a 職務経歴書 does not have.
- **Decision:** nothing in it is a draft. The 履歴書's 志望動機 is drafted because the record cannot
  state a reason for applying; every part of a 職務経歴書 can be written from facts, so it is
  accepted whole, like the résumé.
- **Decision:** before Applied an application sends one 職務経歴書, as it sends one 履歴書
  (2026-10-26, Q3): putting the tailored one on takes the main one off and says so, and ticking the
  main one while the tailored one is on is `409` with `MAIN_SHOKUMU_HELD`. The résumé keeps its
  rule that both may be on. Migration 0041 replaces the two 0037 guard functions in place with one
  covering both kinds, raising `application_one_rirekisho` or `application_one_shokumu` by kind, so
  a Worker reading the old constraint name still reads it for a 履歴書. It is the 履歴書's answer
  applied to the other document a Japanese application sends in a pair. Asked on 2026-12-09
  whether to keep it or allow both, the owner answered "do whatever you think is best"; it is kept,
  because a company sent two different 職務経歴書 for one application is never the intent.
- **Decision:** the company's name written into any section of a tailored 職務経歴書 is an advisory
  that names the section and quotes nothing. An employer of the same name is printed from the
  record, not written, so it does not trip it.
- **Verified:** `tests/tailored-shokumu.test.ts` (making, one per application in both directions
  and against the 履歴書, the trigger, concurrent requests, the freeze on Applied and its download
  name, the refused return to Not applied, the prompt and spec against the main one's, the
  advisory) and `tests/mcp-jobs.test.ts` (`tailor_document` with the new kind). In a browser
  against `track_record_e2e` with invented data: the card makes the document and opens Diff Review
  under its title, accepting it puts it on in place of the main 職務経歴書 whose tick is disabled
  with the reason, and Move to Applied freezes it as sent.
- **Revisit if:** the owner wants a main and a tailored 職務経歴書 on one application at once, or a
  tailored one ever drops an employer or exceeds a budget in a real proposal.

### [2026-12-11] The résumé gets a context line and a Technologies line; the 履歴書 rows lose the industry and gain a school's country

- **Context:** the rest of #177's template items after the 職務経歴書 (2026-12-09). The owner's
  hand-made English CV opens each employer with one sentence on what the company or programme was,
  and closes each role with the technologies used; the generated résumé had bullets alone. The
  screen showed the 職務経歴書's skills table as labelled lines. The 履歴書 inlined the industry
  into the 入社 row, gave a school abroad neither its country nor its type, and printed
  `000-0000-0000` or 「（未入力）」 as readily as a real value.
- **Decision:** an English résumé's `employer:<id>` section may open with one `paragraph`, the
  context line, written by the model from the employer's industry, business description and facts:
  under 25 words, no promotional wording, no outcome, left out when nothing given says what the
  employer does. It is not counted against the bullet budget, and a context line with no bullet
  under it is dropped. A paragraph anywhere but first, or a second one, refuses the generation as a
  wrong block kind always has.
- **Decision:** each employer's section closes on a `row` reading `Technologies: …`, computed at
  settle time (`withResumeTechnologies`) by the same ranking as the 職務経歴書's 技術スタック, now
  shared as `rankStack`: technologies of the cited facts, most-cited first, folded by `skillKey`,
  formats and protocols removed, curated skills only and in their curated spelling when the author
  has curated. It differs in three ways: at most 8 (one line, where the 職務経歴書 has 12), never a
  name in Japanese script (the résumé refuses one), and only employers, not independent projects.
  Stored on the version, so the diff, the view and the file agree; a row the model writes is
  dropped. The line bound and the bullet budget do not apply to it.
- **Decision:** the file prints the context line as a paragraph under the titles and the row as a
  bold-labelled line after the bullets, in the `.docx`, the PDF and the Markdown; the screen shows
  both as lines, as it shows the Skills groups. A stored version written as bullets alone fits the
  new shape unchanged and renders as before. An edit keeps every block's kind, so a bullet cannot
  be edited into the context line or back.
- **Decision:** Skills already sat right after the Summary (`assembleResume`); nothing moved.
- **Decision:** no bullet sub-headings within an employer. The budget is at most five bullets, and
  a heading over one or two bullets costs a line and groups nothing; the hand-made CV uses them for
  a single long programme with eight or more. The context line carries the framing a sub-heading
  would. Revisit if the budget for one employer ever exceeds six.
- **Decision:** a page line may carry `cells: [label, description]`. `japaneseSentPage` sets it on
  the rows of the 職務経歴書's skills table, and the screen draws a run of them as a two-column
  table, label as a row header, each description still a traceable button. A sent copy stored
  before has no cells and reads as lines; its `text` is unchanged.
- **Decision:** the 履歴書 入社 row is `会社名　<職種>として入社`; `industry_ja` is no longer printed
  there. Beside the company it read as part of the name.
- **Decision:** `educations.country_ja` (migration 0042), a school abroad's country in Japanese,
  null for a school in Japan. When set, the 学歴 rows (and the 職務経歴書's 学歴, which prints the
  same rows) lead with it and add the school type from `level` in brackets when the name does not
  already say it: 中学校, 高等学校, 大学, 大学院. A vocational programme abroad is not a 専門学校
  and gets no type. The type is never read from the name, as `level` itself is not (2026-09-06).
- **Decision:** placeholder PII refuses the 履歴書, naming the fields: `428 precondition_failed` at
  generation (`requireProfile`), and `409` with `placeholder: true` wherever its page or file is
  built (`collectRirekishoProfile`), which the view says in place of the page with a link to the
  profile, as it does for a résumé job header the record cannot complete. A filler is a phone of
  one repeated digit, a real prefix with eight zeros after it, or a counted run; a postal code of
  one repeated digit; or text that only says it is missing (未入力, なし, TBD, a row of dashes or
  circles) or contains 未入力. Saving the profile is not refused: a filler is how the form gets saved before the value is to hand, and the document is
  where it does harm. 100-0000 and 090-0000-1234 pass.
- **Not done here:** #177's other 履歴書 items — deriving 「契約期間満了のため退職」 from employment
  type, and 昇進 rows — and the story tables (layout item 8). They were not in this change's scope.
- **Verified:** `tests/resume.test.ts` (shaping, the row's ranking and filters, the cap, curation,
  assembly in every format, an old version, edit bounds and kinds, the shorten kind, the prompt),
  `tests/shokumu-layout.test.ts` (the page's cells), `tests/client/document-page.test.tsx` (the
  table, an old page as lines, tracing inside the table), `tests/rirekisho-rows.test.ts` (country
  and type, the 入社 row), `tests/placeholder-pii.test.ts`, `tests/renders.test.ts` (the refusal at
  generation before the model call, and at the page and download of an accepted version) and
  `tests/client/document-view.test.tsx`. In a browser against `track_record_e2e` with invented
  data: the résumé view with a context line and Technologies line, the 職務経歴書's skills as a
  table with and without tracing, the 履歴書 with a school abroad and an industry-free 入社 row,
  the refusal over a placeholder phone and address, and the Country field on the education form.
- **Revisit if:** a Technologies line runs past one line in a real file, or a context line repeats
  a bullet in a real proposal.

### [2026-12-11] The 履歴書 derives 契約期間満了 and 昇進 rows; the story's closing chapters are tables

- **Context:** the last of #177's template items (2026-12-11 above lists them as not done). The
  履歴書 printed a reason on a 退社 row only when one was stored, so an ended contract read
  「株式会社X　退社」 where the convention is 「契約期間満了のため退職」. A later role at the same
  employer printed nothing, though a 履歴書 dates a promotion as a row of its own. The story's
  anchors and routing chapters, written as rows, printed as paragraphs with the label and values
  run together by ` · `, `｜` or `→`: a wall of text where the reader wants a table.
- **Decision:** an ended `contract` or `dispatch` employment with no `leaving_reason_ja` leaves
  「契約期間満了のため退職」. A stored reason still wins, so a fixed-term job left early says why in
  the author's words. Nothing else is derived, and 一身上の都合 is still never a default: it states a
  voluntary departure. The derived row keeps 退職, as the convention writes it, while a stored
  reason keeps closing in 退社 as before.
- **Decision:** each role after the entry role is a dated 「<title>に昇進」 row between the 入社
  and 退社 rows, `title_ja` first and `shokushu_ja` as the fallback. The record has no column that
  says a role change was a promotion rather than a transfer. A later role is therefore taken as
  one only when its title differs from the one before it. A role with no title, or dated in or
  before the 入社 month or after the employment ended, is left out rather than placed on a guess.
  The employer is not repeated, because the 入社 row above names it.
- **Decision:** a story's anchors and routing rows are split into two cells when the document is
  assembled (`src/render/story-table.ts`), never when it is stored. The first bar (`｜` or `|`)
  divides them. A row with no bar divides at its earliest `→` or colon, and a row with no divider
  is all text in the right cell. The version keeps the text as written, so a story accepted
  before this sets as a table too. Both stories get the table in the `.docx`, the Markdown and the
  page (`cells`, the screen pattern of 2026-12-11), and the Japanese one in the PDF builder too,
  though neither story is offered as a PDF. The routing table's label is a question and gets half
  the width; the anchors label keeps the skills table's column. The register now asks for one
  bar per row, so new rows divide where the writer meant them to.
- **Verified:** `tests/rirekisho-rows.test.ts` (the derived reason by employment type, a stored
  reason winning, 昇進 rows and their exclusions and interleaving), `tests/japanese-download.test.ts`
  (the 昇進 row in a downloaded 履歴書 PDF), `tests/story-table.test.ts` (the split, and the
  table in every format of both stories) and `tests/japanese-pdf.test.ts` (the table in the PDF).
  In a browser against `track_record_e2e` with invented data: the 履歴書 PDF with
  「契約期間満了のため退職」 and 「テックリードに昇進」, both stories' tables on the page with and
  without tracing and on a phone, and the Japanese story's `.docx` opened in Word.
- **Revisit if:** the author records a role change that was not a promotion. That needs a column
  on `roles` saying so, not a guess from titles.

### [2026-12-12] 事業内容 is a line the author confirms, and an uncleared client name is refused in code

- **Context:** the two code items #177 still had open. The laid-out 職務経歴書 printed
  `business_description` as 事業内容, and some stored descriptions read as the author's duties or
  as the company's own marketing. Restricted facts were generalised only because the prompt said
  so, and the review found career stories naming clients the other documents generalised. Nothing
  in the record held a client's name, so nothing could check for one.
- **Decision:** `employers.business_line_ja` (migration 0043) is 事業内容 as the 職務経歴書 prints
  it: one factual line of at most 80 characters, written by the author once. The laid-out
  職務経歴書 prints it and nothing else. With none, it prints no 事業内容 row, and generation, the
  proposal and `save_render` warn about each such employer. `business_description` stays as
  context for the prompts and is no longer printed. A v1 version keeps what its model copied.
  Falling back to the description was rejected: printing it was the defect.
- **Decision:** `projects.client_names` (migration 0043) holds a client's name and its other
  spellings, one per line. While the project's `client_is_named` is false, every such name is
  listed in the prompt as never to be written, and a finished document that writes one is the
  `client_named` defect. It is checked first, in either language, over headings and blocks, so a
  generation is retried once and then refused, and `save_render` is refused, by the same
  `settleContent`. A hand edit that writes one is refused with `422`. Matching folds case and
  width; a Latin name must not run into another Latin letter or digit, so `Kai` is not found in
  `Kaizen`, and a Japanese name matches anywhere. Every project's names count, including projects
  left out of the document, since a fact can name the client of one.
- **Decision:** an employer or project name that itself writes an uncleared client refuses
  generation with `428` before the model call. The name is printed by code, so no retry could fix
  it. The refusal names the kind of record, never the client.
- **Decision:** the names are the author's to enter. The record held none before this, so the
  check does nothing until they are filled in. Inferring client names from facts was rejected: a
  guessed list would refuse good documents and miss real names.
- **Verified:** `tests/client-names.test.ts` (which names count, matching), `tests/renders.test.ts`
  (retry then refuse, the clean retry, a cleared client, the `428` on a project name, the edit
  refusal) and `tests/shokumu-layout.test.ts` (the 事業内容 row from the confirmed line, the
  warnings).
- **Revisit if:** a client's name is also an ordinary word, so the check refuses good documents.

### [2026-12-12] Wrangler moves to 4.173.1, and its log is kept when the browser suite fails

- **Context:** the `ci` job's browser smoke test failed at random on PRs #193, #194 and #195. In
  the middle of a spec, `wrangler dev` printed the telemetry notice, then `✘ [ERROR]` with no
  message, and exited. Every later spec failed with `ECONNREFUSED` on 8788. A re-run of the job
  passed every time, and so did the `push` run of the same commit. The failures had nothing to do
  with the code each PR changed.
- **Cause:** a bug in Wrangler 4.124.0, which we pinned. When the dev proxy's request to the
  Worker fails, the proxy sends the failure to Wrangler as a plain object. Wrangler wraps it in
  `new Error()` with no message, which is the empty `✘ [ERROR]`, and treats it as a fatal dev-server
  error. So one dropped request stops the server. Wrangler 4.129.1
  (cloudflare/workers-sdk#15252) describes the same failure, a request that arrives just as an
  idle internal connection closes, and fixes it. GET and HEAD are retried. Any other failed
  request now fails on its own, logged with its method and URL, and the server keeps running.
  No crash was reproduced locally, so this cause comes from comparing the two Wrangler versions'
  source and changelog, not from a captured log.
- **Decision:** `wrangler` goes from `^4.124.0` to `^4.173.1`, the newest release, rather than
  the minimum 4.129.1, because Wrangler's own crash message suggests the newest. This changes
  `wrangler dev`, the browser suite and `deploy`. It does not change the vitest pool:
  `@cloudflare/vitest-pool-workers` 0.22.0 pins Wrangler 4.124.0 and Miniflare for itself.
- **Decision:** `@cloudflare/workers-types` stays at 5.20260819.1 at the top of the tree. Wrangler
  4.173.1 depends on 5.20261208.1, and npm hoisted that version over ours. The type check then
  fails in `tests/import-cost.test.ts` on the `bytea` column's insert type. The lockfile now nests
  Wrangler's copy under Wrangler. Moving the project's types forward is a separate change.
- **Decision:** the browser step sets `WRANGLER_LOG_PATH` to `$RUNNER_TEMP/wrangler-logs`, and
  the failure artifact includes that folder next to the Playwright report. The console shows a
  Wrangler crash as one line, and the stack and debug lines are only in the log file. If the
  server stops again, the artifact holds them, and nobody has to reproduce a failure that a
  re-run clears. The log holds the e2e placeholders from `tests/e2e/env.ts` and no real
  credential.
- **Verified:** locally with 4.173.1: type check, lint, build, `wrangler deploy --dry-run`, the
  vitest suite, and the Playwright suite against `track_record_e2e`, plus a Wrangler log written
  under a `WRANGLER_LOG_PATH` folder.
- **Revisit if:** the server stops again in CI. Read `wrangler-logs/` in the artifact before
  re-running anything.

### [2026-12-12] A client the author clears is named; the résumé's Technologies lines read the curation

- **Context:** the owner wants well-known clients named, since a client's reputation is evidence.
  The prompt generalised every restricted fact, and almost every fact naming a client had been
  imported Restricted or Private with the name generalised out of its claim. Making the few
  naming facts Public was not enough: the first regeneration still wrote "a client programme".
  The same regeneration showed the résumé's Technologies lines unfiltered (an encoding, generic
  terms, two spellings of one service). `collectRenderInputs` loads the curation only for a render
  whose model writes a skills section, and the résumé's Skills block comes from the record.
- **Decision:** `employers.named_clients` (migration 0044) lists the clients from that job that
  documents may name, as they are to be written. The employer's prompt line carries them, and the
  generalisation rule names its one exception: a client listed there is named wherever the work
  for it is described, including the context line. It is per employer because the record files
  client work under employers and holds no projects.
- **Decision:** `RenderSpec.stackCuration` carries the curation to the résumé's Technologies
  filter without putting it in the prompt. `withResumeTechnologies` reads it first.
- **Verified:** `tests/resume.test.ts` (the prompt line and the exception) and
  `tests/renders.test.ts` (the résumé's inputs carry the curation and the named clients).

### [2026-12-12] A cleared client is named, not merely allowed

- **Context:** with `named_clients` set, the regenerated 職務経歴書 named the client, but the
  résumé's context line still wrote "a client data centre exit". The rule only permitted the name,
  and the model kept its generalising habit.
- **Decision:** the rule and the résumé's context-line instruction now require the name: a cleared
  client is written by the name given wherever its work is described, never "a client" or "an
  automaker", and the context line names the client the work served. The examples use a
  `<client>` placeholder rather than an invented name, which a model could copy into a real
  document.

### [2026-12-12] The back catalogue is in; the Message Batches path and a lower effort are not built

- **Context:** #35, #38 and #39 closed the back-catalogue feature (`06`, 2026-09-28) on the owner's
  import, review and acceptance steps, and #35 owed a measurement deciding the batch path and the
  extraction effort (`03` §12 row 4, `06` 2026-10-16). The owner asked on 2026-12-12 for every
  remaining step to be done for them rather than handed back.
- **Measured** in production, with `npm run measure:import -- --version <id> --url` against each of
  the 14 source document versions, all imported 2026-11-03 at today's setting (adaptive thinking at
  `high`): 997 chunks, none failed and none without recorded usage. Estimated $97.45 at the standard
  price and $48.72 at the Message Batches price. Output tokens are 3,697,700 of it, about $92 — the
  cost is the extraction's writing, not its reading. The largest single document was 270 chunks and
  $26.55; the six short ones were under $0.32 each.
- **Decision:** the Message Batches path is not built. Its saving is $48.72 once, on an import that
  is already done; what is imported from now on is one document at a time, where a batch saves cents
  to a few dollars and adds a 24-hour wait. Row 4 of `03` §12 leaves the register.
- **Decision:** extraction effort stays `high`. Lowering it is the only lever on the output tokens
  that are the cost, and it would trade the quality every render is built from for a saving of the
  same order as the batch path's.
- **State at close:** every document `ready`, no open candidate, every fact accepted by the importer
  (none left on `To re-grade`), flags advisory as decided 2026-10-08. `npm run check:attribution`
  against the accepted proposal of all five renders: clean, 0 findings of every kind.
  `npm run measure` on the English résumé: 15 bullets, mean 215 characters, 47% carrying a number;
  on the 職務経歴書: 18 bullets, mean 89 characters, 72% carrying a number.
- **Decision:** the 履歴書's motivation cell tells its through-line from the current work, with an
  earlier career in another field as a clause near the end — the 職務経歴書's 経歴要約 rule of
  2026-12-11, for the same reason: 職歴 above it ends on the current work. A regenerated draft opened
  on the earlier field and was dismissed. Held by `tests/career-story.test.ts`.
- **Revisit if:** a future import is again many documents at once, or the monthly model spend for
  imports becomes worth a 24-hour wait.

### [2026-12-12] Japanese documents tell finished work in the past tense, and a story names no command or port

- **Context:** #117 asked for the 2026-10-17 evaluation to be rerun on the Japanese downloads once
  the English fixes had landed: layout, the gap warning, word-level diffs and register. It was run
  on 2026-12-12 against the accepted production versions, built by the download's own code path and
  opened in Microsoft Word.
- **Layout:** the 履歴書 is two A4 pages and the 職務経歴書 five, both in Word and in the app's own
  PDF, with no row split and every table aligned. The Japanese story is sixteen pages in Word.
- **The gap warning** fires on generation as it should, and on this record names only the missing
  志望動機, which the main 履歴書 deliberately leaves to the author.
- **Word-level diffs** were not re-read in Diff Review this time: no proposal was generated, so nothing
  went through the diff gate. They stay covered by `tests/` and the 2026-10-18 entry.
- **Register — two defects, both now rules:**
  - About 85 of the story's 420 sentences end 〜ています, many of them narrating work that ended
    (「在籍しています」「この会社を離れています」), and the 職務経歴書's summary says a previous job
    「に従事しています」. `JAPANESE_FROM_A_BILINGUAL_RECORD`, shared by every Japanese register, now
    says finished work is 〜ました and 〜ています is only for what is true now.
  - The story still carries port numbers, command switches, system procedure names and backup
    windows, because the 2026-12-11 rule named only a system the author "inherited or reproduced".
    Both story registers now extend it to any system, keeping a figure that is an outcome.
- **Decision:** the accepted documents were corrected by hand edit (`POST /api/renders/:ref/versions`),
  which appends a version and costs nothing: the 職務経歴書 became v5 (the summary's past job in the
  past tense; one bullet ending in plain form put back to 体言止め), and the Japanese story became v4
  (77 sentences about ended work moved from 〜ています to 〜ました, eight about the present kept).
  The story's command, port and system-name detail went the same way, as v5 and v6: 30 sentences
  rewritten to say what the work established, and three settings dropped from its figures table,
  with every outcome figure kept. Every version is clean on `npm run check:attribution`. A full
  rewrite goes through the Track Record connector, never the app's Generate, which bills the API.
- **Verified:** `tests/career-story.test.ts`.

### [2026-12-12] Two repeated mistakes made impossible: a raw select, and a race answered with a 500

Found by reading this repo's own fixes (agentic-setup's `correct` skill): a class counts once it has
happened twice, and each is fixed at the highest level that holds.

- **A native select without the control height, fixed three times** (dabdfbb, b7000ce, 183e5c6, all
  2026-09-22/23), each by adding `min-h-control` to one hand-written select class, with five such
  class strings still in the client. **Decision:** `Select` in `src/client/components/ui.tsx` is the
  one native select and owns the height (`height="form"`, 36px, or `"inline"`, 28px); all eleven
  selects use it, and `npm run lint` refuses a raw `<select>` elsewhere (`no-raw-select` in
  `scripts/check-design-tokens.mjs`, whose error names `Select`). The look stays each caller's class,
  where its variants already live. **Verified:** the rule fails on `record.tsx` as it was before
  dabdfbb; on the demo record the import panel's selects and the step picker measure 36, 36 and 28px
  before and after, and the import panel's screenshot is byte-identical.
- **Two simultaneous writes answered with a 500, fixed three times** (c9e9f76, 3d47940, #175), each by
  naming one route's unique index with `violatesUnique` after it had answered 500. Twenty-three unique
  indexes exist and six call sites name theirs. **Decision:** `errorResponse` answers any unique
  violation no route named with `409 conflict`, "This changed in another request at the same moment.
  Reload and try again.", and logs the index name (schema, never content) as
  `unhandled_unique_violation`. A route that knows its race still answers better, as #175 did by
  making both requests succeed; this is the floor under the rest. **Rejected:** mapping every
  database error to 409 (a deadlock or a dropped connection is not a conflict). **Verified:**
  `tests/error-response.test.ts`, which fails with the mapping removed; and #175's route as it was
  before that fix, under its own concurrency test, answers `[200, 500]` without this and `[200, 409]`
  with it.
- **Looked at and left:** a failed request not shown on screen (twelve fixes) all landed on
  2026-09-22 with `ReadFailure` and `readFailureText`, and none has recurred, so the structure already
  holds. The Japanese and English render rules are product rules, enforced by the render validators
  and `check:attribution`.

### [2026-12-12] One label for finishing a review, and a found-nothing import says so

- **Context:** the UX audit (#216, #217). Fact Review's two finish buttons are one call
  (`POST /api/imports/:id/finish`, which only counts and returns), but read `Finish review` in the
  header and `Add N facts to record`, `Nothing accepted yet` or `Done` in the footer, sometimes two
  of these at once. "Add N facts to record" promised a commit that does not exist: every accept and
  reject is saved as it is made. And an import that failed with `no_facts_extracted` said both
  "this import stopped before it finished. Press Retry to read the rest." and "No facts could be
  extracted from this document."
- **Decision:** both buttons take their label from `finishLabel()`: `Done` when no fact is open,
  `Finish later` while facts are open or still being found. A failed or empty import has nothing to
  finish: the footer button is left out and the header links `Back to Documents`. The `Next:` line
  of a failed import branches on the error code, as the failure card already did, and Retry is
  labelled for what it does: `Read it again`, `Retry from section N`, or `Retry`.
- **Unchanged:** a failed import still never reads as a finished one. "Nothing was found to review",
  the words of a finished import with no facts, stays its own case, and no failure says to finish.
- **Verified:** `tests/client/fact-review.test.tsx`, and on the verify instance.

### [2026-12-12] A job can be added without reading its posting

- **Context:** #209. Add a job had one way forward, **Read it**, a model call; typing the fields was
  offered only after a reading failed. So every application cost a call, even with the company and
  the position known or no posting text at all.
- **Decision:** **Fill it in yourself** opens the check step without reading. The posting is
  optional on create and stored as `""`, so the column stays `not null`. It can be added once under
  The job, and a pasted one is still never replaced (`docs/07` §9b). A tailored document is refused
  (`428`) while there is none, and its buttons say why, because a tailored document is written
  against the posting and one made without it would be the main document under another name.
- **Verified:** `tests/applications.test.ts`, `tests/application-documents.test.ts`,
  `tests/client/applications.test.tsx`, and on the verify instance.

### [2026-12-12] Delete on the Career timeline asks first

- **Context:** #210. Every Delete on the timeline (a job, role, project, school or certification) and
  every gap explanation's Remove acted on the first click, beside Edit. The server deletes these
  rows outright, and one misclick could leave a job with no role, which stops the English résumé
  being generated.
- **Decision:** confirm first, not undo after. An undo would need the row restored with its id and
  everything that points at it, for a mistake one dialog prevents. `ConfirmDelete` is one modal
  alert dialog for every such delete: it names the row, says what changes, ends `This cannot be
  undone.`, and puts the focus on `Keep it`. A refusal (`409`) is still shown in the card, as before;
  the flash line says what was deleted.
- **Not done:** warning before the attempt that a job or project will be refused. The client would
  have to keep the server's counts in step, which the existing rule (`docs/10` Screen 4) declined.
- **Verified:** `tests/client/record.test.tsx`, and on the verify instance.

### [2026-12-12] An Account screen, with Sign out and Sign out of every device

- **Context:** #215. There was no way to sign out from the app, though `docs/08` §3 chose database
  sessions so that "sign out everywhere, now" would mean now. Connected apps sat at the foot of the
  profile form, under a `Save and continue` that had nothing to do with it.
- **Decision:** `/account`, reached from the sidebar's footer, which keeps its `Personal record`
  label and is named `Account: <name>` for a screen reader. It shows the signed-in email, **Sign out**
  (`POST /api/auth/sign-out`) and **Sign out of every device** (`POST /api/auth/revoke-sessions`,
  asked once, this session included), both Better Auth's own endpoints, so no route is added.
  Connected apps moved here. Signing out clears the client's cache and replaces the page with the
  sign-in screen, so Back cannot show a record read under the ended session.
- **Not done:** a usage view. Whether it is worth building turned on #208 and is #220.
- **Verified:** `tests/sign-out.test.ts` (real sessions, the OIDC fixture), `tests/client/connected-apps.test.tsx`.

### [2026-12-12] The app shows the Claude route, and says what its own Generate costs

- **Context:** #208. The connector (#178–#186) lets Claude write, tailor, capture and read a posting
  on the author's own plan, but the production app showed none of it: `Open in Claude` rendered only
  in a development build, Connected apps said "No app is connected" with no way to connect, and every
  Generate, Regenerate and Make-a-tailored button billed the deployment's key on one press with no word
  of it.
- **Decision:** `Write it in Claude` beside every document action, on Home, a document's page and an
  application, including the three Make-a-tailored buttons (their prompt calls `tailor_document`
  first). With a connector to reach, it opens the prompt to copy and the Claude Desktop link, and is
  the stronger button; the app's own buttons go quiet and say `Uses this app's API credits.` With
  none, it links to Account, where Connected apps now gives the connector address and the claude.ai
  steps (`docs/specs/mcp-spike.md`, Connecting). One line beside the buttons says what they cost, as
  do Read it and Explain this.
- **Kept, not removed:** the in-app Generate. It still works without a connector, and import
  extraction has no Claude path in the app yet. Removing it is a decision for once the connector
  is the only way the author writes.
- **Not verified:** that `claude.ai/new?q=` prefills the web composer; it is undocumented, so only the
  Desktop link is offered and the prompt is there to copy.
- **Verified:** `tests/client/open-in-claude.test.tsx`, `tests/client/connected-apps.test.tsx`,
  `tests/client/overview.test.tsx`, and on the verify instance.

### [2026-12-12] Every model call the app makes is counted, and Account shows the month

- **Context:** #220, decided after #208. Generation can go through Claude on the author's plan, but
  import extraction, the in-app Generate and the Read it and Explain this buttons still bill the
  deployment's key, and nothing in the app said how much. Tokens were stored for imports, proposals
  and flag explanations only; reading a posting, Quick capture and sorting only logged theirs.
- **Decision:** `metered()` wraps the model seam where it is made (each request in `app.ts`, both
  workflows) and writes one `model_calls` row per call. Its table is keyed by `ModelSeam`'s own
  function names, so a new function does not compile until it says how it is counted; a call waits
  for its row before it resolves, so a Worker never ends with it unwritten, and a failed write never
  fails the call. `GET /api/usage` sums the month by kind at the `cost.ts` rates, and Account shows
  it as an estimate, with the Anthropic Console named as the bill.
- **Not done:** the per-button estimate before a call runs. A median per kind means little until
  there are months of rows; the cost line beside the buttons (#208) says what they spend on.
- **Verified:** `tests/usage.test.ts` (every seam function counted, failures swallowed, per user and
  per month), `tests/client/connected-apps.test.tsx`.

### [2026-12-12] One Record: the timeline, each job's achievements in place, and Skills

- **Supersedes** the navigation of #112 (Career record), #113 (Career timeline) and #114 (Skills),
  each of which stands as a screen; not their contents.
- **Context:** #212. One record was three sidebar rows, and no row edited an achievement: an
  imported one was changed inside the import review of its source document, a hand-added one on
  Quick capture, and the Career record said "it cannot be edited here". `Documents` (imported files)
  sat beside Home's `Your career documents` (outputs).
- **Decision:** the sidebar is Home, Record, Imported files, Flagged, Applications. Record (`/record`)
  is the timeline with each job's achievements folded under it and editable in place (words, who
  may read it, whether the source states it, the job, Reject), and Skills as its last section. Edits
  go through the fact endpoints the review cards use; nothing on the server changed.
- **Kept, deliberately:** `/master` as the read-only "one document" view, with its language tabs,
  filters and Markdown download, now reached from Record's header and Home rather than the sidebar;
  and `/skills` as a screen of its own, because Skills works on a phone (#75) and the Record does
  not. The phone menu keeps a Skills row.
- **Not done:** Quick capture adding straight onto the Record. A captured fact appears under its job
  on the next read, which is the same thing a moment later.
- **Verified:** `tests/client/record.test.tsx`, `tests/client/overview.test.tsx`,
  `tests/client/phone-width.test.tsx`, and on the verify instance.

### [2026-12-12] The screens say what a fact's settings mean, not their names

- **Context:** #214. Every fact card printed `ACCEPTED · MEASURED · RESTRICTED`, its controls were
  labelled `Worth` and `Who` over the six enum values, the rail counted "N need promotion", and the
  proposal footer said "Restricted, so check the wording". The values were explained, but the author
  had to learn six terms and a verb to answer whether a fact will appear in a document and how
  carefully it must be worded, and the first depends on both settings at once.
- **Decision:** the domain terms stay in code, the schema, the API, the MCP tools and `docs/`. The
  screens ask `Is it stated in the source?` and `Who may read it?`, with answers in plain words,
  and say one status derived from both. The words live in one module (`fact-words.tsx`), used by
  Fact Review, the Record, Quick capture, Flagged and the career record, and `CONTEXT.md` carries
  the mapping. The proposal footer and the download refusal say the same in their own sentences.
- **Verified:** `tests/client/fact-review.test.tsx`, `tests/client/master-document.test.tsx`,
  `tests/client/record.test.tsx`, and on the verify instance.

### [2026-12-12] A proposal is read as a document first, and its notes say what to fix

- **Context:** #213. A regeneration opened as a side-by-side line diff: the 職務経歴書's took 69
  changes, mostly "no matching line" and "removed", so the author could not read what the new
  document said. The footer stacked about nine notes, four of them the same 事業内容 sentence, with
  the things to fix mixed into reassurance. With #208, Claude's saves land here too.
- **Decision:** the diff endpoint sends the proposed document for every proposal, and the review
  opens on it, as a first version always has, with the counts in one line and `Compare with vN`
  for the split view. The footer splits into `To fix before sending` (warnings, grouped, each with
  the way to its fix) and a folded `For your information`. `businessLineWarnings` names every
  employer in one line.
- **Kept:** the split view itself, the per-change rationale, and every action and its order.
- **Verified:** `tests/client/diff-review.test.tsx`, `tests/renders.test.ts`,
  `tests/shokumu-layout.test.ts`, and on the verify instance.
