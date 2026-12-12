/**
 * Write it in Claude (`docs/specs/mcp-spike.md`, issue #208): the way to have
 * Claude write a document through the Track Record connector, on the author's
 * own plan, instead of the app's Generate, which bills the deployment's API key.
 *
 * Until #208 this was a dev-build-only Claude Desktop link, so the production
 * app showed no sign that the connector existed. Now it is offered wherever a
 * document can take a proposal:
 *
 * - **With a connector to reach** (a connected app, or a development build,
 *   whose stdio server reads the local database), it opens the prompt to copy,
 *   with Claude Desktop's new-chat link beside it. Nothing is sent by either.
 * - **With none connected**, it leads to Account, where the connector is set up.
 */
import { useId, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useConnections, type RenderRow } from "../api";
import { useFlashStore } from "../stores/flash";
import { QUIET, SECONDARY } from "./document-row";
import { Button } from "./ui";

/** The documented Claude Desktop deep link: a new chat with `q` in the composer. */
const DESKTOP_NEW_CHAT = "claude://claude.ai/new";

/** A development build talks to the local stdio server, which needs no connection. */
export const CLAUDE_LINK_ENABLED = import.meta.env.DEV;

/**
 * Whether Claude can reach this record now: a development build, or a connected
 * app (Account → Connected apps). Read once and shared by every control.
 */
export function useClaudeRoute(): { available: boolean } {
  const connections = useConnections();
  return { available: CLAUDE_LINK_ENABLED || (connections.data?.length ?? 0) > 0 };
}

export function claudePrompt(row: Pick<RenderRow, "ref" | "title" | "currentVersionId">): string {
  const verb = row.currentVersionId ? "Write a new version of" : "Write";
  return [
    `${verb} my ${row.title} with the Track Record tools.`,
    `Call get_record with document "${row.ref}" and follow the instructions it returns,`,
    `cite only the fact ids it gives, then save it with save_render for the same document.`,
    `I'll review the proposal in Track Record.`,
  ].join(" ");
}

/** The prompt for a tailored document an application does not have yet: tailor_document makes it first. */
export function tailorPrompt(applicationId: string, company: string, kindTitle: string): string {
  return [
    `Write a ${kindTitle} tailored to my ${company} application with the Track Record tools.`,
    `Call tailor_document with application_id "${applicationId}" and that kind, pass the document it returns to get_record,`,
    `follow the instructions it returns, cite only the fact ids it gives, then save it with save_render.`,
    `I'll review the proposal in Track Record.`,
  ].join(" ");
}

export const claudeLink = (prompt: string) => `${DESKTOP_NEW_CHAT}?q=${encodeURIComponent(prompt)}`;

/** One document's control on Home and on a document's own screen. */
export function OpenInClaude({ row, enabled }: { row: RenderRow; enabled?: boolean }) {
  // save_render opens a proposal, and a document holds one at a time.
  if (!row.buildable) return null;
  if (row.status === "proposal_pending" || row.status === "proposal_generating") return null;
  return <WriteInClaude prompt={claudePrompt(row)} label={`Write ${row.title} in Claude`} enabled={enabled} />;
}

/**
 * The control itself, for any prompt. `enabled` overrides the connection check
 * (the screen tests pass it); left out, it is read.
 */
export function WriteInClaude({ prompt, label, enabled }: { prompt: string; label: string; enabled?: boolean }) {
  const route = useClaudeRoute();
  const available = enabled ?? route.available;
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const flash = useFlashStore((state) => state.show);

  if (!available) {
    return (
      <Link to="/account" aria-label={label} title="Connect Claude to your record first, on Account." className={QUIET}>
        Write it in Claude
      </Link>
    );
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      flash("Copied the prompt. Paste it into Claude.");
    } catch {
      flash("The prompt could not be copied. Select it and copy it by hand.");
    }
  };

  return (
    <span className="relative">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((was) => !was)}
        className={SECONDARY}
      >
        Write it in Claude
      </button>
      {open ? (
        <div
          id={panelId}
          role="group"
          aria-label="Write it in Claude"
          className="absolute right-0 bottom-full z-10 mb-4 w-content max-w-full grid gap-8 bg-card border border-border-control rounded-control shadow-lifted px-12 py-10"
        >
          <p className="text-smaller text-text-dim">
            Claude writes it on your own plan with the Track Record tools, and it arrives here as a proposal to review.
            Paste this into Claude:
          </p>
          <p className="text-smaller text-text-secondary bg-surface-raised border border-border-inner rounded-control px-8 py-6 select-all break-words">
            {prompt}
          </p>
          <span className="flex flex-wrap items-center gap-8">
            <Button variant="ghost" onClick={() => void copy()}>
              Copy the prompt
            </Button>
            <a href={claudeLink(prompt)} className={QUIET}>
              Open Claude Desktop
            </a>
          </span>
        </div>
      ) : null}
    </span>
  );
}

/** Said once beside the app's own Generate buttons: what they cost, and the other way (#208). */
export function GenerateCostNote({ className = "" }: { className?: string }) {
  const { available } = useClaudeRoute();
  return (
    <p className={`text-smaller text-text-dimmer ${className}`}>
      {available
        ? "Generate, Update and Regenerate here use this app's API credits. Write it in Claude uses your Claude plan instead."
        : "Generate, Update and Regenerate here use this app's API credits. To have Claude write on your own plan instead, connect it on "}
      {available ? null : (
        <Link to="/account" className="text-accent-link">
          Account
        </Link>
      )}
      {available ? null : "."}
    </p>
  );
}
