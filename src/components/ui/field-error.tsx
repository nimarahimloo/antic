"use client";

import * as React from "react";
import { TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Shared form-field error pattern (ux-writing + ui-ux-pro-max):
 * - Inline errors under each invalid field, referenced by the input via
 *   `aria-invalid` + `aria-describedby` (see `describedBy`).
 * - A focusable summary at the top of the form (`role="alert"`,
 *   `tabIndex={-1}`) that receives focus after a failed submit; each item
 *   focuses its field. Inline errors are retained alongside the summary.
 * - Error text uses foreground (not low-contrast destructive) with a
 *   destructive icon, so meaning never relies on color alone.
 */

export interface FieldErrorItem {
  fieldId: string;
  message: string;
}

/** Join non-empty ids for aria-describedby; undefined when there are none. */
export function describedBy(...ids: Array<string | undefined | false>): string | undefined {
  const list = ids.filter((id): id is string => Boolean(id));
  return list.length ? list.join(" ") : undefined;
}

/** Focus `ref` whenever `signal` changes to a positive value (failed submit). */
export function useFocusSignal(
  ref: React.RefObject<HTMLElement | null>,
  signal: number,
): void {
  React.useEffect(() => {
    if (signal > 0) ref.current?.focus();
  }, [signal, ref]);
}

function focusField(fieldId: string) {
  document.getElementById(fieldId)?.focus();
}

export const FieldErrorSummary = React.forwardRef<
  HTMLDivElement,
  {
    id?: string;
    /** Heading shown above the list. Defaults to a generic correction prompt. */
    title?: string;
    /** Generic (e.g. server) error message when no field items are available. */
    message?: string;
    items?: FieldErrorItem[];
    className?: string;
  }
>(function FieldErrorSummary(
  { id, title = "برای ادامه، موارد زیر را درست کنید:", message, items = [], className },
  ref,
) {
  if (!message && items.length === 0) return null;
  return (
    <div
      id={id}
      ref={ref}
      role="alert"
      tabIndex={-1}
      className={cn(
        "rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 outline-none focus:ring-2 focus:ring-ring/70",
        className,
      )}
    >
      <p className="flex items-center gap-2 font-body text-sm font-bold text-foreground">
        <TriangleAlert className="h-4 w-4 shrink-0 text-destructive" aria-hidden />
        {title}
      </p>
      {message ? (
        <p className="mt-1.5 font-body text-sm leading-6 text-foreground">{message}</p>
      ) : null}
      {items.length > 0 ? (
        <ul className="mt-1.5 space-y-1">
          {items.map((item) => (
            <li key={item.fieldId}>
              <button
                type="button"
                onClick={() => focusField(item.fieldId)}
                className="text-start font-body text-sm leading-6 text-foreground underline decoration-destructive/60 underline-offset-4 transition-colors hover:text-primary"
              >
                {item.message}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
});

export function FieldError({
  id,
  children,
  className,
}: {
  id: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p id={id} className={cn("mt-1.5 flex items-start gap-1.5 font-body text-xs leading-5 text-foreground", className)}>
      <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" aria-hidden />
      <span>{children}</span>
    </p>
  );
}
