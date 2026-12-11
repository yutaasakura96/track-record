/**
 * A client the author has not cleared to be named, held out of every document
 * by a check rather than by a prompt line alone (issue #177).
 *
 * Restricted facts are written in generalised form: the client becomes a
 * category. Until this module that rule lived only in the generation prompt,
 * and the 2026-11-14 review found the career stories naming clients the other
 * documents generalised. The record now holds each project's client names
 * (`projects.client_names`), and a document that writes one while its project
 * is not cleared (`client_is_named` off) is refused, whoever wrote it: the
 * model, a client of the MCP server, or the author editing a version.
 *
 * Every project's names count, included in this document or not: a fact can
 * name the client of a project the document leaves out.
 */
import type { RenderContent } from "~/shared/render-content";

export type ClientDefect = "client_named";

export const CLIENT_DEFECT_REASON: Record<ClientDefect, string> = {
  client_named:
    "The document named a client you have not cleared to be named, twice, so it was not offered for review. Generate again to retry, or allow the client to be named on its project.",
};

/** The names no document may write: every spelling on every project whose client is not cleared. */
export function unnamedClients(projects: readonly { clientNames: string | null; clientIsNamed: boolean }[]): string[] {
  const names = projects
    .filter((p) => !p.clientIsNamed)
    .flatMap((p) => (p.clientNames ?? "").split(/\r?\n/u))
    .map((name) => name.trim())
    .filter((name) => name !== "");
  return [...new Set(names)];
}

const fold = (text: string) => text.normalize("NFKC").toLowerCase();

/**
 * Does `text` write `name`? Case and width are folded. A name that begins
 * and ends in a Latin letter or digit must not run into another Latin letter
 * or digit, so `Kai` is not found inside `Kaizen`; a Japanese name is found
 * wherever it occurs, since Japanese text has no spaces to bound a word.
 */
export function writesName(text: string, name: string): boolean {
  const [haystack, needle] = [fold(text), fold(name)];
  if (needle === "") return false;
  const latinEdges = /^[a-z0-9]/u.test(needle) && /[a-z0-9]$/u.test(needle);
  if (!latinEdges) return haystack.includes(needle);
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  // Bounded by Latin letters and digits only: Japanese runs straight on from a
  // Latin name (「Kakuuの基盤」), and that is still the name written.
  return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "u").test(haystack);
}

/**
 * The defect, when any heading or block of `content` writes a name in
 * `names`; otherwise null. Ids only ever leave this function: the name and
 * the text it was found in are never logged or shown in a refusal.
 */
export function clientDefect(content: RenderContent, names: readonly string[]): ClientDefect | null {
  if (names.length === 0) return null;
  for (const section of content.sections) {
    const texts = [section.heading, ...section.blocks.map((b) => b.text)];
    if (texts.some((text) => names.some((name) => writesName(text, name)))) return "client_named";
  }
  return null;
}
