/**
 * Small form primitives shared by the editor sections.
 *
 * Every input is labelled and linked to its error message, so the form is
 * usable with a screen reader and easy to target from tests.
 */
import { useEffect, useState, type ReactNode } from "react";

// The focus ring is slate-500, not slate-200: a 2 px ring has to reach 3:1
// against the field, and the old light ring was nearly invisible (WCAG 1.4.11).
const inputBase =
  "w-full rounded-md border bg-white px-2.5 py-1.5 text-sm text-slate-900 shadow-sm outline-none transition focus:ring-2 focus:ring-slate-500";

function inputClasses(error?: string): string {
  return `${inputBase} ${error ? "border-red-400 focus:border-red-500" : "border-slate-300 focus:border-slate-500"}`;
}

interface FieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  placeholder?: string;
  type?: "text" | "email" | "tel" | "url";
  autoComplete?: string;
}

export function TextField({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  placeholder,
  type = "text",
  autoComplete,
}: FieldProps) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-slate-600">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={inputClasses(error)}
      />
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-slate-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

interface AreaProps extends FieldProps {
  rows?: number;
}

export function TextAreaField({ id, label, value, onChange, error, hint, placeholder, rows = 3 }: AreaProps) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-slate-600">
        {label}
      </label>
      <textarea
        id={id}
        rows={rows}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`${inputClasses(error)} resize-y leading-relaxed`}
      />
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-slate-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

interface LinesFieldProps {
  id: string;
  label: string;
  lines: string[];
  onChange: (lines: string[]) => void;
  error?: string;
  placeholder?: string;
}

/**
 * A list of lines, one per row. Blank lines are kept while typing and skipped
 * when the resume is rendered, so nothing the user typed disappears.
 */
export function LinesField({ id, label, lines, onChange, error, placeholder }: LinesFieldProps) {
  return (
    <TextAreaField
      id={id}
      label={label}
      value={lines.join("\n")}
      onChange={(value) => onChange(value.split("\n"))}
      hint="One per line."
      error={error}
      placeholder={placeholder}
      rows={lines.length > 3 ? Math.min(lines.length + 1, 8) : 3}
    />
  );
}

interface ButtonProps {
  children: ReactNode;
  onClick: () => void;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  type?: "button" | "submit";
  disabled?: boolean;
  title?: string;
  className?: string;
  /** Stable hook for end-to-end tests. */
  testId?: string;
  /** Stable hook for focus management (adding and removing list entries). */
  id?: string;
}

const variants = {
  primary: "bg-slate-900 text-white hover:bg-slate-700 disabled:bg-slate-400",
  secondary: "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
  danger: "border border-red-200 bg-white text-red-700 hover:bg-red-50",
  ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-800",
} as const;

export function Button({
  children,
  onClick,
  variant = "secondary",
  type = "button",
  disabled,
  title,
  className = "",
  testId,
  id,
}: ButtonProps) {
  return (
    <button
      type={type}
      id={id}
      data-testid={testId}
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`inline-flex items-center justify-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition focus-visible:ring-2 focus-visible:ring-slate-500 focus-visible:ring-offset-1 disabled:opacity-50 ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

interface IconButtonProps {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
  /** Stable hook for focus management (adding and removing list entries). */
  id?: string;
}

export function IconButton({ label, onClick, disabled, children, id }: IconButtonProps) {
  return (
    <button
      type="button"
      id={id}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="rounded p-1 text-slate-600 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:ring-2 focus-visible:ring-slate-500 disabled:opacity-30 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}

/**
 * Moves focus to an element by id after the next render.
 *
 * Removing the entry whose button had focus, or adding an entry at the end of a
 * list, otherwise drops focus onto <body> and a keyboard user has to tab back
 * from the top of the page. The element is looked up after the render that
 * actually contains it, so this works for nodes that are only created by the
 * change being handled.
 */
export function useFocusRequest(): (id: string) => void {
  const [target, setTarget] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    document.getElementById(target)?.focus();
    setTarget(null);
  }, [target]);

  return setTarget;
}

export function TwoColumns({ children }: { children: ReactNode }) {
  return <div className="grid gap-3 sm:grid-cols-2">{children}</div>;
}

/** Card used for each resume section in the editor. */
export function SectionCard({
  title,
  description,
  actions,
  children,
  testId,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  /** Stable hook for end-to-end tests; titles change as the user types. */
  testId?: string;
}) {
  return (
    <section data-testid={testId} className="rounded-lg border border-slate-200 bg-white shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          {description && <p className="text-xs text-slate-600">{description}</p>}
        </div>
        {actions && <div className="flex items-center gap-1">{actions}</div>}
      </header>
      <div className="space-y-4 px-4 py-4">{children}</div>
    </section>
  );
}
