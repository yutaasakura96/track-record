/**
 * Screen 6, Edit a version (`docs/10-screen-specifications.md`).
 *
 * The only place the author's own sentence enters a render, so what matters is
 * the body of the one write: that it is based on the current version, that it
 * carries exactly the edit made and no more, and that a refused save keeps the
 * draft on screen with the reason rather than losing it.
 * All fixtures are invented.
 */
import { describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import type { EditResult, StoredVersion, VersionHistory } from "~/client/api";
import type { RenderContent } from "~/shared/render-content";
import { mount, Refusal, toneOf, type Routes } from "./harness";

const KIND = "english_resume";
const PATH = `/renders/${KIND}/edit`;
const CURRENT = "ver-test-3";
const SAVE = `POST /api/renders/${KIND}/versions`;

const QUILLSET = "Moved the Qorvane quillset to zentrel.";
const REVIEW = "Ran the plinth review weekly.";

const CONTENT: RenderContent = {
  sections: [
    {
      key: "experience",
      heading: "Experience",
      blocks: [
        { id: "blk-test-1", kind: "bullet", text: QUILLSET, factIds: ["fct-test-1", "fct-test-2"] },
        { id: "blk-test-2", kind: "bullet", text: REVIEW, factIds: ["fct-test-3"] },
      ],
    },
  ],
};

const HISTORY: VersionHistory = {
  renderKind: KIND,
  renderRef: KIND,
  title: "Résumé (English)",
  tailored: false,
  buildable: true,
  currentVersionId: CURRENT,
  currentVersionNo: 3,
  items: [],
};

const STORED: StoredVersion = {
  id: CURRENT,
  renderKind: KIND,
  versionNo: 3,
  origin: "accepted",
  sourceVersionId: null,
  acceptedAt: "2026-09-03T00:00:00.000Z",
  content: CONTENT,
};

const saved = (warnings: string[] = []): EditResult => ({
  renderKind: KIND,
  newVersionNo: 4,
  origin: "edited",
  sourceVersionId: CURRENT,
  acceptedAt: "2026-09-04T00:00:00.000Z",
  warnings,
});

/** The facts the blocks cite, as the record lists them. fct-test-3 is not in it. */
const label = (id: string, claim: string, more: Record<string, string> = {}) => ({
  id,
  claim,
  provenance: "measured",
  disclosure: "public",
  status: "accepted",
  ...more,
});
const FACTS = {
  items: [
    label("fct-test-1", "Moved the Quillset build to nine minutes"),
    label("fct-test-2", "Ran the weekly Quillset release review", { disclosure: "private" }),
    label("fct-test-4", "Wrote the on-call notes"),
    label("fct-test-5", "Led the Halvenmoor cutover"),
    label("fct-test-6", "Mentored two engineers at Brindlecourt"),
  ],
  nextCursor: null,
};

const open = (routes: Routes = {}) =>
  mount(PATH, {
    [`GET /api/renders/${KIND}/versions`]: HISTORY,
    [`GET /api/renders/${KIND}/versions/${CURRENT}`]: STORED,
    "GET /api/facts": FACTS,
    ...routes,
  });

/** The row holding a block, found by the text the author reads. */
const block = async (text: string) => (await screen.findByText(text)).closest("li")!;

const saveButton = () => screen.getByRole("button", { name: "Save as v4" }) as HTMLButtonElement;

/** The content the save should have sent: the stored version with one change. */
const without = (blockId: string): RenderContent => ({
  sections: CONTENT.sections.map((s) => ({ ...s, blocks: s.blocks.filter((b) => b.id !== blockId) })),
});

describe("an edit", () => {
  it("shows a failed tailored document read with a retry", async () => {
    const ref = "rnd-test-1";
    const path = `/renders/${ref}/edit`;
    const route = `GET /api/renders/${ref}/versions`;
    let attempts = 0;
    const { user } = mount(path, {
      [route]: () => ++attempts <= 4
        ? new Refusal(500, "internal", "Could not read versions.")
        : { ...HISTORY, renderRef: ref, title: "Tailored résumé" },
      [`GET /api/renders/${ref}/versions/${CURRENT}`]: STORED,
    });
    expect((await screen.findByRole("alert", {}, { timeout: 10000 })).textContent).toBe("Could not read versions.");
    expect(screen.queryByText("That document was not found.")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText(QUILLSET)).toBeTruthy();
  }, 15000);

  it("cannot be saved until something has changed", async () => {
    open();

    await block(QUILLSET);
    expect(saveButton().disabled).toBe(true);
    expect(saveButton().title).toBe("Nothing has changed yet.");
  });

  it("saves against the current version, sends only the edit made, and returns to the history", async () => {
    const { api, user, pathname } = open({ [SAVE]: saved() });

    await user.click(within(await block(REVIEW)).getByRole("button", { name: "Delete" }));
    await user.click(saveButton());

    await waitFor(() => expect(pathname()).toBe(`/renders/${KIND}/history`));
    expect(api.writes()).toEqual([SAVE]);
    expect(api.bodyOf("POST", `/api/renders/${KIND}/versions`)).toEqual({
      basedOnVersionId: CURRENT,
      content: without("blk-test-2"),
    });
  });

  it("removes one citation from one block and leaves the others", async () => {
    const { api, user } = open({ [SAVE]: saved() });

    await user.click(within(await block(QUILLSET)).getByRole("button", { name: "Cites 2 facts" }));
    await user.click(await screen.findByRole("button", { name: "Remove citation: Moved the Quillset build to nine minutes" }));
    await user.click(saveButton());

    await waitFor(() => expect(api.writes()).toEqual([SAVE]));
    const body = api.bodyOf("POST", `/api/renders/${KIND}/versions`) as { content: RenderContent };
    expect(body.content.sections[0]!.blocks.map((b) => [b.id, b.factIds])).toEqual([
      ["blk-test-1", ["fct-test-2"]],
      ["blk-test-2", ["fct-test-3"]],
    ]);
  });

  // Issue #211: a citation is named by the fact it cites, never by its id.
  it("folds each block's citations, then names each by its claim and says which will not print", async () => {
    const { user } = open();
    const quillset = await block(QUILLSET);
    expect(within(quillset).queryByText("Moved the Quillset build to nine minutes")).toBeNull();

    const toggle = within(quillset).getByRole("button", { name: "Cites 2 facts" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    await user.click(toggle);

    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(await within(quillset).findByText("Moved the Quillset build to nine minutes")).toBeTruthy();
    expect(within(quillset).getByText("Ran the weekly Quillset release review")).toBeTruthy();
    expect(within(quillset).getByText("Private")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/fct-test-\d/);

    // A citation to a fact the record no longer has says so.
    const review = await block(REVIEW);
    await user.click(within(review).getByRole("button", { name: "Cites 1 fact" }));
    expect(await within(review).findByText("A fact no longer in your record")).toBeTruthy();
    expect(within(review).getByText("Not in your record")).toBeTruthy();
  });

  it("does not count an empty added block as a change", async () => {
    const { user } = open();

    await user.click(await screen.findByRole("button", { name: "Add paragraph" }));

    expect(saveButton().disabled).toBe(true);
  });

  it("cannot empty the document", async () => {
    const { user } = open();

    await user.click(within(await block(QUILLSET)).getByRole("button", { name: "Delete" }));
    await user.click(within(await block(REVIEW)).getByRole("button", { name: "Delete" }));

    expect(saveButton().disabled).toBe(true);
    expect(saveButton().title).toBe("An edit cannot empty the document.");
  });
});

describe("typing into a block", () => {
  const REWORDED = "Ran the plinth review every week.";

  it("commits the text on blur and sends it with the block's citations intact", async () => {
    const { api, user } = open({ [SAVE]: saved() });

    const text = within(await block(REVIEW)).getByRole("textbox", { name: "Bullet text" });
    await user.click(text);
    await user.keyboard("{Control>}a{/Control}{Backspace}");
    await user.keyboard(REWORDED);
    expect(saveButton().disabled).toBe(true);

    await user.tab();
    expect(saveButton().disabled).toBe(false);

    await user.click(saveButton());
    await waitFor(() => expect(api.writes()).toEqual([SAVE]));
    expect(api.bodyOf("POST", `/api/renders/${KIND}/versions`)).toEqual({
      basedOnVersionId: CURRENT,
      content: {
        sections: [
          {
            ...CONTENT.sections[0]!,
            blocks: [
              CONTENT.sections[0]!.blocks[0]!,
              { ...CONTENT.sections[0]!.blocks[1]!, text: REWORDED },
            ],
          },
        ],
      },
    });
  });

  it("focuses an added block and sends what was typed into it, citing nothing", async () => {
    const typed = "Halvenmoor plinth quillset.";
    const { api, user } = open({ [SAVE]: saved() });

    await user.click(await screen.findByRole("button", { name: "Add paragraph" }));
    const added = screen.getByRole("textbox", { name: "Paragraph text" });
    expect(document.activeElement).toBe(added);

    await user.keyboard(typed);
    await user.tab();
    await user.click(saveButton());

    await waitFor(() => expect(api.writes()).toEqual([SAVE]));
    const body = api.bodyOf("POST", `/api/renders/${KIND}/versions`) as { content: RenderContent };
    const blocks = body.content.sections[0]!.blocks;
    expect(blocks.map((b) => [b.kind, b.text, b.factIds])).toEqual([
      ["bullet", QUILLSET, ["fct-test-1", "fct-test-2"]],
      ["bullet", REVIEW, ["fct-test-3"]],
      ["paragraph", typed, []],
    ]);
    // The client never mints a block id; the added block carries a local key.
    expect(blocks[2]!.id).toMatch(/^draft_/);
  });

  it("puts the text back on Escape and does not count it as a change", async () => {
    const { api, user } = open();

    const text = within(await block(REVIEW)).getByRole("textbox", { name: "Bullet text" });
    await user.click(text);
    await user.keyboard("{Control>}a{/Control}{Backspace}");
    await user.keyboard(REWORDED);
    await user.keyboard("{Escape}");

    expect(text.textContent).toBe(REVIEW);
    expect(document.activeElement).not.toBe(text);
    expect(saveButton().disabled).toBe(true);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(api.writes()).toEqual([]);
  });
});

describe("the section heading", () => {
  const RENAMED = "Brindlecourt";

  it("sends the new heading under the same section key, with the blocks untouched", async () => {
    const { api, user } = open({ [SAVE]: saved() });

    const heading = (await screen.findByRole("textbox", { name: "Section heading" })) as HTMLInputElement;
    await user.clear(heading);
    await user.type(heading, RENAMED);
    expect(saveButton().disabled).toBe(false);

    await user.click(saveButton());
    await waitFor(() => expect(api.writes()).toEqual([SAVE]));
    expect(api.bodyOf("POST", `/api/renders/${KIND}/versions`)).toEqual({
      basedOnVersionId: CURRENT,
      content: { sections: [{ ...CONTENT.sections[0]!, heading: RENAMED }] },
    });
  });

  it("is no change once typed back to what it was", async () => {
    const { api, user } = open();

    const heading = (await screen.findByRole("textbox", { name: "Section heading" })) as HTMLInputElement;
    await user.type(heading, "s");
    expect(saveButton().disabled).toBe(false);

    await user.keyboard("{Backspace}");
    expect(heading.value).toBe("Experience");
    expect(saveButton().disabled).toBe(true);
    expect(api.writes()).toEqual([]);
  });
});

describe("moving a block", () => {
  it("offers no Move up on the first block and no Move down on the last", async () => {
    open();

    const first = within(await block(QUILLSET));
    const last = within(await block(REVIEW));
    expect(first.queryByRole("button", { name: "Move up" })).toBeNull();
    expect(first.getByRole("button", { name: "Move down" })).toBeTruthy();
    expect(last.getByRole("button", { name: "Move up" })).toBeTruthy();
    expect(last.queryByRole("button", { name: "Move down" })).toBeNull();
  });

  it("sends the blocks in the new order, each keeping its id and citations", async () => {
    const { api, user } = open({ [SAVE]: saved() });

    await user.click(within(await block(QUILLSET)).getByRole("button", { name: "Move down" }));

    // The moved block is now last, so its buttons have swapped.
    const moved = within(await block(QUILLSET));
    expect(moved.getByRole("button", { name: "Move up" })).toBeTruthy();
    expect(moved.queryByRole("button", { name: "Move down" })).toBeNull();

    await user.click(saveButton());
    await waitFor(() => expect(api.writes()).toEqual([SAVE]));
    const [quillset, review] = CONTENT.sections[0]!.blocks;
    expect(api.bodyOf("POST", `/api/renders/${KIND}/versions`)).toEqual({
      basedOnVersionId: CURRENT,
      content: { sections: [{ ...CONTENT.sections[0]!, blocks: [review, quillset] }] },
    });
  });

  it("is no change once moved back", async () => {
    const { api, user } = open();

    await user.click(within(await block(QUILLSET)).getByRole("button", { name: "Move down" }));
    expect(saveButton().disabled).toBe(false);

    await user.click(within(await block(QUILLSET)).getByRole("button", { name: "Move up" }));
    expect(saveButton().disabled).toBe(true);
    expect(api.writes()).toEqual([]);
  });
});

describe("moving a block in a longer document", () => {
  const NOTES = "Wrote the Vorbit plinth notes.";
  const HALVENMOOR = "Built Halvenmoor on zentrel.";
  const BRINDLECOURT = "Led the Brindlecourt quillset.";

  const quillset = CONTENT.sections[0]!.blocks[0]!;
  const review = CONTENT.sections[0]!.blocks[1]!;
  const notes = { id: "blk-test-3", kind: "bullet" as const, text: NOTES, factIds: ["fct-test-4"] };
  const halvenmoor = { id: "blk-test-4", kind: "bullet" as const, text: HALVENMOOR, factIds: ["fct-test-5"] };
  const brindlecourt = { id: "blk-test-5", kind: "bullet" as const, text: BRINDLECOURT, factIds: ["fct-test-6"] };

  const experience = { key: "experience", heading: "Experience", blocks: [quillset, review, notes] };
  const projects = { key: "projects", heading: "Projects", blocks: [halvenmoor, brindlecourt] };

  const openLonger = (routes: Routes = {}) =>
    open({
      [`GET /api/renders/${KIND}/versions/${CURRENT}`]: { ...STORED, content: { sections: [experience, projects] } },
      ...routes,
    });

  it("offers both moves on a middle block and sends it where it was moved", async () => {
    const { api, user } = openLonger({ [SAVE]: saved() });

    const middle = within(await block(REVIEW));
    expect(middle.getByRole("button", { name: "Move up" })).toBeTruthy();
    expect(middle.getByRole("button", { name: "Move down" })).toBeTruthy();

    await user.click(middle.getByRole("button", { name: "Move up" }));
    await user.click(saveButton());

    await waitFor(() => expect(api.writes()).toEqual([SAVE]));
    expect(api.bodyOf("POST", `/api/renders/${KIND}/versions`)).toEqual({
      basedOnVersionId: CURRENT,
      content: { sections: [{ ...experience, blocks: [review, quillset, notes] }, projects] },
    });
  });

  it("keeps each block within its own section", async () => {
    const { api, user } = openLonger({ [SAVE]: saved() });

    // The last block of one section and the first of the next sit side by side
    // on the page, but neither can cross the heading between them.
    expect(within(await block(NOTES)).queryByRole("button", { name: "Move down" })).toBeNull();
    const first = within(await block(HALVENMOOR));
    expect(first.queryByRole("button", { name: "Move up" })).toBeNull();

    await user.click(first.getByRole("button", { name: "Move down" }));
    await user.click(saveButton());

    await waitFor(() => expect(api.writes()).toEqual([SAVE]));
    expect(api.bodyOf("POST", `/api/renders/${KIND}/versions`)).toEqual({
      basedOnVersionId: CURRENT,
      content: { sections: [experience, { ...projects, blocks: [brindlecourt, halvenmoor] }] },
    });
  });
});

describe("a saved edit with warnings", () => {
  it("stays to show them, since they have nowhere else to land", async () => {
    const warning = "A bullet under Qorvane cites a fact filed under another employer.";
    const { api, user, pathname } = open({ [SAVE]: saved([warning]) });

    await user.click(within(await block(REVIEW)).getByRole("button", { name: "Delete" }));
    await user.click(saveButton());

    expect(await screen.findByText("Saved as v4.")).toBeTruthy();
    expect(screen.getByText(warning)).toBeTruthy();
    expect(api.writes()).toEqual([SAVE]);
    expect(pathname()).toBe(PATH);
  });
});

describe("a refused save", () => {
  it("names the facts, keeps the draft, and stays", async () => {
    const { api, user, pathname } = open({
      [SAVE]: new Refusal(422, "unrenderable", "fct-test-1 is Private and never reaches a document (and 1 other).", {
        facts: [
          { factId: "fct-test-1", problem: "private" },
          { factId: "fct-test-2", problem: "generated" },
        ],
      }),
    });

    await user.click(within(await block(REVIEW)).getByRole("button", { name: "Delete" }));
    await user.click(saveButton());

    expect((await screen.findByRole("alert")).textContent).toBe(
      "fct-test-1 is Private and never reaches a document (and 1 other).",
    );
    expect(toneOf(screen.getByRole("alert"))).toBe("generated-text");
    expect(screen.getByText("Remove the citation, or delete the block, and save again.")).toBeTruthy();
    // The draft survived the refusal: the deleted block is still gone.
    expect(screen.queryByText(REVIEW)).toBeNull();
    expect(saveButton().disabled).toBe(false);
    expect(api.writes()).toEqual([SAVE]);
    expect(pathname()).toBe(PATH);
  });

  it("offers a reload when the version was replaced underneath the editor", async () => {
    const { user } = open({
      [SAVE]: new Refusal(409, "conflict", "This is no longer the current version.", {
        currentVersionId: "ver-test-4",
      }),
    });

    await user.click(within(await block(REVIEW)).getByRole("button", { name: "Delete" }));
    await user.click(saveButton());

    expect((await screen.findByRole("alert")).textContent).toBe("This is no longer the current version.");
    expect(toneOf(screen.getByRole("alert"))).toBe("text-dim");
    expect(screen.getByRole("button", { name: "Reload and edit again" })).toBeTruthy();
  });

  it("says so and keeps the draft when the server cannot be reached", async () => {
    const { api, user, pathname } = open({
      [SAVE]: () => {
        throw new TypeError("Failed to fetch");
      },
    });

    await user.click(within(await block(REVIEW)).getByRole("button", { name: "Delete" }));
    await user.click(saveButton());

    expect((await screen.findByRole("alert")).textContent).toBe(
      "The server could not be reached. Try again.",
    );
    expect(screen.queryByText(REVIEW)).toBeNull();
    expect(api.writes()).toEqual([SAVE]);
    expect(pathname()).toBe(PATH);
  });
});

describe("cancelling", () => {
  it("leaves at once when nothing has changed", async () => {
    const { api, user, pathname } = open();

    await block(QUILLSET);
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(pathname()).toBe(`/renders/${KIND}/history`));
    expect(api.writes()).toEqual([]);
  });

  it("asks before discarding a change, and keeps it on Keep editing", async () => {
    const { api, user, pathname } = open();

    await user.click(within(await block(REVIEW)).getByRole("button", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Keep editing" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText(REVIEW)).toBeNull();
    expect(pathname()).toBe(PATH);

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Discard" }));

    await waitFor(() => expect(pathname()).toBe(`/renders/${KIND}/history`));
    expect(api.writes()).toEqual([]);
  });
});
