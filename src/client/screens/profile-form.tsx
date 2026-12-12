/**
 * The profile form.
 *
 * Every render needs a name, so this is the first thing after sign-in and the
 * only thing reachable until it is done. Abandoning it costs nothing: nothing
 * is saved until the whole form is valid, and the form is here again next time.
 *
 * Calendar fields collect MONTH AND YEAR ONLY. The day is pinned to `01` and is
 * never displayed (`docs/04-database-schema.md` §0). The date of birth is the
 * exception: a real day, which the 履歴書 prints and computes age from.
 */
import { useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ApiError, useProfile, useSaveProfile, type Profile } from "../api";
import { Button, Panel, Select } from "../components/ui";
import { ProfilePhoto } from "../components/profile-photo";
import { ConnectedApps } from "../components/connected-apps";
import { fromMonth, toMonth } from "~/shared/calendar";

interface FieldSpec {
  name: string;
  label: string;
  hint?: string;
  type?: "text" | "email" | "month" | "date" | "tel" | "url";
  optional?: boolean;
  /** The on-screen keyboard a phone offers. */
  inputMode?: "text" | "tel" | "numeric" | "email" | "url";
  /** The browser's autofill token (WHATWG autocomplete). */
  autoComplete?: string;
  maxLength?: number;
  /** Browser-side check; the server repeats it. Full-width digits pass, the server folds them. */
  pattern?: string;
}

const TEXT_MAX = 200;
const DASHES = "\\-－ー\\u2010-\\u2015\\u2212";
const PHONE_PATTERN = `[+＋]?[0-9０-９\\s${DASHES}\\(\\)（）]+`;
const POSTAL_PATTERN = `〒?\\s*[0-9０-９]{3}[${DASHES}]?[0-9０-９]{4}`;

const IDENTITY: FieldSpec[] = [
  { name: "familyNameKanji", label: "姓 · Family name", autoComplete: "family-name", maxLength: TEXT_MAX },
  { name: "givenNameKanji", label: "名 · Given name", autoComplete: "given-name", maxLength: TEXT_MAX },
  { name: "familyNameKana", label: "せい · Family name (kana)", hint: "Hiragana.", maxLength: TEXT_MAX },
  { name: "givenNameKana", label: "めい · Given name (kana)", hint: "Hiragana.", maxLength: TEXT_MAX },
  { name: "nameLatin", label: "Name in Latin script", hint: "As it appears on the English résumé.", maxLength: TEXT_MAX },
  { name: "dateOfBirth", label: "生年月日 · Date of birth", type: "date", autoComplete: "bday", hint: "Year, month and day." },
  { name: "gender", label: "性別 · Gender", optional: true },
];

const CONTACT: FieldSpec[] = [
  { name: "phone", label: "電話番号 · Phone", type: "tel", inputMode: "tel", autoComplete: "tel", maxLength: 30, pattern: PHONE_PATTERN, hint: "Digits, with optional + - ( ) and spaces, e.g. 090-1234-5678." },
  { name: "email", label: "メールアドレス · Email", type: "email", inputMode: "email", autoComplete: "email", maxLength: 254 },
  { name: "postalCode", label: "郵便番号 · Postal code", inputMode: "tel", autoComplete: "postal-code", maxLength: 12, pattern: POSTAL_PATTERN, hint: "Seven digits, e.g. 123-4567." },
  { name: "address", label: "住所 · Address", autoComplete: "street-address", maxLength: TEXT_MAX },
  { name: "addressKana", label: "ふりがな · Address (kana)", hint: "Hiragana.", maxLength: TEXT_MAX },
];

/**
 * The English résumé's header (issue #108). All optional, and none of them the
 * 履歴書 fields above: the résumé phone is a second number, left blank to keep
 * a phone off the résumé, and the address and date of birth have no résumé
 * counterpart at all.
 */
const RESUME: FieldSpec[] = [
  { name: "resumeHeadline", label: "Headline", hint: "Under your name, e.g. Senior Backend Engineer.", optional: true },
  { name: "resumePhone", label: "Phone on the résumé", type: "tel", inputMode: "tel", autoComplete: "tel", maxLength: 30, pattern: PHONE_PATTERN, hint: "Not your 履歴書 phone. Leave it blank to keep a phone off the résumé.", optional: true },
  { name: "resumeCity", label: "City", optional: true },
  { name: "resumeCountry", label: "Country", optional: true },
  { name: "resumeLinkedinUrl", label: "LinkedIn", type: "url", hint: "linkedin.com/in/…", optional: true },
  { name: "resumeGithubUrl", label: "GitHub", type: "url", hint: "github.com/…", optional: true },
  { name: "resumePortfolioUrl", label: "Portfolio or website", type: "url", optional: true },
];

/** The English résumé's page (issue #107). A4 is the default; a reader in the US expects Letter. */
const PAPER_SIZES = [
  { value: "a4", label: "A4" },
  { value: "letter", label: "US Letter" },
];

