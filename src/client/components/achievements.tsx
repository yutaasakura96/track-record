/**
 * A job's achievements, on the Record, editable where they are read
 * (issue #212).
 *
 * Before this an achievement was changed somewhere else, by where it came from:
 * an imported one inside the import review of its source document, a hand-added
 * one on Quick capture. The Career record listed them all and said "it cannot
 * be edited here". Now each job on the Record lists its own, folded, and each
 * opens in place: its words, who may read it, whether the source states it,
 * the job it belongs to, or Reject. The source passage stays one click away.
 *
 * Read from the career record's own query, so the two can never disagree, and
 * every write refreshes both.
 */
import { useId, useState } from "react";
import { Link } from "@tanstack/react-router";
import { failureText, useFactAction, useMasterDocument, type Employer } from "../api";
import { useDocumentLanguageStore } from "../stores/document-language";
import type { MasterDocument, MasterFact } from "~/shared/master-document";
import { Button, Select } from "./ui";
import { FACT_STATUS, factStatus, PROVENANCE_CHOICES, DISCLOSURE_CHOICES } from "./fact-words";

const QUIET_BUTTON = "text-smaller text-accent-link hover:text-accent-link-hover px-4 -ml-4 rounded-chip";
/** The look of a control here; `Select` owns a select's height (`docs/06`, 2026-12-12, #221). */
const SELECT_BOX = "bg-surface-raised border border-border-control rounded-control px-10 py-6 text-small text-text-strong outline-none focus:shadow-ring";
const TEXTAREA = "min-h-control bg-surface-raised border border-border-control rounded-control px-10 py-6 text-small text-text-strong outline-none focus:shadow-ring";

/** Every achievement filed under a job, project by project, as the career record groups them. */
function factsOf(doc: MasterDocument, employerId: string | null): { project: string | null; facts: MasterFact[] }[] {
  if (employerId === null) {
    return [
      { project: null, facts: doc.independent.facts },
      ...doc.independent.projects.map((project) => ({ project: project.name, facts: project.facts })),
    ].filter((group) => group.facts.length > 0);
  }
  const employer = doc.employers.find((e) => e.id === employerId);
  if (!employer) return [];
  return [
    { project: null, facts: employer.facts },
    ...employer.projects.map((project) => ({ project: project.name, facts: project.facts })),
  ].filter((group) => group.facts.length > 0);
}

