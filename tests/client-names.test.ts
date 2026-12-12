/**
 * Clients not cleared to be named (issue #177): which names count, and when a
 * document writes one. Every name is invented.
 */
import { describe, expect, it } from "vitest";
import { clientDefect, unnamedClients, writesName } from "~/render/client-names";

describe("the names no document may write", () => {
  it("are every spelling on every project not cleared, once each", () => {
    expect(unnamedClients([
      { clientNames: "架空重工\n Kakuu Heavy \n\n", clientIsNamed: false },
      { clientNames: "Kakuu Heavy", clientIsNamed: false },
      { clientNames: "Named Corp", clientIsNamed: true },
      { clientNames: null, clientIsNamed: false },
    ])).toEqual(["架空重工", "Kakuu Heavy"]);
  });
});

describe("a name written", () => {
  it("is found whatever its case or width", () => {
    expect(writesName("Migrated KAKUU HEAVY's ledger", "Kakuu Heavy")).toBe(true);
    expect(writesName("ＫＡＫＵＵの基盤", "Kakuu")).toBe(true);
    expect(writesName("架空重工株式会社の基盤刷新", "架空重工")).toBe(true);
  });

  it("is a whole word when it is Latin, and not inside another", () => {
    expect(writesName("Ran a kaizen programme", "Kai")).toBe(false);
    expect(writesName("For Kai, a retailer", "Kai")).toBe(true);
    expect(writesName("Built on A.I.", "A.I.")).toBe(true);
  });

  it("makes a defect in a heading or a block, and none when nothing is withheld", () => {
    const content = (heading: string, text: string) => ({ sections: [{ key: "k", heading, blocks: [{ id: "b", kind: "bullet" as const, text, factIds: [] }] }] });
    expect(clientDefect(content("Projects", "Rebuilt a ledger"), ["Kakuu"])).toBeNull();
    expect(clientDefect(content("Projects", "Rebuilt Kakuu's ledger"), ["Kakuu"])).toBe("client_named");
    expect(clientDefect(content("Kakuu ledger", "Rebuilt a ledger"), ["Kakuu"])).toBe("client_named");
    expect(clientDefect(content("Projects", "Rebuilt Kakuu's ledger"), [])).toBeNull();
  });
});
