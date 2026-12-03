/**
 * Display formatting. Shared so that "3 d ago" means the same thing on every
 * screen.
 */

/** A relative time, coarse on purpose — the record is measured in months. */
export function relative(iso: string): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} d ago`;
  // Older than a month, the month itself is the useful unit — and the day is
  // never displayed anywhere in this product.
  return new Date(iso).toISOString().slice(0, 7);
}

/**
 * An absolute date, for a SYSTEM timestamp — when a version was saved, when a
 * proposal was decided. The record's calendar columns are month precision and
 * never render a day (`CLAUDE.md`); this is not one of them, and a history that
 * said "2026-09" for three versions saved in the same month would be useless.
 */
export function absolute(iso: string): string {
  return new Date(iso).toISOString().slice(0, 10);
}

/**
 * What a proposal Claude saved through the MCP server's `save_render` says
 * about where it came from (`docs/10` Screen 2). One phrase, so the review,
 * Home and an application say it alike.
 */
export const SAVED_FROM_CLAUDE = "Saved from Claude";

/** Whether a waiting or listed proposal was saved by Claude rather than generated here. */
export const savedFromClaude = (origin: "generated" | "mcp" | null | undefined) => origin === "mcp";
