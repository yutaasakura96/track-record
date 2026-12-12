/**
 * Journey: open one application from the list and see its detail.
 *
 *   npm run verify -- drive /applications --script .claude/skills/verify-track-record/journeys/open-application.ts
 *
 * Needs the demo record (`up --seed demo`). Names below are the seed's invented companies.
 * A journey is a default export taking the page; `drive` screenshots the end state,
 * and the journey saves any intermediate step itself into `evidence.dir`.
 */
import { expect, type Page } from "@playwright/test";

export default async function journey(page: Page, evidence: { dir: string; label: string }) {
  const row = page.getByRole("link", { name: "Open Northwind Clinics Cloud" });
  await expect(row).toBeVisible();
  await page.screenshot({ path: `${evidence.dir}/${evidence.label}-1-list.png` });
  await row.click();
  await expect(page).toHaveURL(/\/applications\/app_/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Northwind Clinics Cloud");
}
