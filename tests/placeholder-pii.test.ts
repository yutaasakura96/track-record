/**
 * Placeholder PII (issue #177): a filler where a 履歴書 field belongs is named,
 * and anything that could be real passes. Every value is invented.
 */
import { describe, expect, it } from "vitest";
import { isFillerPhone, isFillerPostalCode, isFillerText, placeholderFields } from "~/shared/placeholder-pii";

describe("a placeholder", () => {
  it("is a phone number nobody has", () => {
    for (const phone of ["000-0000-0000", "090-0000-0000", "+81 80-0000-0000", "0123456789", "1111-1111", "（未入力）"]) {
      expect(isFillerPhone(phone), phone).toBe(true);
    }
    for (const phone of ["090-0000-1234", "+81 90-0000-9999", "03-1234-5678", "", null]) {
      expect(isFillerPhone(phone), String(phone)).toBe(false);
    }
  });

  it("is a postal code of one digit repeated, and not a real code full of zeros", () => {
    expect(isFillerPostalCode("000-0000")).toBe(true);
    expect(isFillerPostalCode("９９９-９９９９".normalize("NFKC"))).toBe(true);
    expect(isFillerPostalCode("100-0000")).toBe(false);
    expect(isFillerPostalCode("150-0001")).toBe(false);
  });

  it("is text that only says it is missing", () => {
    for (const text of ["（未入力）", "未入力", "みにゅうりょく", "住所（未入力）", "なし", "TBD", "xxx", "---", "ーー", "○○○", "ダミー"]) {
      expect(isFillerText(text), text).toBe(true);
    }
    for (const text of ["架空県架空市架空町1-2-3", "かくう", "なしもと", "テストウ", "", null]) {
      expect(isFillerText(text), String(text)).toBe(false);
    }
  });

  it("is named by field, the contact address only when it is printed", () => {
    const profile = {
      familyNameKanji: "架空",
      givenNameKanji: "未入力",
      familyNameKana: "かくう",
      givenNameKana: "みにゅうりょく",
      phone: "000-0000-0000",
      postalCode: "150-0001",
      address: "架空県架空市1-2-3",
      addressKana: "かくうけん かくうし",
      contactSameAsAddress: true,
      contactPostalCode: "000-0000",
      contactAddress: "未入力",
    };
    expect(placeholderFields(profile)).toEqual(["givenNameKanji", "givenNameKana", "phone"]);
    expect(placeholderFields({ ...profile, contactSameAsAddress: false })).toEqual([
      "givenNameKanji", "givenNameKana", "phone", "contactPostalCode", "contactAddress",
    ]);
  });
});
