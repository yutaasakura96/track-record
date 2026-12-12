/**
 * The small component kit, styled from `docs/05-design-system.md`.
 *
 * Two rules the document makes structural and this file makes visible:
 * **a disabled control always states why**, and **green, amber and red are
 * never decorative** — they mean Measured/added, Generated/blocked, and removed.
 */
import type { ButtonHTMLAttributes, KeyboardEvent, ReactNode, Ref, SelectHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "bare";

const VARIANTS: Record<Variant, string> = {
  primary:
    "max-phone:min-h-control bg-accent text-on-accent px-12 py-6 rounded-control text-button font-medium hover:bg-accent-hover",
  secondary:
    "max-phone:min-h-control border border-border-strong text-text-secondary px-14 py-8 rounded-control text-button font-medium hover:bg-hover",
  ghost:
    "max-phone:min-h-control border border-border-strong text-text-muted px-10 py-6 rounded-control text-small font-medium hover:bg-hover hover:text-text-secondary",
  bare: "text-text-dim px-6 py-4 rounded-chip text-smaller hover:bg-border hover:text-text-secondary",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  /**
   * Why the control is disabled. REQUIRED whenever `disabled` is set — a
   * disabled control without a stated reason is not permitted (`docs/05` §6).
   */
  disabledReason?: string;
  ref?: Ref<HTMLButtonElement>;
}

export function Button({
  variant = "secondary",
  disabled,
  disabledReason,
  className = "",
  children,
  ...rest
}: ButtonProps) {
  if (disabled && !disabledReason) {
    throw new Error("A disabled control must state why it is disabled (docs/05 §6).");
  }
  const base = "motion-surface whitespace-nowrap";
  const off = "bg-disabled-bg text-text-faint border border-border-control";
  return (
    <button
      {...rest}
      disabled={disabled}
      title={disabled ? disabledReason : rest.title}
      className={`${base} ${disabled ? `${off} ${variant === "bare" ? "" : "max-phone:min-h-control"} px-12 py-6 rounded-control text-button font-medium` : VARIANTS[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

/** Mono is for machine facts only — line references, counts, filenames, statuses. */
export function Mono({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`font-mono text-mono-label tracking-mono uppercase ${className}`}>
      {children}
    </span>
  );
}

/**
 * An IDENTIFIER, which is a different type role from a mono label and not a
 * variant of one. `Mono` is uppercase by definition (`docs/05` §2), and that is
 * right for `EDITED BY HAND` and wrong for `fct_9kQxZm4TbNrJw2Ld`: a fact id is
 * case-sensitive, so uppercasing it renders a string that matches nothing. An
 * author reads these off a refusal to go find the fact, which is the whole
 * reason the refusal names them.
 *
 * Set at the body size around it rather than the 9.5px label size, because this
 * is meant to be read and copied rather than scanned, and `select-all` so one
 * click takes the whole id and not a word of it.
 */
export function MonoId({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`font-mono text-smaller select-all ${className}`}>{children}</span>;
}

export function Chip({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`inline-flex items-center bg-chip border border-border-control rounded-chip px-6 py-2 font-mono text-micro text-text-dim ${className}`}
    >
      {children}
    </span>
  );
}

export interface Segment<T extends string> {
  value: T;
  label: string;
  /**
   * The semantic tone of THIS value, not of the control. `neutral` is for a
   * choice that carries no provenance or disclosure meaning: a view, a theme.
   */
  tone: "measured" | "accent" | "generated" | "restricted" | "private" | "neutral";
  /** What choosing this value means, in a sentence, for a reader hovering it. */
  hint?: string;
}

const TONES: Record<Segment<string>["tone"], string> = {
  measured: "bg-add-idle text-measured-text",
  accent: "bg-mark-selected text-accent-text",
  generated: "bg-generated-mark text-generated-text",
  restricted: "bg-restricted-bg text-restricted",
  private: "bg-private-bg text-private",
  neutral: "bg-hover text-text-strong",
};

/** Arrow keys that move within a radio group, and by how much. */
const STEP: Record<string, number> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

/**
 * A WAI-ARIA radio group, which means **one tab stop, arrow keys inside it**.
 *
 * It was `role="radiogroup"` with `role="radio"` children and neither of those
 * behaviours: every radio carried `tabIndex 0` and there was no `onKeyDown`, so
 * each card contributed six tab stops instead of two and ArrowRight did nothing
 * (issue #8). Two of the 11-card screen's 103 tab stops out of every three were
 * this control.
 *
 * Roving tabindex: exactly the checked radio is tabbable. Selection follows
 * focus, as the pattern specifies for a radio group — arrowing onto a value
 * chooses it, which is what makes a group operable without a second keystroke.
 */
export function SegmentedControl<T extends string>({
  label,
  value,
  segments,
  onChange,
  showLabel = true,
}: {
  label: string;
  value: T;
  segments: Segment<T>[];
  onChange: (value: T) => void;
  /** False where the control sits in a strip that has no room for a label column. It keeps its name. */
  showLabel?: boolean;
}) {
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = segments.findIndex((s) => s.value === value);
    const next =
      event.key in STEP
        ? (Math.max(0, current) + STEP[event.key]! + segments.length) % segments.length
        : event.key === "Home"
          ? 0
          : event.key === "End"
            ? segments.length - 1
            : null;
    if (next === null) return;

    // The card above listens for the same arrows to move between facts. Inside
    // a radio group they belong to the group, and only to it.
    event.preventDefault();
    event.stopPropagation();
    onChange(segments[next]!.value);
    const radios = event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]');
    radios[next]?.focus();
  };

  return (
    <div className="flex items-center gap-8">
      {showLabel ? (
        <span className="text-mono-label font-mono uppercase tracking-mono text-text-faint w-60 shrink-0">
          {label}
        </span>
      ) : null}
      <div
        role="radiogroup"
        aria-label={label}
        onKeyDown={move}
        className="flex gap-2 p-2 bg-surface-raised border border-border-control rounded-control"
      >
        {segments.map((segment) => {
          const active = segment.value === value;
          return (
            <button
              key={segment.value}
              type="button"
              role="radio"
              aria-checked={active}
              tabIndex={active ? 0 : -1}
              title={segment.hint}
              onClick={() => onChange(segment.value)}
              className={`px-8 py-4 rounded-chip text-micro font-medium motion-tone ${
                active
                  ? `${TONES[segment.tone]} shadow-ring`
                  : "text-text-dim hover:text-text-secondary"
              }`}
            >
              {segment.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** 4px inline, beside a count; 8px in the extraction progress block (`docs/05` §7). */
export function ProgressBar({
  value,
  size = "inline",
  className = "",
}: {
  value: number;
  size?: "inline" | "block";
  className?: string;
}) {
  return (
    <div
      className={`${size === "block" ? "h-8" : "h-4"} bg-progress-track rounded-mark overflow-hidden ${className}`}
    >
      <div
        className="h-full bg-accent motion-progress"
        style={{ width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` }}
      />
    </div>
  );
}

