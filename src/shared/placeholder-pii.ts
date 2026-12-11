/**
 * Profile values that only hold a field's place (issue #177).
 *
 * The 2026-11-14 review found a stored 履歴書 profile reading `000-0000-0000`
 * for a phone number and 「（未入力）」 or 「みにゅうりょく」 for text. The profile
 * form requires those fields, so a filler is how a form gets saved before the
 * real value is to hand; nothing then stopped it reaching a signed document.
 * The 履歴書 is refused with these fields named, before generation and before
 * its file is built. Saving the profile is not refused: a filler there is how
 * the author gets past the form today, and the document is where it does harm.
 *
 * A plausibility check, not a validator: it names what is plainly a filler and
 * passes anything that could be real.
 */

/** The 履歴書 identity fields this reads, by profile column name. */
export interface PlaceholderCandidate {
  familyNameKanji?: string | null;
  givenNameKanji?: string | null;
  familyNameKana?: string | null;
  givenNameKana?: string | null;
  phone?: string | null;
  postalCode?: string | null;
  address?: string | null;
  addressKana?: string | null;
  contactSameAsAddress?: boolean | null;
  contactPostalCode?: string | null;
  contactAddress?: string | null;
}

/** A whole value that only says it is missing: 未入力, なし, TBD, xxx, a row of dashes or circles. */
const FILLER_TEXT =
  /^[\s(（[［「【]*(?:未入力|みにゅうりょく|ミニュウリョク|未記入|みきにゅう|未定|みてい|なし|無し|ダミー|だみー|テスト|てすと|サンプル|test|dummy|sample|placeholder|tbd|tba|n\/?a|none|x{2,}|ｘ{2,}|[-ー－―‐…・.。]+|[○〇●◯×＊*]+)[\s)）\]］」】]*$/iu;

/** 未入力 anywhere in a value is a filler however it is dressed: 「住所（未入力）」. */
const FILLER_INSIDE = /未入力|みにゅうりょく|ミニュウリョク|未記入/u;

export function isFillerText(value: string | null | undefined): boolean {
  const text = value?.trim() ?? "";
  return text !== "" && (FILLER_TEXT.test(text) || FILLER_INSIDE.test(text));
}

/**
 * A phone number nobody has: every digit the same (000-0000-0000), or a real
 * prefix with nothing after it (090-0000-0000), or a counted run (0123456789).
 */
export function isFillerPhone(value: string | null | undefined): boolean {
  const text = value?.trim() ?? "";
  if (text === "") return false;
  if (isFillerText(text)) return true;
  const digits = text.replace(/\D/gu, "");
  if (digits.length === 0) return false;
  if (/^(\d)\1*$/u.test(digits)) return true;
  if (digits.length >= 10 && /^0+$/u.test(digits.slice(-8))) return true;
  return digits.length >= 8 && ("01234567890".includes(digits) || "98765432109".includes(digits));
}

/** A postal code of one digit repeated: 000-0000, 999-9999. 100-0000 is a real code and passes. */
export function isFillerPostalCode(value: string | null | undefined): boolean {
  const text = value?.trim() ?? "";
  if (text === "") return false;
  if (isFillerText(text)) return true;
  const digits = text.replace(/\D/gu, "");
  return digits.length > 0 && (/^(\d)\1*$/u.test(digits) || digits === "1234567");
}

/**
 * The fields of `profile` holding a filler, by column name, in the form's
 * order. The contact address is read only when it is not the same as the
 * address, since otherwise the 履歴書 never prints it.
 */
export function placeholderFields(profile: PlaceholderCandidate): (keyof PlaceholderCandidate)[] {
  const text = ["familyNameKanji", "givenNameKanji", "familyNameKana", "givenNameKana"] as const;
  const out: (keyof PlaceholderCandidate)[] = text.filter((field) => isFillerText(profile[field]));
  if (isFillerPhone(profile.phone)) out.push("phone");
  if (isFillerPostalCode(profile.postalCode)) out.push("postalCode");
  if (isFillerText(profile.address)) out.push("address");
  if (isFillerText(profile.addressKana)) out.push("addressKana");
  if (profile.contactSameAsAddress === false) {
    if (isFillerPostalCode(profile.contactPostalCode)) out.push("contactPostalCode");
    if (isFillerText(profile.contactAddress)) out.push("contactAddress");
  }
  return out;
}

/** The refusal's sentence, naming the fields as the profile form labels them. */
export function placeholderMessage(fields: readonly (keyof PlaceholderCandidate)[]): string {
  const labels: Record<keyof PlaceholderCandidate, string> = {
    familyNameKanji: "family name",
    givenNameKanji: "given name",
    familyNameKana: "family name (kana)",
    givenNameKana: "given name (kana)",
    phone: "phone",
    postalCode: "postal code",
    address: "address",
    addressKana: "address (kana)",
    contactSameAsAddress: "contact address",
    contactPostalCode: "contact postal code",
    contactAddress: "contact address",
  };
  return `The 履歴書 would print a placeholder for your ${fields.map((f) => labels[f]).join(", ")}. Enter the real value in your profile first.`;
}
