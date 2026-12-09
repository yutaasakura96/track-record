# 職務経歴書 template: laid out from the record, the model writes text only

Status: in progress (branch `feat/shokumu-template`). Tracks issue #177, layout items 1, 2 and 4 and
content items 1–4. Tailoring the 職務経歴書 per application (#177 layout item 3) is a follow-up.

## Why

The English résumé moved to a record-driven layout in #125: the model writes the summary and the
bullets, and everything that is data is read from the record when the file is built. The 職務経歴書
did not. Its employer header comes from the record, but the model still writes, as rows inside
one `experience` section:

- 事業内容, 資本金 and 従業員数, by copying them from the prompt;
- the プロジェクト / 技術的成果 / 主な実績 scaffolding;
- the 技術スタック list.

Nothing bounds how many bullets an employer gets. The 2026-11-14 review found 20 bullets for one
five-month role, a 4–6 page document, and no structure a recruiter scans for: a skills matrix and a
short description of each job before its outcomes. The owner's hand-made 職務経歴書 has both and
reads better for it.

## The content shape (v2)

Sections, keyed like the résumé's (`src/render/resume.ts`):

| key | written by | blocks |
| --- | --- | --- |
| `summary` | model | one paragraph, です・ます体 |
| `skills` | model | pairs: `row` label, then one `paragraph` |
| `employer:<id>` | model | optional first `paragraph` (業務内容: what the author did there, 体言止め, about 120 characters), then `bullet`s within the employer's budget; code appends one `row` 技術スタック |
| `project:<id>` | model | one `paragraph` (the project's summary), then `bullet`s. Only projects filed under an employer |
| `certifications`, `education` | record | as before (`withRecordSections`) |
| `self_pr` | model | paragraphs, です・ます体 |

A version whose content still has the single `experience` section (v1) renders as before. No
stored version is rewritten.

### What code does, not the model

- **Employer block**, printed from the record in this order: header (会社名, 雇用形態, period),
  roles line, 事業内容 row, 資本金・従業員数 row (`capitalInJapanese`), then the model's 業務内容
  paragraph, 「主な実績：」, the bullets, each project (プロジェクト：name, its paragraph,
  「技術的成果：」, its bullets), and the 技術スタック row.
- **技術スタック** is computed at settle time from the technologies of the facts the employer's
  and its projects' blocks cite. It is ranked by how many cited facts name each technology, folded
  by `skillKey`, cut to `TECH_STACK_CAP` (12), and stripped of formats and protocols (CSV, JSON,
  MIME, DHCP, HTTP status codes, QR). It is stored on the version with its fact ids, so review,
  view and download agree.
- **Bullet budget** per employer, by position in the newest-first list and age, printed into the
  prompt and enforced in shaping, as the résumé's is: 4–6 for the two most recent employers, 2–4
  for those between, 1–2 for work that ended over eight years ago. Over budget keeps the bullets
  the model put first.
- **Skills** print as a two-column table: label cell | description cell, in the `.docx`, the PDF,
  the screen and the Markdown.

## Register changes

- The experience instructions describe the v2 keys and say nothing about 事業内容, 資本金, rows or
  技術スタック, which are no longer the model's.
- Screening rules (content items 1–4 of #177):
  - one bullet per piece of work, the result first;
  - no account of the author's own mistakes, postmortems or corrections; those belong in the
    career stories;
  - Japanese terms where Japanese has them (エスカレーション, not "escalation");
  - skills name technologies and abilities, never formats or protocols.

## Checks

- `japaneseAdvisories` reads bullets in `employer:` and `project:` sections as it read `experience`.
- `japaneseDefect` is unchanged: it reads every block.
- The attribution check groups by section key for v2.