export function Panel({
  heading,
  action,
  children,
  className = "",
}: {
  heading?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`bg-surface-raised border border-border rounded-panel px-16 py-14 ${className}`}
    >
      {(heading || action) && (
        <header className="flex items-center justify-between max-phone:flex-wrap max-phone:gap-12 mb-12">
          {heading && (
            <h2 className="text-panel font-semibold tracking-snug text-text-strong">{heading}</h2>
          )}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function FilterPill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`px-8 py-4 rounded-control text-smaller motion-tone border ${
        active
          ? "bg-hover border-border-active text-text-secondary"
          : "border-transparent text-text-dim hover:text-text-secondary"
      }`}
    >
      {children}
    </button>
  );
}

export function Dot({ tone }: { tone: "measured" | "accent" | "generated" | "removed" | "muted" }) {
  const colors = {
    measured: "bg-measured",
    accent: "bg-accent",
    generated: "bg-generated",
    removed: "bg-removed",
    muted: "bg-text-ghost",
  } as const;
  return <span className={`inline-block size-6 rounded-full ${colors[tone]}`} aria-hidden />;
}

export function Notice({ tone, children }: { tone: "generated" | "neutral"; children: ReactNode }) {
  const styles =
    tone === "generated"
      ? "bg-generated-mark border-generated-rule text-generated-text"
      : "bg-surface-raised border-border-control text-text-dim";
  return (
    <p className={`border rounded-control px-10 py-8 text-smaller ${styles}`}>{children}</p>
  );
}

export function Spinner({ label }: { label: string }) {
  // Nothing animates on load, and no spinner outlives the work it represents:
  // this is a text status, not a decoration (`docs/05` §8).
  return <p className="text-smaller text-text-dim">{label}</p>;
}

/**
 * The one native `<select>` in the client. It owns the control's height, which
 * Chrome does not take from a select's line height (it gave 33px, `docs/05`
 * "Form control height"): `form` is a form control's 36px, `inline` the 28px of
 * a control standing in a card's label rows. Three fixes in September (dabdfbb,
 * b7000ce, 183e5c6) each added that height to one copy of a hand-written select
 * class, so `npm run lint` now refuses a raw `<select>` anywhere but here
 * (`scripts/check-design-tokens.mjs`, rule `no-raw-select`). The rest of the
 * look stays the caller's, which is where its variants (invalid, disabled,
 * full width) already live.
 */
export function Select({
  height = "form",
  className = "",
  ref,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { height?: "form" | "inline"; ref?: Ref<HTMLSelectElement> }) {
  const minimum = height === "inline" ? "min-h-control-inline" : "min-h-control";
  return <select ref={ref} {...props} className={`${minimum} ${className}`.trim()} />;
}
