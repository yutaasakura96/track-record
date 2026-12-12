/**
 * Open in Claude (`docs/specs/mcp-spike.md`): a Claude Desktop link with the
 * prompt for the MCP tools already typed in, offered only where save_render
 * could open a proposal. All fixtures are invented.
 */
import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createMemoryHistory, createRootRoute, createRouter } from "@tanstack/react-router";
import { render as renderBare } from "@testing-library/react";
import type { ReactNode } from "react";
import type { RenderRow } from "~/client/api";
import { claudeLink, claudePrompt, OpenInClaude, tailorPrompt } from "~/client/components/open-in-claude";

/** The control reads the connections and links to Account, so it needs a query client and a router. */
function render(ui: ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree: createRootRoute({ component: () => <>{ui}</> }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  return renderBare(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

const row = (over: Partial<RenderRow> = {}): RenderRow => ({
  id: "rnd_fixture",
  ref: "english_resume",
  tailored: null,
  kind: "english_resume",
  language: "en",
  title: "English résumé",
  buildable: true,
  currentVersionId: null,
  currentVersionNo: null,
  generatedAt: null,
  status: "never_generated",
  newFactsSince: null,
  withdrawnFactsSince: null,
  pendingProposalId: null,
  pendingProposalOrigin: null,
  progressAt: null,
  ...over,
});

describe("the link", () => {
  it("is Claude Desktop's new-chat link with the prompt encoded into q", () => {
    const link = claudeLink(claudePrompt(row()));
    expect(link.startsWith("claude://claude.ai/new?q=")).toBe(true);
    expect(decodeURIComponent(link.slice(link.indexOf("q=") + 2))).toBe(claudePrompt(row()));
  });

  it("names the document by the ref get_record and save_render take, a tailored id included", () => {
    const prompt = claudePrompt(row({ ref: "tdc_fixture", title: "Résumé for Fixture K.K." }));
    expect(prompt).toContain('get_record with document "tdc_fixture"');
    expect(prompt).toContain("save_render");
    expect(prompt).toContain("Résumé for Fixture K.K.");
  });

  it("asks for a new version once there is one", () => {
    expect(claudePrompt(row())).toMatch(/^Write my /);
    expect(claudePrompt(row({ currentVersionId: "ver_fixture" }))).toMatch(/^Write a new version of /);
  });
});

describe("the control", () => {
  it("is offered on a document that can take a proposal, with the prompt to copy and Claude Desktop's link", async () => {
    render(<OpenInClaude row={row({ status: "stale" })} enabled />);
    const open = await screen.findByRole("button", { name: "Write English résumé in Claude" });
    open.click();
    const panel = await screen.findByRole("group", { name: "Write it in Claude" });
    expect(panel.textContent).toContain(claudePrompt(row()));
    expect(screen.getByRole("link", { name: "Open Claude Desktop" }).getAttribute("href")).toBe(claudeLink(claudePrompt(row())));
    expect(screen.getByRole("button", { name: "Copy the prompt" })).toBeTruthy();
  });

  it("is not offered while a proposal waits or is being written, or before the document can be built", async () => {
    for (const over of [{ status: "proposal_pending" }, { status: "proposal_generating" }, { buildable: false }] as const) {
      const { unmount } = render(<OpenInClaude row={row(over)} enabled />);
      await Promise.resolve();
      expect(screen.queryByText("Write it in Claude")).toBeNull();
      unmount();
    }
  });

  // Issue #208: with no connector, it says where to set one up instead of hiding.
  it("leads to Account to connect Claude when nothing is connected", async () => {
    render(<OpenInClaude row={row()} enabled={false} />);
    const link = await screen.findByRole("link", { name: "Write English résumé in Claude" });
    expect(link.getAttribute("href")).toBe("/account");
    expect(link.getAttribute("title")).toBe("Connect Claude to your record first, on Account.");
  });

  it("asks Claude to tailor first when the application has no such document yet", () => {
    const prompt = tailorPrompt("app_fixture", "Fixture K.K.", "履歴書");
    expect(prompt).toContain('tailor_document with application_id "app_fixture"');
    expect(prompt).toContain("save_render");
  });
});
