/**
 * Screen 6 — Edit a version (`docs/10-screen-specifications.md`, issue #18).
 *
 * The hand-edit route (S16) landed on 2026-09-11 with no surface, and Screen 5
 * deliberately refused to host one. This is the surface it was waiting for: the
 * only place in the app where the author's own sentence enters a render, and
 * the only place a block citing a fact that can no longer be rendered can be
 * edited out.
 *
 * Four rules it holds, all of them from the spec:
 *   - **It always edits the current version.** The route refuses an edit made
 *     against any other, so the screen never asks which one.
 *   - **Citations are removed, never added.** Removal is the way out of a
 *     version citing a fact that has since gone Private; adding is a fact
 *     picker S16 does not ask for, and an empty `factIds` list is legal by
 *     construction. A hand-typed block cites nothing.
 *   - **A block does not move between sections.** Moving it changes which
 *     employer heading it sits under, and so what the document claims about
 *     whose work it was.
 *   - **The saved state is where the route's attribution warnings land.** They
 *     arrive with the `201` and have nowhere else to go — which is the whole
 *     reason this is a screen rather than a textarea on Screen 5.
 *
 * The same editor opens on a waiting draft (`/proposals/$proposalId/edit`,
 * `docs/06` 2026-11-04). Saving there accepts the draft as generated and saves
 * the edit on top of it, so fixing one line of a fresh draft costs no
 * regeneration and the history still shows what the model wrote.
 */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import {
  ApiError,
  failureText,
  useDoc,
  useEditDraft,
  useEditVersion,
  useFactLabels,
  useProposal,
  useProposalContent,
  useStoredVersion,
  useVersionHistory,
  type Doc,
  type EditResult,
  type FactLabel,
} from "../api";
import { Button, Mono, Notice, Panel } from "../components/ui";
import { DownloadButton, WithheldFacts, withheldFacts } from "../components/download-button";
import { ReadFailure } from "../components/read-failure";
import { moved } from "../reorder";
import { sameContent } from "~/render/edit";
import type { Block, BlockKind, RenderContent } from "~/shared/render-content";

export function VersionEditScreen() {
  const { ref } = useParams({ from: "/renders/$ref/edit" });
  const { doc, missing, failure } = useDoc(ref);

  // No sidebar: this is a focused task. There is unsaved work on this screen,
  // and a nav row that discards it on a click is the failure mode.
  return doc ? (
    <VersionEditor doc={doc} />
  ) : (
    <main className="min-h-screen grid place-items-center px-20">
      {failure ? (
        <ReadFailure query={failure} />
      ) : (
        <p className="text-ui text-text-dim">{missing ? "That document was not found." : "Opening the document…"}</p>
      )}
    </main>
  );
}

/* ------------------------------------------------------------------- draft */

/**
 * A block id is a handle on that block's history — the diff addresses blocks by
 * it — so a client never mints one. A block typed here carries a local key the
 * server discards and replaces (`src/render/edit.ts`). The prefix cannot
 * collide with a real id, which is always `blk_<n>`.
 */
let localKeys = 0;
const localKey = () => `draft_${++localKeys}`;

const newBlock = (kind: BlockKind): Block => ({ id: localKey(), kind, text: "", factIds: [] });

/** A section edit, applied to one section and leaving the rest identical. */
function editSection(
  content: RenderContent,
  sectionKey: string,
  change: (blocks: Block[]) => Block[],
): RenderContent {
  return {
    sections: content.sections.map((section) =>
      section.key === sectionKey ? { ...section, blocks: change(section.blocks) } : section,
    ),
  };
}

/**
 * An empty block is dropped rather than sent. The route refuses a block with no
 * text, and refusing an author for a block they added and then thought better
 * of would be a refusal about nothing.
 */
const submittable = (content: RenderContent): RenderContent => ({
  sections: content.sections.map((section) => ({
    ...section,
    blocks: section.blocks.filter((block) => block.text.trim() !== ""),
  })),
});

