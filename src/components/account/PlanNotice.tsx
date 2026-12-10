import React from "react";
import { Lock } from "lucide-react";
import { useTranslation } from "../../contexts/LanguageContext";

import { tx, txf } from "../../i18n";
/** Small notice shown in a tool when the plan limited the run. */
export function PlanNotice({ messages }: { messages: string[] }) {
  const { language } = useTranslation();
  if (!messages.length) return null;
  return (
    <div className="mt-2 p-3 rounded-2xl border border-[#1B3F72]/20 bg-[#1B3F72]/[0.05] text-[15px] text-[#14466B] flex flex-wrap items-center gap-x-3 gap-y-1">
      <Lock className="w-4 h-4 shrink-0" />
      <span className="flex-1 min-w-[200px]">{messages.join(" ")}</span>
      <a href="/pricing" className="font-semibold underline underline-offset-4">{tx("See pricing", "Voir les tarifs")}</a>
    </div>
  );
}

export function planMessages(language: string, opts: { clampedTo?: string; maxYears?: number; dropped?: number; maxPortfolios?: number }) {
  const fr = language === "fr";
  const out: string[] = [];
  if (opts.clampedTo) out.push(txf("Freemium plan: backtests are limited to {0} years, this one starts in {1}.", "Formule Freemium : backtest limité à {0} ans, il commence en {1}.", opts.maxYears, opts.clampedTo.slice(0, 7)));
  if (opts.dropped) out.push(txf("Your plan compares up to {0} portfolios: {1} {2} not run.", "Votre formule compare {0} portefeuilles au plus : {1} n'{3} pas été calculé{4}.", opts.maxPortfolios, opts.dropped, opts.dropped > 1 ? "were" : "was", opts.dropped > 1 ? "ont" : "a", opts.dropped > 1 ? "s" : ""));
  return out;
}
