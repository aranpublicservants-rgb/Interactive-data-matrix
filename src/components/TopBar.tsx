import { Download } from 'lucide-react';
import { Language, ViewTab } from '../types/equity';
import { t } from '../utils/i18n';

interface TopBarProps {
  activeView: ViewTab;
  onSelectView: (view: ViewTab) => void;
  onExportCsv: () => void;
  lang: Language;
}

const NAV_ITEMS: Array<{ id: ViewTab; en: string; fr: string }> = [
  { id: 'matrix', en: 'Correlation Matrix', fr: 'Matrice de corrélation' },
  { id: 'barriers', en: 'Identity Barriers', fr: 'Obstacles par groupe' },
  { id: 'timelines', en: 'Timelines & Pay', fr: 'Tendances et salaires' },
  { id: 'branches', en: 'Branches & Sectors', fr: 'Directions et secteurs' },
];

export function TopBar({ activeView, onSelectView, onExportCsv, lang }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
        <a
          href="#workspace-top"
          onClick={(e) => {
            e.preventDefault();
            onSelectView('matrix');
          }}
          className="font-display text-base sm:text-lg font-bold tracking-tight text-[#0F2942] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F2942] rounded"
        >
          {t(lang, 'GC Equity Atlas', 'Atlas Équité-GC')}
        </a>

        <nav
          aria-label={t(lang, 'Primary views', 'Vues principales')}
          className="hidden md:flex items-center gap-6 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-4 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F2942] ${
                  isActive
                    ? 'text-[#0F2942] font-semibold'
                    : 'text-slate-600 hover:text-[#0F2942]'
                }`}
              >
                {lang === 'fr' ? item.fr : item.en}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-[#0F2942]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F2942] hover:bg-[#193B5C] rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F2942]"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t(lang, 'Export CSV', 'Exporter CSV')}</span>
          </button>
        </div>
      </div>

      {/* Mobile navigation rail */}
      <nav
        aria-label={t(lang, 'Mobile views', 'Vues mobiles')}
        className="md:hidden border-t border-slate-100 bg-white px-4 overflow-x-auto flex items-center gap-5"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative py-2.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                isActive ? 'text-[#0F2942] font-semibold' : 'text-slate-600'
              }`}
            >
              {lang === 'fr' ? item.fr : item.en}
              {isActive && (
                <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-[#0F2942]" />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
