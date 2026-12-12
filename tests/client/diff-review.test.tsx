/**
 * Screen 2, Diff Review (`docs/10-screen-specifications.md`).
 *
 * The gate that makes generation safe, so what matters is which decision a
 * button sends and in what order: an accept sent as a dismiss, a failed
 * proposal left pending, or a retry that dismisses before it knows the new
 * generation started would all leave the screen looking normal.
 * All fixtures are invented.
 */
import { afterEach, describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import type { Proposal, RenderDiff } from "~/client/api";
import { mount, Refusal, toneOf, type Routes } from "./harness";
import { RIREKISHO_SHEET } from "./rirekisho-sheet";
import { useDocumentLanguageStore } from "~/client/stores/document-language";

const PROPOSAL = "prop-test-1";

function proposal(overrides: Partial<Proposal> = {}): Proposal {
  return {
    id: PROPOSAL,
    renderKind: "english_resume",
    renderRef: "english_resume",
    title: "Résumé (English)",
    applicationId: null,
    status: "pending",
    generationStatus: "ready",
    progressAt: null,
    error: null,
    basedOnVersionNo: 3,
    proposedVersionNo: 4,
    generatedAt: "2026-09-01T00:00:00.000Z",
    reason: null,
    origin: "generated",
    warnings: [],
    drafts: [],
    unchanged: false,
    withheld: { privateFactCount: 0, generatedFactCount: 0 },
    ...overrides,
  };
}

const DIFF: RenderDiff = {
  additions: 1,
  removals: 1,
  changes: [
    {
      changeId: "chg-test-1",
      target: "block",
      sectionKey: "experience",
      location: { section: "Experience", employer: "Zentrel Works · Engineer" },
      currentBlockId: "blk-test-1",
      proposedBlockId: "blk-test-2",
      tokens: [
        { op: "equal", text: "Cut the zentrel batch to " },
        { op: "remove", text: "12" },
        { op: "add", text: "9" },
        { op: "equal", text: " minutes." },
      ],
      rationale: { kind: "fact_changed", text: "A fact was edited.", factIds: ["f-test-1"] },
    },
  ],
};

const FIRST_DIFF = {
  additions: 3,
  removals: 0,
  changes: [],
  preview: {
    title: "Résumé (English)",
    page: {
      stamp: null,
      name: "Mika Tanaka",
      contact: ["mika@example.invalid"],
      sections: [
        {
          heading: "Experience",
          blocks: [{ kind: "paragraph", text: "Cut the zentrel batch to nine minutes." }],
        },
      ],
    },
  },
};

const open = (p: Proposal, routes: Routes = {}, diff: unknown = DIFF) =>
  mount(`/proposals/${PROPOSAL}`, {
    [`GET /api/proposals/${PROPOSAL}`]: p,
    [`GET /api/proposals/${PROPOSAL}/diff`]: diff,
    ...routes,
  });

afterEach(() => useDocumentLanguageStore.setState({ language: "en" }));

const accepted = { newVersionNo: 4 };
const dismissed = { status: "dismissed" };

describe("a pending proposal", () => {
  it("accepts, and sends nothing else", async () => {
    const { api, user, pathname } = open(proposal(), {
      [`POST /api/proposals/${PROPOSAL}/accept`]: accepted,
    });

    await user.click(await screen.findByRole("button", { name: "Accept proposed version" }));

    await waitFor(() => expect(pathname()).toBe("/"));
    expect(api.writes()).toEqual([`POST /api/proposals/${PROPOSAL}/accept`]);
  });

  it("opens Home on the accepted document's language tab, and says it was saved", async () => {
    useDocumentLanguageStore.setState({ language: "ja" });
    const { user, pathname } = open(proposal(), {
      [`POST /api/proposals/${PROPOSAL}/accept`]: accepted,
    });

    await user.click(await screen.findByRole("button", { name: "Accept proposed version" }));

    await waitFor(() => expect(pathname()).toBe("/"));
    expect(useDocumentLanguageStore.getState().language).toBe("en");
    expect((await screen.findByRole("status")).textContent).toBe("Saved as v4 of your Résumé (English).");
  });

  it("leaves the language tab alone when the proposal is kept out", async () => {
    useDocumentLanguageStore.setState({ language: "ja" });
    const { user, pathname } = open(proposal(), {
      [`POST /api/proposals/${PROPOSAL}/dismiss`]: dismissed,
    });

    await user.click(await screen.findByRole("button", { name: "Keep current version" }));

    await waitFor(() => expect(pathname()).toBe("/"));
    expect(useDocumentLanguageStore.getState().language).toBe("ja");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("says it was saved from Claude when Claude wrote it", async () => {
    open(proposal({ origin: "mcp" }));
    await screen.findByRole("button", { name: "Accept proposed version" });
    // In the header, beside the proposed version it names.
    const chip = screen.getByText("Saved from Claude");
    expect(chip.closest("header")?.textContent).toContain("proposed v4");
  });

  it("carries no origin note on a proposal the app generated", async () => {
    open(proposal());
    await screen.findByRole("button", { name: "Accept proposed version" });
    expect(screen.queryByText("Saved from Claude")).toBeNull();
  });

  it("leads back from its breadcrumb: Home for a main document, the application for a tailored one", async () => {
    open(proposal());
    expect((await screen.findByRole("link", { name: "Home" })).getAttribute("href")).toBe("/");
    expect(screen.queryByText("Outputs")).toBeNull();
  });

  it("leads back to the application it was made for from a tailored document's breadcrumb", async () => {
    open(proposal({ applicationId: "app-test-1" }));
    expect((await screen.findByRole("link", { name: "Application" })).getAttribute("href")).toBe("/applications/app-test-1");
  });

  it("keeps the current version by dismissing, and sends nothing else", async () => {
    const { api, user, pathname } = open(proposal(), {
      [`POST /api/proposals/${PROPOSAL}/dismiss`]: dismissed,
    });

    await user.click(await screen.findByRole("button", { name: "Keep current version" }));

    await waitFor(() => expect(pathname()).toBe("/"));
    expect(api.writes()).toEqual([`POST /api/proposals/${PROPOSAL}/dismiss`]);
  });

  // Issue #218: Home is not mounted while a proposal is open, so a decision
  // that only invalidated its reads left Home's first paint on the list from
  // before it ("A new version of … is being written" for one just dismissed).
  it.each([
    ["Keep current version", "dismiss", dismissed],
    ["Accept proposed version", "accept", accepted],
  ] as const)("reads the documents again before leaving when %s is pressed", async (button, decision, answer) => {
    let where = "home";
    const renderReads: string[] = [];
    const stale = { items: [{ ref: "english_resume", status: "proposal_generating" }] };
    const { queryClient, user, pathname } = open(proposal(), {
      [`POST /api/proposals/${PROPOSAL}/${decision}`]: answer,
      "GET /api/renders": () => {
        renderReads.push(where);
        return where === "home" ? stale : { items: [] };
      },
    });
    // The list Home last read, as Home reads it: the document still being written.
    await queryClient.fetchQuery({ queryKey: ["renders"], queryFn: () => fetch("/api/renders").then((r) => r.json()) });
    await screen.findByRole("button", { name: button });
    where = pathname();

    await user.click(screen.getByRole("button", { name: button }));
    await waitFor(() => expect(pathname()).toBe("/"));

    // Read while still on the proposal, so Home opens on the answer.
    expect(renderReads.slice(0, 2)).toEqual(["home", `/proposals/${PROPOSAL}`]);
    expect(queryClient.getQueryData(["renders"])).toEqual({ items: [] });
  });

  it.each([
    ["Accept proposed version", "accept"],
    ["Keep current version", "dismiss"],
  ])("says so and stays when %s is refused", async (button, decision) => {
    const { api, user, pathname } = open(proposal(), {
      [`POST /api/proposals/${PROPOSAL}/${decision}`]: new Refusal(409, "conflict", "A newer proposal exists."),
    });

    await user.click(await screen.findByRole("button", { name: button }));

    expect((await screen.findByRole("alert")).textContent).toBe("A newer proposal exists.");
    expect(toneOf(screen.getByRole("alert"))).toBe("removed");
    expect(api.writes()).toEqual([`POST /api/proposals/${PROPOSAL}/${decision}`]);
    expect(pathname()).toBe(`/proposals/${PROPOSAL}`);
  });

  it("names the versions and what was withheld, in the right number", async () => {
    open(proposal({ withheld: { privateFactCount: 1, generatedFactCount: 2 } }));

    expect(await screen.findByText("Accepting replaces your Résumé (English) with v4.")).toBeTruthy();
    expect(
      screen.getByText(
        "v3 and every earlier version stay restorable. 1 private fact in your record was not used. 2 facts the source does not state were left out until you confirm them.",
      ),
    ).toBeTruthy();
  });

  // Issue #213: a regeneration opens on the document it proposes, the diff one press away.
  it("opens a regeneration on the proposed document, with what changed said once, and compares on request", async () => {
    const { user } = open(proposal(), {}, { ...DIFF, preview: FIRST_DIFF.preview });

    expect(await screen.findByText("Cut the zentrel batch to nine minutes.")).toBeTruthy();
    expect(screen.getByText(/Changes from v3: 1 line added, 1 removed\. This is v4 as it would read\./)).toBeTruthy();
    expect(screen.queryByText("Change 1 of 1")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Compare with v3" }));
    expect(await screen.findByText("Change 1 of 1")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Read v4 as a document" }));
    expect(await screen.findByText("Cut the zentrel batch to nine minutes.")).toBeTruthy();
  });

  it("puts what to fix before sending first, each with the way to it, and folds the rest", async () => {
    const warning =
      "2 employers have no 事業内容 line, so the 職務経歴書 prints none under them: Zentrel Works, Quillset. Add one to each employer on the Record.";
    open(proposal({ warnings: [warning] }));

    const fix = await screen.findByRole("region", { name: "To fix before sending" });
    expect(fix.textContent).toContain(warning);
    expect(within(fix).getByRole("link", { name: "Open the Record" }).getAttribute("href")).toBe("/record");
    const info = screen.getByText("For your information").closest("details")!;
    expect(info.open).toBe(false);
    expect(info.textContent).toContain("v3 and every earlier version stay restorable.");
  });

  it("opens on the first change rather than on an empty rationale", async () => {
    open(proposal());

    expect(await screen.findByText("Change 1 of 1")).toBeTruthy();
    expect(screen.getByText("A fact was edited.")).toBeTruthy();
  });

  it("places each change under its section and employer, on both sides", async () => {
    open(proposal());

    await screen.findByText("Change 1 of 1");
    expect(screen.getAllByText("Experience · Zentrel Works · Engineer")).toHaveLength(2);
  });
});

describe("a failed generation", () => {
  const failed = (overrides: Partial<Proposal> = {}) =>
    proposal({
      status: "failed",
      generationStatus: "failed",
      error: { code: "model_unavailable", message: "The model stopped answering." },
      ...overrides,
    });

  it("tries again by generating first, then dismissing, then opening the new proposal", async () => {
    const { api, user, pathname } = open(failed(), {
      "POST /api/renders/english_resume/generate": { proposalId: "prop-test-2" },
      [`POST /api/proposals/${PROPOSAL}/dismiss`]: dismissed,
    });

    await user.click(await screen.findByRole("button", { name: "Try again" }));

    await waitFor(() => expect(pathname()).toBe("/proposals/prop-test-2"));
    expect(api.writes()).toEqual([
      "POST /api/renders/english_resume/generate",
      `POST /api/proposals/${PROPOSAL}/dismiss`,
    ]);
  });

  it("leaves the failed proposal alone when the new generation cannot start", async () => {
    const { api, user, pathname } = open(failed(), {
      "POST /api/renders/english_resume/generate": new Refusal(409, "conflict", "A generation is already running."),
    });

    await user.click(await screen.findByRole("button", { name: "Try again" }));

    expect((await screen.findByRole("alert")).textContent).toBe("A generation is already running.");
    expect(toneOf(screen.getByRole("alert"))).toBe("text-secondary");
    expect(api.writes()).toEqual(["POST /api/renders/english_resume/generate"]);
    expect(pathname()).toBe(`/proposals/${PROPOSAL}`);
  });

  it("goes back even when the dismiss is refused", async () => {
    const { api, user, pathname } = open(failed(), {
      [`POST /api/proposals/${PROPOSAL}/dismiss`]: new Refusal(409, "conflict", "Already decided."),
    });

    await user.click(await screen.findByRole("button", { name: "Back to your record" }));

    await waitFor(() => expect(pathname()).toBe("/"));
    expect(api.writes()).toEqual([`POST /api/proposals/${PROPOSAL}/dismiss`]);
  });

  it("offers the current version when there is one", async () => {
    open(failed());

    expect(await screen.findByText(/Your current version is unchanged and still readable\./)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Download the current version PDF" })).toBeTruthy();
  });

  it("proposes no version and gives no reason once generation has failed", async () => {
    open(failed({ reason: "Generated for the first time", basedOnVersionNo: null, proposedVersionNo: 1 }));

    await screen.findByText("This document could not be generated.");
    expect(screen.queryByText(/proposed v/)).toBeNull();
    expect(screen.queryByText("Generated for the first time")).toBeNull();
  });

  it("proposes no version and gives no reason when regenerating changed nothing", async () => {
    open(proposal({ unchanged: true, reason: "Regenerated" }));

    await screen.findByText("Already up to date with your record.");
    expect(screen.queryByText(/proposed v/)).toBeNull();
    expect(screen.queryByText("Regenerated")).toBeNull();
  });

  it("still names the version a pending proposal would become", async () => {
    open(proposal({ reason: "Regenerated" }));

    expect(await screen.findByText("proposed v4")).toBeTruthy();
    expect(screen.getByText("Regenerated")).toBeTruthy();
  });

  it("keeps the version and reason of an accepted proposal, though it now matches the current version", async () => {
    open(proposal({ status: "accepted", unchanged: true, reason: "Regenerated" }));

    expect(await screen.findByText("v4")).toBeTruthy();
    expect(screen.getByText("Regenerated")).toBeTruthy();
  });

  it("promises no current version on a first generation", async () => {
    open(failed({ basedOnVersionNo: null, proposedVersionNo: 1 }));

    expect(await screen.findByText(/Nothing was saved, and your record is unchanged\./)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Download the current version PDF" })).toBeNull();
    expect(screen.queryByText(/still readable/)).toBeNull();
  });
});

describe("the other states", () => {
  it("dismisses an unchanged proposal on the way back", async () => {
    const { api, user, pathname } = open(proposal({ unchanged: true }), {
      [`POST /api/proposals/${PROPOSAL}/dismiss`]: dismissed,
    });

    expect(await screen.findByText("Already up to date with your record.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Back to your record" }));

    await waitFor(() => expect(pathname()).toBe("/"));
    expect(api.writes()).toEqual([`POST /api/proposals/${PROPOSAL}/dismiss`]);
  });

  it("says so and stays when dismissing an unchanged proposal is refused", async () => {
    const { user, pathname } = open(proposal({ unchanged: true }), {
      [`POST /api/proposals/${PROPOSAL}/dismiss`]: new Refusal(409, "conflict", "Already decided."),
    });

    await user.click(await screen.findByRole("button", { name: "Back to your record" }));

    expect((await screen.findByRole("alert")).textContent).toBe("Already decided.");
    expect(toneOf(screen.getByRole("alert"))).toBe("text-secondary");
    expect(pathname()).toBe(`/proposals/${PROPOSAL}`);
  });

  it("does not promise a current version while writing the first one", async () => {
    open(proposal({ status: "generating", generationStatus: "generating", basedOnVersionNo: null, proposedVersionNo: 1 }));

    expect(await screen.findByText("Writing the first version. Nothing is saved until you accept it.")).toBeTruthy();
  });

  it("reassures about the current version while writing a later one", async () => {
    open(proposal({ status: "generating", generationStatus: "generating" }));

    expect(
      await screen.findByText("Writing the proposed version. Your current version is untouched and still downloadable."),
    ).toBeTruthy();
  });

  it("shows a decided proposal as decided, and sends nothing", async () => {
    const { api } = open(proposal({ status: "dismissed" }));

    expect(await screen.findByText("Proposal dismissed — it was written against v3")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Accept proposed version" })).toBeNull();
    expect(api.writes()).toEqual([]);
  });

  it("titles the header with the proposal's own title", async () => {
    open(proposal({ renderKind: "rirekisho", renderRef: "rirekisho", title: "履歴書" }));

    expect(await screen.findByText("履歴書")).toBeTruthy();
    expect(screen.queryByText("Résumé (English)")).toBeNull();
  });
});

describe("a heading change", () => {
  it("is selectable like any other change and carries its own rationale", async () => {
    const heading: RenderDiff["changes"][number] = {
      changeId: "chg-test-h",
      target: "heading",
      sectionKey: "chapter-1",
      location: { section: "Building the ledger", employer: null },
      currentBlockId: null,
      proposedBlockId: null,
      tokens: [
        { op: "remove", text: "Where it started" },
        { op: "add", text: "Building the ledger" },
      ],
      rationale: { kind: "heading_changed", text: "Heading rewritten, not from a fact.", factIds: [] },
    };
    mount(`/proposals/${PROPOSAL}`, {
      [`GET /api/proposals/${PROPOSAL}`]: proposal(),
      [`GET /api/proposals/${PROPOSAL}/diff`]: { additions: 1, removals: 1, changes: [heading] },
    });

    expect(await screen.findByText("Where it started")).toBeTruthy();
    expect(screen.getByText("Building the ledger")).toBeTruthy();
    expect(screen.getByText("Heading rewritten, not from a fact.")).toBeTruthy();
    expect(screen.queryByText("no matching line")).toBeNull();
  });
});

describe("a first version", () => {
  const first = () => proposal({ basedOnVersionNo: null, proposedVersionNo: 1 });
  const openFirst = (routes: Routes = {}) =>
    mount(`/proposals/${PROPOSAL}`, {
      [`GET /api/proposals/${PROPOSAL}`]: first(),
      [`GET /api/proposals/${PROPOSAL}/diff`]: FIRST_DIFF,
      ...routes,
    });

  it("is a document with Accept and Discard, not two columns against nothing", async () => {
    openFirst();

    expect(await screen.findByText("Cut the zentrel batch to nine minutes.")).toBeTruthy();
    expect(screen.getByText("Experience")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Résumé (English)" })).toBeTruthy();
    expect(screen.getByText("Mika Tanaka")).toBeTruthy();
    expect(screen.getByText("mika@example.invalid")).toBeTruthy();
    expect(screen.getByText("Accepting saves this as v1 of your Résumé (English).")).toBeTruthy();
    expect(screen.queryByText("Current")).toBeNull();
    expect(screen.queryByText("no matching line")).toBeNull();
    expect(screen.getByRole("button", { name: "Accept as v1" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Discard draft" })).toBeTruthy();
  });

  it("leads a first résumé with its name, headline and contact line, under no title", async () => {
    openFirst({
      [`GET /api/proposals/${PROPOSAL}/diff`]: {
        ...FIRST_DIFF,
        preview: {
          ...FIRST_DIFF.preview,
          page: {
            ...FIRST_DIFF.preview.page,
            title: null,
            headline: "Backend Engineer",
            contact: ["Tokyo, Japan · mika@example.invalid"],
          },
        },
      },
    });

    expect(await screen.findByRole("heading", { name: "Mika Tanaka" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Résumé (English)" })).toBeNull();
    expect(screen.getByText("Backend Engineer").classList.contains("text-accent-text")).toBe(true);
    expect(screen.getByText("Tokyo, Japan · mika@example.invalid")).toBeTruthy();
    expect(screen.getByText("Cut the zentrel batch to nine minutes.")).toBeTruthy();
  });

  it("shows the 履歴書 identity cells and address lines", async () => {
    const address = "〒150-0001 東京都渋谷区神宮前0-0-0\n架空ビル404号室";
    mount(`/proposals/${PROPOSAL}`, {
      [`GET /api/proposals/${PROPOSAL}`]: proposal({ basedOnVersionNo: null, proposedVersionNo: 1, renderKind: "rirekisho", title: "履歴書" }),
      [`GET /api/proposals/${PROPOSAL}/diff`]: {
        ...FIRST_DIFF,
        preview: {
          title: "履歴書",
          page: {
            stamp: "2026年10月18日現在",
            name: "青木　陽介",
            contact: ["ふりがな あおき　ようすけ", "性別 男", "現住所ふりがな とうきょうと しぶやく", address, "連絡先 同上"],
            sections: [{ heading: "学歴", blocks: [{ kind: "row", text: "2017年3月 架空大学 卒業" }] }],
          },
        },
      },
    });

    expect(await screen.findByRole("heading", { name: "履歴書" })).toBeTruthy();
    expect(screen.getByText((_, element) => element?.textContent === "ふりがな あおき　ようすけ")).toBeTruthy();
    expect(screen.getByText("性別 男")).toBeTruthy();
    expect(screen.getByText("現住所ふりがな とうきょうと しぶやく")).toBeTruthy();
    expect(screen.getByText("連絡先 同上")).toBeTruthy();
    expect(screen.getByText("2017年3月 架空大学 卒業")).toBeTruthy();
    const addressLine = screen.getByText((_, element) => element?.textContent === address);
    expect(addressLine.classList.contains("whitespace-pre-line")).toBe(true);
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("shows a first 履歴書 proposal as its printed form when the preview carries a sheet", async () => {
    mount(`/proposals/${PROPOSAL}`, {
      [`GET /api/proposals/${PROPOSAL}`]: proposal({ basedOnVersionNo: null, proposedVersionNo: 1, renderKind: "rirekisho", title: "履歴書" }),
      [`GET /api/proposals/${PROPOSAL}/diff`]: {
        ...FIRST_DIFF,
        preview: {
          title: "履歴書",
          page: {
            title: "履 歴 書",
            stamp: "2026年10月6日現在",
            name: "架空　花子",
            contact: [],
            sections: [{ heading: "学歴", blocks: [{ kind: "row", text: "Prose only" }] }],
            sheet: RIREKISHO_SHEET,
          },
        },
      },
    });

    const page = await screen.findByRole("article");
    expect(within(page).getByRole("heading", { name: "履歴書" })).toBeTruthy();
    const tables = within(page).getAllByRole("table");
    expect(tables).toHaveLength(5);
    expect(within(tables[0]!).getAllByRole("cell")[1]!.textContent).toContain("架空　花子");
    expect(within(tables[1]!).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["年", "月", "学歴・職歴"]);
    expect(within(page).queryByText("Prose only")).toBeNull();
  });

  it("blocks acceptance until the document loads", async () => {
    let finish!: (value: typeof FIRST_DIFF) => void;
    const pending = new Promise<typeof FIRST_DIFF>((resolve) => { finish = resolve; });
    const { api } = openFirst({ [`GET /api/proposals/${PROPOSAL}/diff`]: () => pending });

    const accept = await screen.findByRole("button", { name: "Accept as v1" });
    expect((accept as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Loading the document…")).toBeTruthy();
    expect(api.writes()).toEqual([]);

    finish(FIRST_DIFF);
    await waitFor(() => expect((accept as HTMLButtonElement).disabled).toBe(false));
  });

  it("shows a failed document read and lets the author retry", async () => {
    let attempts = 0;
    const { api, user } = openFirst({
      [`GET /api/proposals/${PROPOSAL}/diff`]: () =>
        ++attempts === 1 ? new Refusal(503, "unavailable", "The document could not be loaded.") : FIRST_DIFF,
    });

    expect((await screen.findByRole("alert")).textContent).toBe("The document could not be loaded.");
    expect((screen.getByRole("button", { name: "Accept as v1" }) as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Mika Tanaka")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Accept as v1" }) as HTMLButtonElement).disabled).toBe(false);
    expect(api.writes()).toEqual([]);
  });

  it("accepts, and sends nothing else", async () => {
    const { api, user, pathname } = openFirst({
      [`POST /api/proposals/${PROPOSAL}/accept`]: { newVersionNo: 1 },
    });

    await screen.findByText("Mika Tanaka");
    await user.click(await screen.findByRole("button", { name: "Accept as v1" }));

    await waitFor(() => expect(pathname()).toBe("/"));
    expect(api.writes()).toEqual([`POST /api/proposals/${PROPOSAL}/accept`]);
  });

  it("discards by dismissing", async () => {
    const { api, user } = openFirst({ [`POST /api/proposals/${PROPOSAL}/dismiss`]: dismissed });

    await user.click(await screen.findByRole("button", { name: "Discard draft" }));

    await waitFor(() => expect(api.writes()).toEqual([`POST /api/proposals/${PROPOSAL}/dismiss`]));
  });

  it("says nothing was saved once it is discarded", async () => {
    mount(`/proposals/${PROPOSAL}`, {
      [`GET /api/proposals/${PROPOSAL}`]: { ...first(), status: "dismissed" },
    });

    expect(await screen.findByText("Draft discarded — nothing was saved")).toBeTruthy();
  });
});

/**
 * The drafted parts of a tailored 履歴書 (`docs/06`, 2026-10-26): shown as
 * drafts, confirmed or edited one at a time, and accepting waits for them.
 */
describe("a proposal with drafted parts", () => {
  const DRAFTS = [
    { blockId: "blk_1", sectionKey: "motivation", heading: "志望動機・特技・アピールポイントなど", text: "貴社の送電網監視に貢献したいと考え志望しました。" },
    { blockId: "blk_3", sectionKey: "kibou", heading: "本人希望欄", text: "貴社規定に従います。" },
  ];
  const drafted = proposal({ renderKind: "rirekisho", title: "Tailored 履歴書 for Osprey Grid", drafts: DRAFTS });

  it("shows each draft, and holds Accept until none is left", async () => {
    open(drafted);
    const panel = await screen.findByRole("region", { name: "Drafted for you" });
    expect(within(panel).getByText("Drafted for you: 2 parts to confirm")).toBeTruthy();
    expect((within(panel).getByRole("textbox", { name: /志望動機/ }) as HTMLTextAreaElement).value).toBe(DRAFTS[0]!.text);
    const accept = screen.getByRole("button", { name: "Accept proposed version" }) as HTMLButtonElement;
    expect(accept.disabled).toBe(true);
    expect(accept.title).toBe("Confirm or edit each drafted part first.");
  });

  it("confirms a draft as written, and sends the edit when it was changed", async () => {
    const { api, user } = open(drafted, {
      [`POST /api/proposals/${PROPOSAL}/drafts/blk_1`]: { ...drafted, drafts: [DRAFTS[1]] },
      [`POST /api/proposals/${PROPOSAL}/drafts/blk_3`]: { ...drafted, drafts: [] },
    });
    const panel = await screen.findByRole("region", { name: "Drafted for you" });
    await user.click(within(panel).getAllByRole("button", { name: "Confirm as written" })[0]!);
    await waitFor(() => expect(api.bodyOf("POST", `/api/proposals/${PROPOSAL}/drafts/blk_1`)).toEqual({ text: DRAFTS[0]!.text }));

    const kibou = within(await screen.findByRole("region", { name: "Drafted for you" })).getByRole("textbox", { name: /本人希望欄/ });
    await user.clear(kibou);
    await user.type(kibou, "週3日の出社を希望します。");
    await user.click(screen.getByRole("button", { name: "Save my wording" }));
    await waitFor(() => expect(api.bodyOf("POST", `/api/proposals/${PROPOSAL}/drafts/blk_3`)).toEqual({ text: "週3日の出社を希望します。" }));

    await waitFor(() => expect(screen.queryByRole("region", { name: "Drafted for you" })).toBeNull());
    expect((screen.getByRole("button", { name: "Accept proposed version" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("says why a draft was refused", async () => {
    const { user } = open(drafted, {
      [`POST /api/proposals/${PROPOSAL}/drafts/blk_1`]: new Refusal(422, "validation_failed", "御社 is the spoken form. A 履歴書 writes 貴社."),
    });
    const panel = await screen.findByRole("region", { name: "Drafted for you" });
    await user.click(within(panel).getAllByRole("button", { name: "Confirm as written" })[0]!);
    expect((await within(panel).findByRole("alert")).textContent).toBe("御社 is the spoken form. A 履歴書 writes 貴社.");
  });
});