const isEmpty = (content: RenderContent) =>
  content.sections.every((section) => section.blocks.length === 0);

/* ------------------------------------------------------------------ screen */

/** Screen 6 on the current version: `Save as v<n+1>` appends an `edited` version. */
function VersionEditor({ doc }: { doc: Doc }) {
  const navigate = useNavigate();
  const history = useVersionHistory(doc.ref);
  const currentVersionId = history.data?.currentVersionId ?? null;
  const version = useStoredVersion(doc.ref, currentVersionId);
  const save = useEditVersion(doc.ref);
  const leave = () => void navigate({ to: "/renders/$ref/history", params: { ref: doc.ref } });

  if (history.isPending || (currentVersionId !== null && version.isPending)) return <Reading doc={doc} />;

  // Reaching the editor for a render with no current version is the same
  // nothing Screen 5 reports, and it gets the same sentence.
  const loaded = version.data;
  if (currentVersionId === null || !loaded) return <NotGeneratedYet doc={doc} />;

  return (
    <Editor
      doc={doc}
      loaded={{ key: loaded.id, content: loaded.content }}
      title={`editing v${loaded.versionNo}`}
      note={`Saving creates v${loaded.versionNo + 1}. v${loaded.versionNo} stays readable and downloadable.`}
      saveLabel={`Save as v${loaded.versionNo + 1}`}
      saving={save.isPending}
      save={(content) => save.mutateAsync({ basedOnVersionId: loaded.id, content })}
      onSaved={leave}
      onCancel={leave}
    />
  );
}

export function DraftEditScreen() {
  const { proposalId } = useParams({ from: "/proposals/$proposalId/edit" });
  const proposal = useProposal(proposalId);
  const data = proposal.data;
  return data ? (
    <DraftEditor
      proposalId={proposalId}
      doc={{ ref: data.renderRef, kind: data.renderKind, title: data.title }}
    />
  ) : (
    <main className="min-h-screen grid place-items-center px-20">
      {proposal.isError ? (
        <ReadFailure query={proposal} />
      ) : (
        <p className="text-ui text-text-dim">Opening the draft…</p>
      )}
    </main>
  );
}

/**
 * Screen 6 on a waiting draft (`docs/06`, 2026-11-04). The draft is accepted as
 * it was generated and the edit is saved on top of it as the next version, in
 * one request: what the model wrote stays in the history, and no model is
 * called. Every check accept runs is run, so a draft with a drafted part still
 * to confirm is sent back to the review first.
 */
function DraftEditor({ proposalId, doc }: { proposalId: string; doc: Doc }) {
  const navigate = useNavigate();
  const proposal = useProposal(proposalId).data!;
  // Judged once, as the screen opens. Saving accepts the proposal, and the
  // refreshed read must not swap the saved panel, warnings and all, for
  // "already decided".
  const [editable] = useState(
    proposal.generationStatus === "ready" && proposal.status === "pending" && proposal.drafts.length === 0,
  );
  const read = useProposalContent(proposalId, editable);
  const save = useEditDraft(proposalId, doc.ref);
  const review = () => void navigate({ to: "/proposals/$proposalId", params: { proposalId } });
  const history = () => void navigate({ to: "/renders/$ref/history", params: { ref: doc.ref } });

  if (!editable) return <DraftNotEditable doc={doc} proposalId={proposalId} drafts={proposal.drafts.length} status={proposal.status} />;
  if (!read.data) {
    return read.isError ? (
      <Frame doc={doc} note="">
        <ReadFailure query={read} />
      </Frame>
    ) : (
      <Reading doc={doc} />
    );
  }

  const accepted = proposal.proposedVersionNo;
  return (
    <Editor
      doc={doc}
      loaded={{ key: read.data.id, content: read.data.content }}
      title={`editing the v${accepted} draft`}
      note={`Saving accepts the draft as v${accepted} and saves your edit as v${accepted + 1}. Nothing is saved until then.`}
      saveLabel={`Accept with my edits as v${accepted + 1}`}
      saving={save.isPending}
      save={(content) => save.mutateAsync(content)}
      onSaved={history}
      onCancel={review}
      cancelNote="Nothing has been saved yet. The draft is unchanged and still waiting for you."
    />
  );
}