export function ProfileForm() {
  const existing = useProfile();
  const save = useSaveProfile();
  const navigate = useNavigate();
  const [values, setValues] = useState<Record<string, string>>({});

  const current = existing.data;
  const failure = save.error instanceof ApiError ? save.error : null;
  const invalid = new Set(failure?.fields ?? []);

  const valueOf = (field: FieldSpec) => {
    if (values[field.name] !== undefined) return values[field.name]!;
    const stored = current?.[field.name as keyof Profile];
    if (field.type === "month") return toMonth(stored as string | undefined);
    if (field.type === "date") return typeof stored === "string" ? stored.slice(0, 10) : "";
    return stored === null || stored === undefined ? "" : String(stored);
  };

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body: Record<string, unknown> = {};
    for (const field of [...IDENTITY, ...CONTACT, ...RESUME]) {
      const raw = String(form.get(field.name) ?? "").trim();
      // A month input yields `YYYY-MM`; the day is pinned here and never shown.
      body[field.name] = field.type === "month" ? fromMonth(raw) || null : raw || null;
    }
    body.contactSameAsAddress = true;
    body.paperSize = String(form.get("paperSize") ?? "a4");
    try {
      await save.mutateAsync(body);
      await navigate({ to: "/" });
    } catch {
      // The error is rendered from `save.error`; nothing was saved.
    }
  }

  return (
    <main className="min-h-screen px-20 py-40">
      <div className="mx-auto w-content max-w-full">
        <h1 className="text-page font-semibold tracking-tight text-text-bright">
          {current ? "Your details" : "First, who this record is about"}
        </h1>
        <p className="mt-8 text-ui text-text-dim">
          Every document generated from your record carries your name. The Japanese fields fill
          履歴書 and appear in no other document.
        </p>

        {failure ? (
          <p
            role="alert"
            className="mt-16 border border-border-control rounded-control px-14 py-12 text-small text-text-secondary"
          >
            {failure.message} Nothing was saved.
          </p>
        ) : null}

        <form onSubmit={onSubmit} className="mt-26 grid gap-20">
          <Panel heading="Identity">
            <div className="grid grid-cols-2 gap-16">
              {IDENTITY.map((field) => (
                <Field key={field.name} spec={field} value={valueOf(field)} invalid={invalid.has(field.name)} onChange={(v) => setValues((s) => ({ ...s, [field.name]: v }))} />
              ))}
            </div>
          </Panel>

          <Panel heading="Contact">
            <div className="grid grid-cols-2 gap-16">
              {CONTACT.map((field) => (
                <Field key={field.name} spec={field} value={valueOf(field)} invalid={invalid.has(field.name)} onChange={(v) => setValues((s) => ({ ...s, [field.name]: v }))} />
              ))}
            </div>
          </Panel>

          <ProfilePhoto />

          <Panel heading="On your English résumé">
            <p className="text-small text-text-dim">
              Each of these shows in the résumé header only when it is filled. Your 履歴書 address,
              phone and date of birth never appear on the résumé.
            </p>
            <div className="mt-16 grid grid-cols-2 gap-16">
              {RESUME.map((field) => (
                <Field key={field.name} spec={field} value={valueOf(field)} invalid={invalid.has(field.name)} onChange={(v) => setValues((s) => ({ ...s, [field.name]: v }))} />
              ))}
              <label className="grid gap-6">
                <span className="text-smaller text-text-dim">Paper size</span>
                <Select
                  name="paperSize"
                  value={values.paperSize ?? current?.paperSize ?? "a4"}
                  onChange={(event) => setValues((s) => ({ ...s, paperSize: event.target.value }))}
                  className="min-h-control bg-surface-raised border border-border-control rounded-control px-10 py-8 text-ui text-text-strong outline-none focus:shadow-ring"
                >
                  {PAPER_SIZES.map((size) => (
                    <option key={size.value} value={size.value}>
                      {size.label}
                    </option>
                  ))}
                </Select>
                <span className="text-smaller text-text-faint">The page the downloaded résumé is laid out on.</span>
              </label>
            </div>
          </Panel>

          <div className="flex items-center justify-end gap-12">
            <p className="text-smaller text-text-faint mr-auto">
              You can leave this and come back — nothing is saved until it is complete.
            </p>
            <Button type="submit" variant="primary" className="px-16 py-8">
              {save.isPending ? "Saving…" : "Save and continue"}
            </Button>
          </div>
        </form>

        {/* Saved on its own, apart from the form, and only once there is a profile to be signed in as. */}
        {current ? (
          <div className="mt-20">
            <ConnectedApps />
          </div>
        ) : null}
      </div>
    </main>
  );
}

const today = new Date().toISOString().slice(0, 10);

function Field({
  spec,
  value,
  invalid,
  onChange,
}: {
  spec: FieldSpec;
  value: string;
  invalid: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <label className="grid gap-6">
      <span className="text-smaller text-text-dim">
        {spec.label}
        {spec.optional ? <span className="text-text-faint"> · optional</span> : null}
      </span>
      <input
        name={spec.name}
        // A web address is checked by the server, which also accepts one typed
        // without `https://`; the browser's own `url` check would refuse that.
        type={spec.type === "url" ? "text" : (spec.type ?? "text")}
        inputMode={spec.inputMode ?? (spec.type === "url" ? "url" : undefined)}
        autoComplete={spec.autoComplete}
        maxLength={spec.maxLength}
        pattern={spec.pattern}
        title={spec.pattern ? spec.hint : undefined}
        max={spec.type === "date" ? today : undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={invalid}
        className={`bg-surface-raised border rounded-control px-10 py-8 text-ui text-text-strong outline-none focus:shadow-ring ${
          invalid ? "border-removed" : "border-border-control"
        }`}
      />
      {invalid ? (
        <span className="text-smaller text-removed">
          {spec.optional ? "Check this field." : "This field is required."}
        </span>
      ) : spec.hint ? (
        <span className="text-smaller text-text-faint">{spec.hint}</span>
      ) : null}
    </label>
  );
}
