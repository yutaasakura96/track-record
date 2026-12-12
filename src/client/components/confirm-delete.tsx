/**
 * Asks before a delete that cannot be undone (issue #210). The Career timeline's
 * rows are deleted outright on the server, so one click beside Edit used to
 * remove a role, a school or a certification for good, with nothing said.
 *
 * Modal, so it reads the same over a roomy row and a cramped one. `Keep it`
 * takes the focus, and Escape or a click outside keeps it too: the safe answer
 * is the easy one.
 */
import { useEffect, useId } from "react";
import { Button } from "./ui";

export function ConfirmDelete({
  question,
  consequence,
  confirmLabel = "Delete it",
  busy,
  failure,
  onConfirm,
  onCancel,
}: {
  /** `Delete the role Staff Engineer, Platform?` */
  question: string;
  /** What changes because of it. `This cannot be undone.` is added after it. */
  consequence: string;
  confirmLabel?: string;
  busy: boolean;
  failure: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const headingId = useId();
  const textId = useId();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 bg-bg/80 flex items-center justify-center p-20"
      onClick={() => (busy ? undefined : onCancel())}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={headingId}
        aria-describedby={textId}
        className="bg-surface border border-border rounded-panel p-20 w-content max-w-full grid gap-10"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id={headingId} className="text-row font-semibold text-text-strong break-words">
          {question}
        </h2>
        <p id={textId} className="text-small text-text-secondary">
          {consequence} This cannot be undone.
        </p>
        {failure ? (
          <p role="alert" className="text-smaller text-removed">
            {failure}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center justify-end gap-8">
          <Button variant="bare" autoFocus onClick={onCancel} disabled={busy} disabledReason="Deleting…">
            Keep it
          </Button>
          <Button variant="secondary" onClick={onConfirm} disabled={busy} disabledReason="Deleting…">
            {busy ? "Deleting…" : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
