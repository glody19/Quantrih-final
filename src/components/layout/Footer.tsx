import React from 'react';
import { useLocation } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { useTranslation } from '../../contexts/LanguageContext';
import { QuantrihLogo } from '../ui/Logo';
import { Disclaimer } from '../ui/Disclaimer';

import { tx } from "../../i18n";
interface FooterProps {
  onNavigate: (page: string) => void;
}


export function Footer({ onNavigate }: FooterProps) {
  const { language } = useTranslation();
  const fr = language === 'fr';
  const { pathname } = useLocation();

  const go = (page: string) => {
    onNavigate(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const columns: { title: string; links: { label: string; page?: string; href?: string }[] }[] = [
    {
      title: tx("Tools", "Outils"),
      links: [
        { label: 'Asset Allocation', page: 'asset-allocation' },
        { label: 'Portfolio Backtesting', page: 'portfolio-backtest' },
        { label: 'Tactical Allocation', page: 'tactical-allocation' },
        { label: 'Monte Carlo', page: 'montecarlo' },
        { label: tx("Portfolio optimization", "Optimisation de portefeuille"), page: 'portfolio-optimization' },
        { label: tx("Virtual portfolio", "Portefeuille virtuel"), page: 'virtual-portfolio' },
      ],
    },
    {
      title: tx("Markets", "Marchés"),
      links: [
        { label: tx("Markets and analysis", "Marchés et analyse"), page: 'market' },
        { label: tx("ETF screener", "Comparateur d'ETF"), page: 'etf-overview' },
        { label: 'Dark pools', page: 'market-structure' },
        { label: tx("Blockchain and stablecoins", "Blockchain et stablecoins"), page: 'crypto' },
        { label: 'Lazy portfolios', page: 'market#lazy-portfolios' },
        { label: tx("Investment platforms", "Plateformes d'investissement"), page: 'platforms' },
      ],
    },
    {
      title: tx("Learn", "Apprendre"),
      links: [
        { label: tx("Library", "Bibliothèque"), page: 'education' },
        { label: tx("About us", "À propos"), page: 'about' },
        { label: tx("Pricing", "Tarifs"), page: 'pricing' },
      ],
    },
    {
      title: tx("Legal", "Légal"),
      links: [
        { label: tx("Privacy policy", "Confidentialité"), page: 'privacy' },
        { label: tx("Cookies policy", "Cookies"), page: 'cookies' },
        { label: tx("Sitemap", "Plan du site"), page: 'sitemap' },
      ],
    },
  ];

  return (
    <footer
      className="w-full text-slate-300 font-sans"
      // same dark grid as the navy sections above it on the home page, so they read as one block
      style={{ backgroundColor: "#040A10", backgroundImage: "linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)", backgroundSize: "64px 64px" }}
    >
      <div className="max-w-[1400px] mx-auto px-6 lg:px-10 py-14 grid gap-12 lg:grid-cols-[1.3fr_2.7fr]">
        <div>
          <QuantrihLogo variant="bars" size="lg" className="text-[#A9C8EA] [&>span]:!text-white" />
          <p className="mt-5 text-[15px] leading-relaxed text-slate-400 max-w-sm">
            {tx("Portfolio backtests, asset allocation and market data for European and US investors.", "Backtests de portefeuilles, allocations d'actifs et données de marché pour les investisseurs européens et américains.")}
          </p>
          <a href="mailto:contact@quantrih.com" className="mt-5 inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white transition-colors">
            <Mail className="w-4 h-4 text-[#5B8CC8]" /> contact@quantrih.com
          </a>
        </div>

        <nav className="grid grid-cols-2 md:grid-cols-4 gap-x-8 gap-y-10" aria-label="Footer">
          {columns.map((col) => (
            <div key={col.title}>
              <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-white mb-4">{col.title}</h4>
              <ul className="grid gap-2.5">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <button
                      onClick={() => (l.href ? window.open(l.href, '_blank', 'noopener,noreferrer') : go(l.page!))}
                      className="text-left text-sm text-slate-400 hover:text-white transition-colors"
                    >
                      {l.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="max-w-[1400px] mx-auto px-6 lg:px-10 pb-8 text-xs text-slate-500">
        <p>© {new Date().getFullYear()} Quantrih. {tx("All rights reserved.", "Tous droits réservés.")}</p>
      </div>
      {/* not on the home page */}
      {pathname !== '/' && <Disclaimer />}
    </footer>
  );
}
