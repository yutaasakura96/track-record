/**
 * The 職務経歴書's skills on screen (issue #177): the two-column table its
 * file sets, not labelled lines. A page stored before the cells were kept
 * still reads as lines. All fixtures are invented.
 */
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { DocumentPage } from "~/client/components/document-page";
import type { SentPage } from "~/render/sent-page";

const page = (blocks: SentPage["sections"][number]["blocks"]): SentPage => ({
  title: "職務経歴書",
  stamp: "2026年12月11日現在",
  name: "架空 花子",
  contact: [],
  sections: [{ heading: "活かせるスキル・経験", blocks }],
});

const SKILLS: SentPage["sections"][number]["blocks"] = [
  { kind: "row", text: "言語：Go、TypeScript を業務で5年", factIds: ["f1"], cells: ["言語", "Go、TypeScript を業務で5年"] },
  { kind: "row", text: "基盤：Kubernetes の運用", factIds: ["f2"], cells: ["基盤", "Kubernetes の運用"] },
];

describe("the skills section of a 職務経歴書", () => {
  it("is a table: label | description, one row each", () => {
    render(<DocumentPage page={page(SKILLS)} language="ja" />);
    const rows = within(screen.getByRole("table")).getAllByRole("row");
    expect(rows.map((row) => [...row.querySelectorAll("th, td")].map((cell) => cell.textContent))).toEqual([
      ["言語", "Go、TypeScript を業務で5年"],
      ["基盤", "Kubernetes の運用"],
    ]);
    expect(screen.getByRole("rowheader", { name: "言語" })).toBeTruthy();
  });

  it("reads as lines on a page stored before cells were kept", () => {
    render(<DocumentPage page={page(SKILLS.map(({ cells: _cells, ...line }) => line))} language="ja" />);
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText("言語：Go、TypeScript を業務で5年")).toBeTruthy();
  });

  it("keeps each description a button that opens what stands behind it, inside its table", () => {
    let selected: string | null = null;
    const { rerender } = render(
      <DocumentPage page={page(SKILLS)} language="ja" trace={{ selected, onSelect: (key) => (selected = key), behind: (block) => <p>facts: {block.factIds?.join(",")}</p> }} />,
    );
    const table = screen.getByRole("table");
    fireEvent.click(within(table).getByRole("button", { name: "Kubernetes の運用" }));
    expect(selected).toBe("0.1");
    rerender(
      <DocumentPage page={page(SKILLS)} language="ja" trace={{ selected, onSelect: (key) => (selected = key), behind: (block) => <p>facts: {block.factIds?.join(",")}</p> }} />,
    );
    expect(within(table).getByText("facts: f2")).toBeTruthy();
  });
});