/* ------------------------------------------------------------------ editor */

/**
 * The editor itself, whatever it was opened on. `loaded` is the document as it
 * was read; `save` is the request that turns the edit into a version.
 */
function Editor({
  doc,
  loaded,
  title,
  note,
  saveLabel,
  saving,
  save,
  onSaved,
  onCancel,
  cancelNote,
}: {
  doc: Doc;
  loaded: { key: string; content: RenderContent };
  title: string;
  note: string;
  saveLabel: string;
  saving: boolean;
  save: (content: RenderContent) => Promise<EditResult>;
  onSaved: () => void;
  onCancel: () => void;
  cancelNote?: string;
}) {
  const [draft, setDraft] = useState<RenderContent | null>(null);
  const labels = useFactLabels();
  // Anything the save threw: a refusal, or a request that never arrived.
  const [refusal, setRefusal] = useState<unknown>(null);
  const [saved, setSaved] = useState<EditResult | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  /** The block whose text should take focus once it exists in the DOM. */
  const [focusBlock, setFocusBlock] = useState<string | null>(null);

  // What was loaded does not change under the editor, so this runs once per
  // document read rather than on every render of the query.
  useEffect(() => {
    setDraft(loaded.content);
  }, [loaded.key]);

  const proposed = draft ? submittable(draft) : null;
  const changed = proposed !== null && !sameContent(proposed, loaded.content);
  const emptied = proposed !== null && isEmpty(proposed);

  const commit = async () => {
    if (!proposed) return;
    setRefusal(null);
    try {
      const result = await save(proposed);
      // No warnings means the work is done and there is nothing to say. The
      // history is where an edit is read back, and the new version is at the
      // top of it marked `Current`.
      if (result.warnings.length === 0) onSaved();
      else setSaved(result);
    } catch (error) {
      setRefusal(error);
    }
  };

  if (saved) {
    return (
      <SavedPanel doc={doc} result={saved} onLeave={onSaved} />
    );
  }

  const withheld = refusal instanceof ApiError ? withheldFacts(refusal) : [];
  const refusedFactIds = new Set(withheld.map((fact) => fact.factId));

  return (
    <Frame
      doc={doc}
      note={note}
      title={title}
      actions={
        <>
          <Button onClick={() => (changed ? setConfirmingCancel(true) : onCancel())}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!changed || emptied || saving}
            disabledReason={
              saving
                ? "Saving…"
                : emptied
                  ? "An edit cannot empty the document."
                  : "Nothing has changed yet."
            }
            onClick={commit}
          >
            {saveLabel}
          </Button>
        </>
      }
    >
      {/* The Screen 5 caveat, for the same reason: without it the screen
          promises a document it does not produce. */}
      {doc.kind === "rirekisho" ? (
        <p className="mb-14 text-smaller text-text-dim">
          Editing changes the summary text only — the education, employment and qualification
          tables always reflect your record as it is now.
        </p>
      ) : null}

      <div className="grid gap-14">
        {draft?.sections.map((section) => (
          <Panel key={section.key}>
            {/* The section KEY is never shown and never editable: it is how the
                builder finds a section, and an author cannot be asked to
                preserve a value they are not shown. */}
            <input
              value={section.heading}
              aria-label="Section heading"
              onChange={(event) =>
                setDraft((current) =>
                  current
                    ? {
                        sections: current.sections.map((s) =>
                          s.key === section.key ? { ...s, heading: event.target.value } : s,
                        ),
                      }
                    : current,
                )
              }
              className="w-full bg-transparent border-0 -ml-4 px-4 py-2 rounded-control text-render-heading font-semibold uppercase tracking-heading text-text-strong outline-none focus:bg-private-mark focus:shadow-ring"
            />

            <ul className="mt-10 grid gap-6">
              {section.blocks.map((block, index) => (
                <BlockRow
                  key={block.id}
                  block={block}
                  labels={labels.data}
                  refused={block.factIds.some((id) => refusedFactIds.has(id))}
                  focus={focusBlock === block.id}
                  onFocused={() => setFocusBlock(null)}
                  canMoveUp={index > 0}
                  canMoveDown={index < section.blocks.length - 1}
                  onText={(text) =>
                    setDraft((current) =>
                      current
                        ? editSection(current, section.key, (blocks) =>
                            blocks.map((b) => (b.id === block.id ? { ...b, text } : b)),
                          )
                        : current,
                    )
                  }
                  onMove={(by) =>
                    setDraft((current) =>
                      current
                        ? editSection(current, section.key, (blocks) => moved(blocks, index, by))
                        : current,
                    )
                  }
                  onDelete={() =>
                    setDraft((current) =>
                      current
                        ? editSection(current, section.key, (blocks) =>
                            blocks.filter((b) => b.id !== block.id),
                          )
                        : current,
                    )
                  }
                  onUncite={(factId) =>
                    setDraft((current) =>
                      current
                        ? editSection(current, section.key, (blocks) =>
                            blocks.map((b) =>
                              b.id === block.id
                                ? { ...b, factIds: b.factIds.filter((f) => f !== factId) }
                                : b,
                            ),
                          )
                        : current,
                    )
                  }
                />
              ))}
            </ul>

            {/* Both builders skip a section with no blocks, so emptying one is
                a legal way to drop it from the output without losing the
                heading. Said where it happens, rather than leaving a heading
                that looks broken. */}
            {section.blocks.length === 0 ? (
              <p className="mt-8 text-smaller text-text-dimmer">
                This section is empty and will not appear in the document.
              </p>
            ) : null}

            <div className="mt-10 flex items-center gap-6">
              {(["paragraph", "bullet"] as const).map((blockKind) => (
                <button
                  key={blockKind}
                  type="button"
                  onClick={() => {
                    const block = newBlock(blockKind);
                    setDraft((current) =>
                      current
                        ? editSection(current, section.key, (blocks) => [...blocks, block])
                        : current,
                    );
                    setFocusBlock(block.id);
                  }}
                  className="text-text-dim px-6 py-4 rounded-chip text-smaller hover:bg-border hover:text-text-secondary"
                >
                  Add {blockKind}
                </button>
              ))}
            </div>
          </Panel>
        ))}
      </div>

      {refusal !== null ? <Refusal error={refusal} withheld={withheld} /> : null}

      {confirmingCancel ? (
        <ConfirmDiscard note={cancelNote} onDiscard={onCancel} onKeepEditing={() => setConfirmingCancel(false)} />
      ) : null}
    </Frame>
  );
}

