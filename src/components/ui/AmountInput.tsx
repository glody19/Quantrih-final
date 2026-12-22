import React, { useState } from "react";
import { intlLocale } from "../../i18n";

/**
 * Reads an amount as people type it: "1,000,000", "1 000 000", "4.5" or "4,5".
 * A separator that is repeated, or that groups three digits in the current language, is a
 * thousands separator; any other one is the decimal mark (phone keypads may only offer a comma).
 */
export function parseAmount(text: string, locale: string): number {
  const s = text.replace(/[^\d.,]/g, "");
  const last = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
  if (last < 0) return Number(s) || 0;
  const sep = s[last];
  const decimal = new Intl.NumberFormat(locale).formatToParts(1.5).find((p) => p.type === "decimal")?.value;
  const repeated = s.indexOf(sep) !== last;
  const grouping = repeated || (sep !== decimal && /^\d{3}$/.test(s.slice(last + 1)));
  const digits = (v: string) => v.replace(/[.,]/g, "");
  return Number(grouping ? digits(s) : `${digits(s.slice(0, last))}.${s.slice(last + 1)}`) || 0;
}

/** Amount field: thousands separators at rest, plain figure while it is being edited. */
export function AmountInput({ value, onChange, className, ariaLabel }: { value: number; onChange: (v: number) => void; className?: string; ariaLabel?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const locale = intlLocale();
  const format = (useGrouping: boolean) =>
    new Intl.NumberFormat(locale, { useGrouping, maximumFractionDigits: 6 }).format(Number(value) || 0);
  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={ariaLabel}
      value={draft ?? format(true)}
      onFocus={() => setDraft(format(false))}
      onChange={(e) => {
        setDraft(e.target.value);
        onChange(parseAmount(e.target.value, locale));
      }}
      onBlur={() => setDraft(null)}
      className={className}
    />
  );
}