export function Achievements({
  employerId,
  employers,
  heading = "Achievements",
}: {
  /** `null` for the work under no job. */
  employerId: string | null;
  employers: Employer[];
  heading?: string;
}) {
  const language = useDocumentLanguageStore((state) => state.language);
  const master = useMasterDocument(language);
  const [open, setOpen] = useState(false);
  const listId = useId();
  if (!master.data) return null;
  const groups = factsOf(master.data, employerId);
  const n = groups.reduce((sum, group) => sum + group.facts.length, 0);
  if (n === 0) return null;

  return (
    <div className="grid gap-6">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((was) => !was)}
        className={`justify-self-start ${QUIET_BUTTON}`}
      >
        {open ? `Hide the ${n} ${heading.toLowerCase()}` : `${heading}: ${n}`}
      </button>
      {open ? (
        <div id={listId} className="grid gap-10">
          {groups.map((group) => (
            <div key={group.project ?? "-"}>
              {group.project ? <p className="text-smaller text-text-dimmer">{group.project}</p> : null}
              <ul>
                {group.facts.map((fact) => (
                  <AchievementRow key={fact.id} fact={fact} employerId={employerId} employers={employers} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function AchievementRow({
  fact,
  employerId,
  employers,
}: {
  fact: MasterFact;
  employerId: string | null;
  employers: Employer[];
}) {
  const [editing, setEditing] = useState(false);
  const status = factStatus(fact);
  return (
    <li className="py-6 border-b border-border-inner last:border-b-0 grid gap-6">
      <div className="flex items-baseline gap-8">
        <span className={`flex-1 min-w-0 text-small ${status === "public" || status === "restricted" ? "text-text-strong" : "text-text-dim"}`}>
          {fact.claim}
        </span>
        {status === "public" ? null : (
          <span className="shrink-0 text-smaller text-text-dimmer">{FACT_STATUS[status]}</span>
        )}
        {editing ? null : (
          <button type="button" aria-label={`Edit: ${fact.claim}`} onClick={() => setEditing(true)} className={`shrink-0 ${QUIET_BUTTON}`}>
            Edit
          </button>
        )}
      </div>
      {editing ? (
        <AchievementForm fact={fact} employerId={employerId} employers={employers} onDone={() => setEditing(false)} />
      ) : null}
    </li>
  );
}

function AchievementForm({
  fact,
  employerId,
  employers,
  onDone,
}: {
  fact: MasterFact;
  employerId: string | null;
  employers: Employer[];
  onDone: () => void;
}) {
  const { patch, regrade, resolve } = useFactAction("");
  const [claim, setClaim] = useState(fact.claim);
  const [disclosure, setDisclosure] = useState(fact.disclosure);
  const [provenance, setProvenance] = useState(fact.provenance);
  const [employer, setEmployer] = useState(employerId ?? "");
  const [failure, setFailure] = useState<string | null>(null);
  const busy = patch.isPending || regrade.isPending || resolve.isPending;
  const ids = { claim: useId(), who: useId(), source: useId(), job: useId() };

  const save = async () => {
    setFailure(null);
    try {
      const body: Parameters<typeof patch.mutateAsync>[0]["body"] = {};
      if (claim.trim() !== fact.claim) body.claim = claim.trim();
      if (disclosure !== fact.disclosure) body.disclosure = disclosure;
      if (employer !== (employerId ?? "")) body.employerId = employer === "" ? null : employer;
      if (Object.keys(body).length > 0) await patch.mutateAsync({ id: fact.id, body });
      if (provenance !== fact.provenance) await regrade.mutateAsync({ id: fact.id, provenance });
      onDone();
    } catch (error) {
      setFailure(failureText(error));
    }
  };

  const reject = async () => {
    setFailure(null);
    try {
      await resolve.mutateAsync({ id: fact.id, action: "reject" });
      onDone();
    } catch (error) {
      setFailure(failureText(error));
    }
  };

  return (
    <div className="grid gap-8 bg-surface-raised border border-border-control rounded-control px-12 py-10">
      <label htmlFor={ids.claim} className="text-smaller text-text-secondary">
        What you did
      </label>
      <textarea
        id={ids.claim}
        value={claim}
        rows={2}
        onChange={(event) => setClaim(event.target.value)}
        className={`${TEXTAREA} resize-y`}
      />
      <div className="flex flex-wrap items-end gap-12">
        <label className="grid gap-4 text-smaller text-text-secondary" htmlFor={ids.who}>
          Who may read it
          <Select height="inline" id={ids.who} value={disclosure} onChange={(event) => setDisclosure(event.target.value as MasterFact["disclosure"])} className={SELECT_BOX}>
            {DISCLOSURE_CHOICES.map((choice) => (
              <option key={choice.value} value={choice.value}>
                {choice.label}
              </option>
            ))}
          </Select>
        </label>
        <label className="grid gap-4 text-smaller text-text-secondary" htmlFor={ids.source}>
          Is it stated in the source?
          <Select
            height="inline"
            id={ids.source}
            value={provenance}
            onChange={(event) => setProvenance(event.target.value as MasterFact["provenance"])}
            className={SELECT_BOX}
          >
            {PROVENANCE_CHOICES.filter((choice) => fact.source || choice.value !== "measured").map((choice) => (
              <option key={choice.value} value={choice.value}>
                {choice.label}
              </option>
            ))}
          </Select>
        </label>
        <label className="grid gap-4 text-smaller text-text-secondary" htmlFor={ids.job}>
          Job
          <Select height="inline" id={ids.job} value={employer} onChange={(event) => setEmployer(event.target.value)} className={SELECT_BOX}>
            <option value="">No job</option>
            {employers.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nameLatin ?? e.nameJa}
              </option>
            ))}
          </Select>
        </label>
      </div>
      {failure ? (
        <p role="alert" className="text-smaller text-removed">
          {failure}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-8">
        {fact.source ? (
          <Link
            to="/imports/$importId"
            params={{ importId: fact.source.importId }}
            search={{ fact: fact.id }}
            className="text-smaller text-accent-link"
          >
            See it in {fact.source.filename}
          </Link>
        ) : (
          <span className="text-smaller text-text-dimmer">Added by hand</span>
        )}
        <span className="ml-auto flex items-center gap-8">
          <Button variant="bare" onClick={() => void reject()} disabled={busy} disabledReason="Saving…">
            Reject
          </Button>
          <Button variant="bare" onClick={onDone} disabled={busy} disabledReason="Saving…">
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={() => void save()}
            disabled={busy || claim.trim() === ""}
            disabledReason={busy ? "Saving…" : "Say what you did first."}
          >
            Save
          </Button>
        </span>
      </div>
    </div>
  );
}