/* -------------------------------------------------------------------- frame */

function Frame({
  doc,
  note,
  title,
  actions,
  children,
}: {
  doc: Doc;
  note: string;
  title?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="h-header shrink-0 flex items-center gap-12 px-20 bg-surface border-b border-border">
        <h1 className="text-panel font-semibold tracking-snug text-text-strong">
          {doc.title}
          {/* The header waits for the version number rather than rendering v0. */}
          {title ? ` · ${title}` : ""}
        </h1>
        {note ? <span className="text-smaller text-text-dimmer">{note}</span> : null}
        {actions ? <div className="ml-auto flex items-center gap-10">{actions}</div> : null}
      </header>
      <div className="flex-1 overflow-y-auto px-20 py-26">
        <div className="mx-auto w-content max-w-full">{children}</div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------- row */

function BlockRow({
  block,
  refused,
  focus,
  onFocused,
  canMoveUp,
  canMoveDown,
  onText,
  onMove,
  onDelete,
  onUncite,
  labels,
}: {
  block: Block;
  refused: boolean;
  focus: boolean;
  onFocused: () => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onText: (text: string) => void;
  onMove: (by: -1 | 1) => void;
  onDelete: () => void;
  onUncite: (factId: string) => void;
  /** Every fact by id, to name each citation; undefined while it is read. */
  labels: Map<string, FactLabel> | undefined;
}) {
  const text = useRef<HTMLDivElement>(null);
  /** The text as it was when focus entered — what `Escape` restores. */
  const entered = useRef(block.text);

  useEffect(() => {
    if (!focus) return;
    text.current?.focus();
    onFocused();
  }, [focus]);

  return (
    <li
      className={`flex items-start gap-10 px-8 py-6 rounded-control ${
        // Amber is "not usable yet" (`docs/05` §1), which is exactly what a
        // block citing an unrenderable fact is. It is not a generic warning.
        refused ? "bg-generated-mark border border-dashed border-generated-rule" : ""
      }`}
    >
      <div className="min-w-0">
        <div className="flex gap-6">
          {block.kind === "bullet" ? (
            <span className="text-text-dim select-none pt-2" aria-hidden>
              •
            </span>
          ) : null}
          {/* Inline contenteditable, not a boxed input — the fact-claim control
              of `docs/05` §7, at the render body size. Commits on blur. */}
          <div
            ref={text}
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-label={block.kind === "bullet" ? "Bullet text" : "Paragraph text"}
            onFocus={(event) => {
              entered.current = event.currentTarget.textContent ?? "";
            }}
            onKeyDown={(event) => {
              // Every other screen commits on blur with no way back. Here a
              // block is the unit of work and it needs one.
              if (event.key !== "Escape") return;
              event.preventDefault();
              event.currentTarget.textContent = entered.current;
              event.currentTarget.blur();
            }}
            onBlur={(event) => {
              const next = event.currentTarget.textContent?.trim() ?? "";
              if (next !== block.text) onText(next);
            }}
            className="flex-1 min-w-0 max-w-measure min-h-20 -ml-4 px-4 py-2 rounded-control text-render-body text-text-body cursor-text outline-none focus:bg-private-mark focus:shadow-ring"
          >
            {block.text}
          </div>
        </div>

        {/* Citations are shown to be REMOVED. Adding one is a fact picker S16
            does not ask for; a block that cites nothing is legal, and a
            hand-typed sentence is the author's, not a fact's. */}
        {block.factIds.length > 0 ? <Citations factIds={block.factIds} labels={labels} onUncite={onUncite} /> : null}
      </div>

      {/* Absent, not disabled, where it cannot apply: the first block of a
          section has no `Move up`. */}
      <div className="flex items-center gap-2 shrink-0">
        {canMoveUp ? <Bare label="Move up" onClick={() => onMove(-1)} /> : null}
        {canMoveDown ? <Bare label="Move down" onClick={() => onMove(1)} /> : null}
        <Bare label="Delete" onClick={onDelete} />
      </div>
    </li>
  );
}

const Bare = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    className="text-text-dim px-6 py-4 rounded-chip text-smaller hover:bg-border hover:text-text-secondary"
  >
    {label}
  </button>
);

/* ---------------------------------------------------------------- refusals */

/**
 * The server's refusal, stated in place. Every one of them is a dead end with a
 * route out, and none is stated as something to retry.
 *
 * The draft is KEPT in every case the draft can still apply to. Discarding the
 * author's typing in order to report someone else's pending proposal would be
 * the second loss of the same minute.
 */
/** Said beside a citation whose fact will not print, whatever the block says (`docs/04` §3.4). */
function cue(label: FactLabel | undefined): string | null {
  if (!label) return "Not in your record";
  if (label.status === "rejected") return "Rejected";
  if (label.disclosure === "private") return "Private";
  if (label.provenance === "generated") return "Not confirmed";
  if (label.disclosure === "restricted") return "Client unnamed";
  return null;
}

const short = (claim: string) => (claim.length > 80 ? `${claim.slice(0, 79).trimEnd()}…` : claim);

/**
 * A block's citations, named by the claim each cites (issue #211). Folded by
 * default, so the text reads first: a block can cite a dozen facts, and a
 * whole draft hundreds. The id stays in the tooltip, for whoever needs it.
 */
function Citations({
  factIds,
  labels,
  onUncite,
}: {
  factIds: string[];
  labels: Map<string, FactLabel> | undefined;
  onUncite: (factId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const n = factIds.length;
  return (
    <div className="mt-4 ml-2">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((was) => !was)}
        className="text-smaller text-text-dimmer px-4 -ml-4 rounded-chip hover:bg-border hover:text-text-secondary"
      >
        {open ? "Hide" : "Cites"} {n === 1 ? "1 fact" : `${n} facts`}
      </button>
      {open ? (
        <ul id={listId} className="mt-4 grid gap-4">
          {factIds.map((factId) => {
            const label = labels?.get(factId);
            const claim = label ? label.claim : labels ? "A fact no longer in your record" : "Reading the fact…";
            const note = labels ? cue(label) : null;
            return (
              <li key={factId} className="flex items-center gap-6 min-w-0 text-smaller">
                <span className="min-w-0 truncate text-text-dim" title={`${claim} (${factId})`}>
                  {short(claim)}
                </span>
                {note ? <span className="shrink-0 text-text-faint">{note}</span> : null}
                <button
                  type="button"
                  aria-label={`Remove citation: ${short(claim)}`}
                  title="Remove citation"
                  onClick={() => onUncite(factId)}
                  className="shrink-0 text-text-ghost px-4 rounded-chip hover:bg-border hover:text-text-secondary"
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

function Refusal({ error, withheld }: { error: unknown; withheld: { factId: string; problem: string }[] }) {
  const stale =
    error instanceof ApiError &&
    error.code === "conflict" &&
    typeof error.details.currentVersionId === "string";

  return (
    <div className="mt-14">
      <Notice tone={withheld.length > 0 ? "generated" : "neutral"}>
        <span role="alert">{failureText(error)}</span>
        <WithheldFacts facts={withheld} className="" />
        {withheld.length > 0 ? (
          <span className="block mt-4">
            Remove the citation, or delete the block, and save again.
          </span>
        ) : null}
        {stale ? (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="block mt-6 text-accent-link underline hover:text-accent-link-hover"
          >
            Reload and edit again
          </button>
        ) : null}
      </Notice>
    </div>
  );
}

function ConfirmDiscard({
  note = "Nothing has been saved yet. The version you were editing is unchanged either way.",
  onDiscard,
  onKeepEditing,
}: {
  note?: string;
  onDiscard: () => void;
  onKeepEditing: () => void;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onKeepEditing();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onKeepEditing]);

  return (
    <div
      className="fixed inset-0 bg-bg/80 flex items-center justify-center p-20"
      role="dialog"
      aria-modal="true"
      onClick={onKeepEditing}
    >
      <div
        className="bg-surface border border-border rounded-panel p-20 w-content max-w-full flex flex-col gap-14"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="text-ui text-text-secondary">Discard your changes?</p>
        <p className="text-smaller text-text-dimmer">{note}</p>
        <div className="ml-auto flex items-center gap-10">
          <Button onClick={onKeepEditing} autoFocus>
            Keep editing
          </Button>
          <Button variant="ghost" onClick={onDiscard}>
            Discard
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------- saved */

/**
 * Where the route's attribution warnings land, and the reason this is a screen.
 *
 * They are advisory and never refusals — an author restructuring a section by
 * hand may be right where the checker is wrong (`docs/07` §7). The version is
 * already saved and nothing here can undo it: the panel informs, it does not
 * ask.
 */
function SavedPanel({
  doc,
  result,
  onLeave,
}: {
  doc: Doc;
  result: EditResult;
  onLeave: () => void;
}) {
  return (
    <Frame doc={doc} note="" title={`saved as v${result.newVersionNo}`}>
      <Panel heading={`Saved as v${result.newVersionNo}.`}>
        <p className="text-smaller text-text-dim">Worth checking:</p>
        <ul className="mt-8 grid gap-6">
          {result.warnings.map((warning) => (
            <li key={warning} className="text-smaller text-text-secondary">
              {warning}
            </li>
          ))}
        </ul>
        <div className="mt-14 flex items-center gap-10">
          <Mono className="text-text-dimmer">EDITED BY HAND</Mono>
          <div className="ml-auto flex items-center gap-10">
            {/* No `versionId`: the version just saved IS the current one, and
                the server's own default is the control that says so. */}
            <DownloadButton kind={doc.kind} docRef={doc.ref} label={`Download v${result.newVersionNo}`} />
            <Button variant="primary" onClick={onLeave}>
              Back to version history
            </Button>
          </div>
        </div>
      </Panel>
    </Frame>
  );
}

/* ------------------------------------------------------------------ states */

function Reading({ doc }: { doc: Doc }) {
  return (
    <Frame doc={doc} note="">
      <Panel>
        <p className="text-smaller text-text-dim">Reading the document…</p>
      </Panel>
    </Frame>
  );
}

/**
 * A draft that cannot be edited here: one still being written, one already
 * decided, or one with a drafted part the author has not confirmed. Accept
 * refuses the last, so this refuses it too, and says where it is done.
 */
function DraftNotEditable({
  doc,
  proposalId,
  drafts,
  status,
}: {
  doc: Doc;
  proposalId: string;
  drafts: number;
  status: string;
}) {
  const sentence =
    status === "generating"
      ? "This draft is still being written."
      : status === "failed"
        ? "This draft could not be written, so there is nothing to edit."
        : status === "pending" && drafts > 0
          ? `${drafts === 1 ? "One part was" : `${drafts} parts were`} drafted for you and ${drafts === 1 ? "is" : "are"} not confirmed yet. Confirm or edit each on the review first.`
          : "This draft has already been decided. Edit the document from its current version instead.";
  return (
    <Frame doc={doc} note="">
      <Panel>
        <div className="flex items-center gap-12">
          <p className="text-ui text-text-dim">{sentence}</p>
          <div className="ml-auto shrink-0 flex items-center gap-10">
            {status === "accepted" ? (
              <Link to="/renders/$ref/edit" params={{ ref: doc.ref }} className="text-small text-accent-link hover:text-accent-link-hover">
                Edit the current version
              </Link>
            ) : null}
            <Link to="/proposals/$proposalId" params={{ proposalId }} className="text-small text-accent-link hover:text-accent-link-hover">
              Go to the review
            </Link>
          </div>
        </div>
      </Panel>
    </Frame>
  );
}

/**
 * There is nothing to edit. The sentence is Screen 5's, and so is the action:
 * `Generate` lives there, on the screen that reads what generation produced,
 * and a second copy of it here would be a second place to keep it right.
 */
function NotGeneratedYet({ doc }: { doc: Doc }) {
  const navigate = useNavigate();

  return (
    <Frame doc={doc} note="">
      <Panel>
        <div className="flex items-center gap-12">
          <p className="text-ui text-text-dim">This document has not been generated yet.</p>
          <div className="ml-auto shrink-0">
            <Button
              onClick={() => void navigate({ to: "/renders/$ref/history", params: { ref: doc.ref } })}
            >
              Go to version history
            </Button>
          </div>
        </div>
      </Panel>
    </Frame>
  );
}
