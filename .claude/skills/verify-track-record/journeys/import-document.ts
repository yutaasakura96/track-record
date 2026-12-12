/**
 * Journey: import one invented document into a record that already has documents.
 *
 *   npm run verify -- drive /documents --script .claude/skills/verify-track-record/journeys/import-document.ts
 *
 * Needs the demo record (`up --seed demo`). The model is the e2e stub, so this costs nothing.
 * It changes the record: run it last, or `up --seed demo` again afterwards.
 */
import { expect, type Page } from "@playwright/test";
import { SOURCE_FILENAME, SOURCE_TEXT } from "../../../../tests/e2e/fixture";

export default async function journey(page: Page, evidence: { dir: string; label: string }) {
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: "Import a document" }).click(),
  ]);
  await chooser.setFiles({ name: SOURCE_FILENAME, mimeType: "text/markdown", buffer: Buffer.from(SOURCE_TEXT) });

  // A record with documents stages the file first: where to file it, then Import.
  const staging = page.getByRole("region", { name: "Import a document" });
  await expect(staging.getByRole("listitem", { name: SOURCE_FILENAME })).toBeVisible();
  await page.screenshot({ path: `${evidence.dir}/${evidence.label}-1-staged.png`, fullPage: true });
  await staging.getByRole("button", { name: "Import" }).click();

  await expect(page).toHaveURL(/\/imports\/[^/]+$/, { timeout: 60_000 });
  // Wait for the review itself, not the "Opening the document…" placeholder.
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 60_000 });
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${evidence.dir}/${evidence.label}-2-review.png`, fullPage: true });

  // Read it back from a second view: the file is now listed.
  await page.goto("/documents");
  await expect(page.getByText(SOURCE_FILENAME, { exact: true })).toBeVisible();
}
