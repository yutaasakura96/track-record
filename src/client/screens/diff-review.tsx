/**
 * Screen 2 — Diff Review (`docs/10-screen-specifications.md`).
 *
 * Decide whether a regenerated document replaces the current one. The gate that
 * makes generation safe.
 *
 * Two rules this screen holds:
 *   - **Accept is all-or-nothing.** There is no per-change accept. If a
 *     proposed line is wrong, the fix is the underlying fact. The one
 *     exception is a part drafted for the author, a tailored 履歴書's 志望動機
 *     and 本人希望欄: each is confirmed or edited first (`docs/06`, 2026-10-26).
 *   - **Every change carries a rationale.** A change with no explanation is a
 *     defect, not a tolerable gap.
 */
import { useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import {
  ApiError,
  failureText,
  useDecideProposal,
  useDiff,
  useGenerate,
  useProfilePhotoSrc,
  useProposal,
  type DiffChange,
  type Proposal,
} from "../api";
import { Button, Chip, Dot, Mono } from "../components/ui";
import { DiffPanes } from "../components/diff-view";
import { DocumentBlocks } from "../components/document-blocks";
import { DocumentPage } from "../components/document-page";
import { DraftedParts } from "../components/drafted-parts";
import { DownloadButton } from "../components/download-button";
import { FilledFromRecord } from "../components/document-row";
import { ReadFailure } from "../components/read-failure";
import { RENDER_LANGUAGE } from "~/shared/render-content";
import { useDocumentLanguageStore } from "../stores/document-language";
import { useFlashStore } from "../stores/flash";
import { SAVED_FROM_CLAUDE, savedFromClaude } from "../format";
import type { SentPage } from "~/render/sent-page";

type FirstPreview = { title: string; page: SentPage };

export function DiffReview() {
  const { proposalId } = useParams({ from: "/proposals/$proposalId" });
  const proposal = useProposal(proposalId);
  const ready = proposal.data?.generationStatus === "ready";
  const diff = useDiff(proposalId, ready);
  const changes = useMemo(() => diff.data?.changes ?? [], [diff.data]);

  if (!proposal.data) {
    return <div className="min-h-screen grid place-items-center text-small text-text-dim">Loading the proposal…</div>;
  }

  return (
    <div className="h-screen flex flex-col">
      <Header proposal={proposal.data} />
      {proposal.data.generationStatus === "generating" ? (
        <Generating proposal={proposal.data} />
      ) : proposal.data.generationStatus === "failed" ? (
        <Failed proposal={proposal.data} />
      ) : proposal.data.status !== "pending" ? (
        <Decided proposal={proposal.data} />
      ) : proposal.data.unchanged ? (
        <Unchanged proposal={proposal.data} />
      ) : (
        <Review proposalId={proposalId} proposal={proposal.data} changes={changes} preview={diff.data ? (diff.data.preview ?? null) : undefined} diffFailure={diff.isError ? <ReadFailure query={diff} /> : null} additions={diff.data?.additions ?? 0} removals={diff.data?.removals ?? 0} />
      )}
    </div>
  );
}

/**
 * Where a review returns to. A tailored document is made from its application
 * and its review goes back there (`docs/10` Screen 14); every other document
 * goes back to Home.
 */
function useLeave(proposal: Pick<Proposal, "applicationId">) {
  const navigate = useNavigate();
  const { applicationId } = proposal;
  return () =>
    applicationId
      ? navigate({ to: "/applications/$applicationId", params: { applicationId } })
      : navigate({ to: "/" });
}

const backLabel = (proposal: Pick<Proposal, "applicationId">) =>
  proposal.applicationId ? "Back to the application" : "Back to your record";

function Header({ proposal }: { proposal: Proposal }) {
  // Only a proposal there is something to decide on has a version it proposes
  // and a reason it was generated; a failed or no-op one proposes nothing.
  const noOp = proposal.status === "pending" && proposal.unchanged;
  const proposesVersion =
    proposal.generationStatus === "generating" ||
    (proposal.generationStatus === "ready" && (proposal.status === "accepted" || (proposal.status === "pending" && !proposal.unchanged)));
  const showsReason = proposal.generationStatus !== "failed" && !noOp;
  return (
    <header className="h-header shrink-0 flex items-center gap-10 px-20 bg-surface border-b border-border">
      {/* This screen has no sidebar, so the way out is here: back to where the
          review was opened from, as Back and the buttons below go. */}
      {proposal.applicationId ? (
        <Link
          to="/applications/$applicationId"
          params={{ applicationId: proposal.applicationId }}
          className="text-panel font-semibold tracking-snug text-text-strong hover:text-text-bright"
        >
          Application
        </Link>
      ) : (
        <Link to="/" className="text-panel font-semibold tracking-snug text-text-strong hover:text-text-bright">
          Home
        </Link>
      )}
      <span className="text-text-faint">/</span>
      {/* The proposal's own kind. This said "Résumé (English)" while only one
          render could generate, and would have put that title over a 履歴書. */}
      <span className="text-panel font-semibold tracking-snug text-text-strong">
        {proposal.title}
      </span>
      {proposesVersion ? (
        <Chip className="ml-4">
          {proposal.status === "accepted" ? `v${proposal.proposedVersionNo}` : `proposed v${proposal.proposedVersionNo}`}
        </Chip>
      ) : null}
      {/* Who wrote it, on every state of the review: the checks are the same
          either way, but the author should know whose draft they are judging. */}
      {savedFromClaude(proposal.origin) ? (
        <Chip className="ml-4">{SAVED_FROM_CLAUDE}</Chip>
      ) : null}
      <div className="ml-auto flex items-center gap-10">
        {proposal.reason && showsReason ? (
          <span className="text-smaller text-text-dimmer">{proposal.reason}</span>
        ) : null}
        {/* Specced in this header since `docs/10` Screen 2 and only now
            navigable: the screen it points at exists (Screen 5). */}
        <Link
          to="/renders/$ref/history"
          params={{ ref: proposal.renderRef }}
          className="border border-border-strong text-text-muted px-10 py-6 rounded-control text-smaller font-medium hover:bg-hover hover:text-text-secondary"
        >
          Version history
        </Link>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ states */

/**
 * The current version stays fully readable throughout — never a blank screen.
 *
 * On a FIRST generation there is no current version to reassure anyone about:
 * `basedOnVersionNo` is null, the header reads v0, and promising a download that
 * does not exist is worst at the one moment the author knows least about what
 * the application is doing (issue #12).
 */
const Generating = ({ proposal }: { proposal: Proposal }) => (
  <main className="flex-1 grid place-items-center px-20">
    <p className="text-ui text-text-dim">
      {proposal.basedOnVersionNo === null
        ? "Writing the first version. Nothing is saved until you accept it."
        : "Writing the proposed version. Your current version is untouched and still downloadable."}
    </p>
  </main>
);

/**
 * The same first-generation branch `Generating` carries (issue #12), for the
 * same reason and on the same discriminator — filed separately as #13 because
 * it was outside that issue's scope. On a first generation there is no current
 * version: "unchanged and still readable" reassures the reader about a document
 * that does not exist, and **Download the current version** offers an accepted
 * version that was never created. A failure screen is the worst place to
 * describe a state the author does not have.
 *
 * Both actions dismiss the failed proposal. It holds no document and nothing
 * reads it, but left alone it would stay `pending` forever. **Back** dismisses
 * as Unchanged's does. **Try again** generates first and dismisses after, so a
 * retry that cannot start leaves the screen as it was.
 */
function Failed({ proposal }: { proposal: Proposal }) {
  const navigate = useNavigate();
  const leave = useLeave(proposal);
  const generate = useGenerate();
  const { dismiss } = useDecideProposal(proposal.id);
  const [failure, setFailure] = useState<string | null>(null);
  const first = proposal.basedOnVersionNo === null;
  const busy = generate.isPending || dismiss.isPending;
  return (
    <main className="flex-1 grid place-items-center px-20">
      <div className="w-measure max-w-full text-center">
        <p className="text-row font-medium text-text-strong">This document could not be generated.</p>
        <p className="mt-8 text-ui text-text-dim">
          {proposal.error?.message}{" "}
          {first
            ? "Nothing was saved, and your record is unchanged."
            : "Your current version is unchanged and still readable."}
        </p>
        {failure ? (
          <p role="alert" className="mt-12 text-small text-text-secondary">
            {failure}
          </p>
        ) : null}
        <div className="mt-20 flex items-center justify-center gap-10">
          {first ? null : (
            <DownloadButton
              kind={proposal.renderKind}
              docRef={proposal.renderRef}
              label="Download the current version"
              className="border border-border-strong text-text-secondary px-14 py-8 rounded-control text-micro font-medium hover:bg-hover"
            />
          )}
          <Button
            disabled={busy}
            disabledReason={busy ? "Working…" : undefined}
            onClick={async () => {
              await dismiss.mutateAsync().catch(() => undefined);
              await leave();
            }}
          >
            {backLabel(proposal)}
          </Button>
          <Button
            variant="primary"
            disabled={busy}
            disabledReason={busy ? "Working…" : undefined}
            onClick={async () => {
              setFailure(null);
              let created: { proposalId: string };
              try {
                created = await generate.mutateAsync(proposal.renderRef);
              } catch (error) {
                setFailure(error instanceof ApiError ? error.message : "Generation could not be started.");
                return;
              }
              await dismiss.mutateAsync().catch(() => undefined);
              await navigate({ to: "/proposals/$proposalId", params: { proposalId: created.proposalId } });
            }}
          >
            Try again
          </Button>
        </div>
      </div>
    </main>
  );
}

function Unchanged({ proposal }: { proposal: Proposal }) {
  const { dismiss } = useDecideProposal(proposal.id);
  const leave = useLeave(proposal);
  const [failure, setFailure] = useState<string | null>(null);
  return (
    <main className="flex-1 grid place-items-center px-20">
      <div className="w-measure max-w-full text-center">
        <p className="text-row font-medium text-text-strong">Already up to date with your record.</p>
        <p className="mt-8 text-ui text-text-dim">
          Regenerating produced the same document. There is nothing to review.
        </p>
        {failure ? (
          <p role="alert" className="mt-12 text-small text-text-secondary">
            {failure}
          </p>
        ) : null}
        <div className="mt-20">
          <Button
            variant="primary"
            onClick={async () => {
              setFailure(null);
              try {
                await dismiss.mutateAsync();
              } catch (error) {
                setFailure(failureText(error));
                return;
              }
              await leave();
            }}
          >
            {backLabel(proposal)}
          </Button>
        </div>
      </div>
    </main>
  );
}

function Decided({ proposal }: { proposal: Proposal }) {
  const leave = useLeave(proposal);
  const accepted = proposal.status === "accepted";
  return (
    <main className="flex-1 grid place-items-center px-20">
      <div className="w-measure max-w-full text-center">
        <p className="flex items-center justify-center gap-8 text-row font-medium text-text-strong">
          <Dot tone={accepted ? "measured" : "muted"} />
          {accepted
            ? `Proposal accepted — saved as v${proposal.proposedVersionNo}`
            : proposal.basedOnVersionNo === null
              ? "Draft discarded — nothing was saved"
              : `Proposal dismissed — it was written against v${proposal.basedOnVersionNo}`}
        </p>
        <p className="mt-8 text-ui text-text-dim">
          {accepted
            ? "Every earlier version is retained."
            : "Nothing was saved from it. The dismissed proposal is retained."}
        </p>
        <div className="mt-20">
          <Button variant="primary" onClick={() => void leave()}>
            {backLabel(proposal)}
          </Button>
        </div>
      </div>
    </main>
  );
}

/* ------------------------------------------------------------------ review */

function Review({
  proposalId,
  proposal,
  changes,
  preview,
  diffFailure,
  additions,
  removals,
}: {
  proposalId: string;
  proposal: Proposal;
  changes: DiffChange[];
  /** The proposed document itself, sent only for a first version. Undefined until the read answers. */
  preview: FirstPreview | null | undefined;
  diffFailure: ReactNode;
  additions: number;
  removals: number;
}) {
  const { accept, dismiss } = useDecideProposal(proposalId);
  const leave = useLeave(proposal);
  const navigate = useNavigate();
  const setLanguage = useDocumentLanguageStore((state) => state.setLanguage);
  const flash = useFlashStore((state) => state.show);
  // A refused decision used to reject into nothing: the buttons stayed, no
  // message appeared, and the author could not tell whether it had landed.
  const [failure, setFailure] = useState<string | null>(null);
  const decide = async (decision: typeof accept | typeof dismiss, accepting = false) => {
    setFailure(null);
    try {
      await decision.mutateAsync();
    } catch (error) {
      setFailure(failureText(error));
      return;
    }
    if (accepting) {
      // Home remembers which language's tab was open last, and the document
      // just saved may be on the other one: it opens on its own.
      setLanguage(RENDER_LANGUAGE[proposal.renderKind]);
      flash(`Saved as v${proposal.proposedVersionNo} of your ${proposal.title}.`);
    }
    await leave();
  };

  // A first version has no current one to compare with: two columns against
  // nothing is a wall of "no matching line" boxes, so the document is shown.
  const first = proposal.basedOnVersionNo === null;
  const drafted = proposal.drafts.length > 0;
  // A regeneration opens on the document it proposes, as a first version does
  // (#213): read as a line diff, a whole rewrite is mostly "no matching line".
  // The diff is one press away.
  const [comparing, setComparing] = useState(false);

  return (
    <>
      {first ? (
        <FirstVersion proposal={proposal} preview={preview} diffFailure={diffFailure} />
      ) : !comparing && preview !== null ? (
        <FirstVersion
          proposal={proposal}
          preview={preview}
          diffFailure={diffFailure}
          strip={
            <>
              <span>
                Changes from v{proposal.basedOnVersionNo}: {additions} {additions === 1 ? "line" : "lines"} added,{" "}
                {removals} removed. This is v{proposal.proposedVersionNo} as it would read.
              </span>
              <Button variant="ghost" className="ml-auto" onClick={() => setComparing(true)}>
                Compare with v{proposal.basedOnVersionNo}
              </Button>
            </>
          }
        />
      ) : (
        <>
          {diffFailure ? <div className="px-20 py-8">{diffFailure}</div> : null}
          <p className="h-strip shrink-0 flex items-center gap-10 px-20 border-b border-border-subtle text-small text-text-secondary">
            <span>Each change from v{proposal.basedOnVersionNo}, side by side.</span>
            <Button variant="ghost" className="ml-auto" onClick={() => setComparing(false)}>
              Read v{proposal.proposedVersionNo} as a document
            </Button>
          </p>
          <DiffPanes
            guide="Left is your document as it stands. Right is what it would become. Read the highlighted changes, then keep the current version or accept the proposed one."
            before={{
              title: "Current",
              badge: <Mono className="text-text-dimmer">v{proposal.basedOnVersionNo}</Mono>,
            }}
            after={{
              title: "Proposed",
              badge: <Chip className="text-accent-text">v{proposal.proposedVersionNo} draft</Chip>,
            }}
            changes={changes}
            additions={additions}
            removals={removals}
          />
        </>
      )}

      <DraftedParts proposalId={proposalId} drafts={proposal.drafts} />

      <footer className="shrink-0 flex items-center gap-14 px-20 py-14 bg-surface border-t border-border">
        <div className="min-w-0">
          {failure ? (
            <p role="alert" className="text-smaller text-removed">
              {failure}
            </p>
          ) : null}
          <p className="text-smaller text-text-secondary">
            {first
              ? `Accepting saves this as v${proposal.proposedVersionNo} of your ${proposal.title}.`
              : `Accepting replaces your ${proposal.title} with v${proposal.proposedVersionNo}.`}
          </p>
          {/* What the author should fix before sending, apart from what is
              only worth knowing (#213). Advisories never block review. */}
          {proposal.warnings.length > 0 ? (
            <section aria-label="To fix before sending" className="mt-4">
              <p className="text-smaller font-medium text-text-strong">To fix before sending</p>
              <ul className="grid gap-2">
                {proposal.warnings.map((warning) => (
                  <li key={warning} className="text-smaller text-text-secondary">
                    {warning}
                    {/on the Record\.$/.test(warning) ? (
                      <>
                        {" "}
                        <Link to="/record" className="text-accent-link">
                          Open the Record
                        </Link>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <details className="mt-4">
            <summary className="cursor-pointer text-smaller text-text-dimmer">For your information</summary>
            <p className="text-smaller text-text-dimmer">
              {first
                ? "Nothing is saved until you accept it."
                : `v${proposal.basedOnVersionNo} and every earlier version stay restorable.`}
              {proposal.withheld.privateFactCount > 0
                ? ` ${proposal.withheld.privateFactCount} private fact${proposal.withheld.privateFactCount === 1 ? "" : "s"} in your record ${proposal.withheld.privateFactCount === 1 ? "was" : "were"} not used.`
                : ""}
              {proposal.withheld.generatedFactCount > 0
                ? ` ${proposal.withheld.generatedFactCount} fact${proposal.withheld.generatedFactCount === 1 ? "" : "s"} the source does not state ${proposal.withheld.generatedFactCount === 1 ? "was" : "were"} left out until you confirm ${proposal.withheld.generatedFactCount === 1 ? "it" : "them"}.`
                : ""}
            </p>
            {/* A line that is wrong only in a name, a date or the photo is not
                the generated text, and regenerating would not fix it. */}
            <FilledFromRecord kind={proposal.renderKind} compact />
          </details>
        </div>
        <div className="ml-auto flex items-center gap-10">
          {/* There is no current version to keep on a first one; the draft is what is let go. */}
          <Button onClick={() => void decide(dismiss)}>
            {first ? "Discard draft" : "Keep current version"}
          </Button>
          {/* Fixing one line by hand, rather than paying for a regeneration
              (`docs/06`, 2026-11-04). Held while drafts wait, as Accept is. */}
          <Button
            onClick={() => void navigate({ to: "/proposals/$proposalId/edit", params: { proposalId } })}
            disabled={drafted}
            disabledReason={drafted ? "Confirm or edit each drafted part first." : undefined}
          >
            Edit draft
          </Button>
          <Button
            variant="primary"
            onClick={() => void decide(accept, true)}
            disabled={(first && !preview) || drafted}
            disabledReason={
              drafted
                ? "Confirm or edit each drafted part first."
                : first && !preview
                  ? "Read the proposed document before accepting it."
                  : undefined
            }
          >
            {first ? `Accept as v${proposal.proposedVersionNo}` : "Accept proposed version"}
          </Button>
        </div>
      </footer>
    </>
  );
}

/**
 * The first version of a document, read as a document (#105). The sections and
 * their headings are shown as the author would read them; there is nothing to
 * mark and no per-line rationale to select.
 */
function FirstVersion({
  proposal,
  preview,
  diffFailure,
  strip,
}: {
  proposal: Proposal;
  preview: FirstPreview | null | undefined;
  diffFailure: ReactNode;
  /** What the strip over the document says; a first version's own words when left out. */
  strip?: ReactNode;
}) {
  const japanese = RENDER_LANGUAGE[proposal.renderKind] === "ja";
  const photo = useProfilePhotoSrc();
  return (
    <main className="flex-1 min-h-0 overflow-y-auto">
      <p className="h-strip flex items-center gap-10 px-20 border-b border-border-subtle text-small text-text-secondary">
        {strip ?? <>This is the first version of your {proposal.title}. Read it through, then accept it or discard it.</>}
      </p>
      {preview?.page.sheet || preview?.page.title === null ? (
        <DocumentPage page={preview.page} language={RENDER_LANGUAGE[proposal.renderKind]} photo={photo} />
      ) : preview ? (
        <article
          lang={japanese ? "ja" : "en"}
          className={`paper mx-auto w-measure max-w-full px-20 py-32 ${japanese ? "tracking-ja" : ""}`}
        >
          <h1 className="text-render-heading font-semibold text-text-strong">{preview.title}</h1>
          {preview.page.stamp ? <p className="mt-8 text-render-body text-text-body">{preview.page.stamp}</p> : null}
          {preview.page.name ? <p className="mt-8 text-render-body font-semibold text-text-body">{preview.page.name}</p> : null}
          {preview.page.contact.map((line) => <p key={line} className="text-render-body text-text-body whitespace-pre-line">{line}</p>)}
          {preview.page.sections.map((section, index) => (
            <section key={index}>
              <h3 className="mt-20 mb-8 text-render-heading font-semibold uppercase tracking-heading text-text-dim">
                {section.heading}
              </h3>
              <DocumentBlocks blocks={section.blocks} />
            </section>
          ))}
        </article>
      ) : diffFailure ? (
        <div className="px-20 py-32">{diffFailure}</div>
      ) : (
        <p className="px-20 py-32 text-small text-text-dim">Loading the document…</p>
      )}
    </main>
  );
}
