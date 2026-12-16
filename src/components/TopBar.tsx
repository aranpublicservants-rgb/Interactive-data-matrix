import { useState } from 'react';
import { Download } from 'lucide-react';
import { Language, ViewTab } from '../types/equity';
import { t } from '../utils/i18n';

interface TopBarProps {
  activeView: ViewTab;
  onSelectView: (view: ViewTab) => void;
  onExportCsv?: () => void;
  onToggleLang: () => void;
  onOpenGuide: () => void;
  textSize: 'standard' | 'large';
  onChangeTextSize: (size: 'standard' | 'large') => void;
  highContrast: boolean;
  onToggleHighContrast: () => void;
  lang: Language;
}

const NAV_ITEMS: Array<{ id: ViewTab; en: string; fr: string; matchTabs?: ViewTab[] }> = [
  { id: 'matrix', en: 'Compare organizations', fr: 'Comparer les organisations' },
  { id: 'conclusions', en: 'Findings and sources', fr: 'Constats et sources' },
  { id: 'bias', en: 'Patterns across measures', fr: 'Liens entre les mesures' },
  { id: 'spatial', en: 'Compare in 3D', fr: 'Comparer en 3D' },
  { id: 'predictive', en: 'Try scenarios', fr: 'Essayer des scénarios' },
  {
    id: 'branches',
    en: 'Groups, branches and trends',
    fr: 'Groupes, directions et tendances',
    matchTabs: ['branches', 'barriers', 'timelines'],
  },
];

export function TopBar({
  activeView,
  onSelectView,
  onExportCsv,
  onToggleLang,
  onOpenGuide,
  textSize,
  onChangeTextSize,
  highContrast,
  onToggleHighContrast,
  lang,
}: TopBarProps) {
  const [a11yOpen, setA11yOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-[#b9cad8]">
      {/* Authentic ARAN / GC Equity Identity Bar: 5px #B23844 stripe + #2D6099 bar */}
      <div className="bg-[#2D6099] border-t-[5px] border-t-[#B23844] text-white">
        <div className="max-w-[1260px] mx-auto px-3 sm:px-6 min-h-9 py-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium tracking-wide">
            <a
              href={`https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/?lang=${lang}`}
              className="inline-flex min-h-11 items-center rounded-md bg-white px-3 py-2 text-sm font-bold text-[#173044] hover:bg-[#eaf3fb] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {t(lang, 'Back to GC Equity', 'Retour à Équité-GC')}
            </a>
            <span aria-hidden="true" className="opacity-65">
              ·
            </span>
            <a
              href={`https://aranpublicservants-rgb.github.io/aran-raar/?lang=${lang}`}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-white/60 hover:decoration-white underline-offset-2"
            >
              ARAN / RAAR
            </a>
          </div>

          <div className="relative flex flex-wrap items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={onOpenGuide}
              className="underline decoration-white/70 hover:decoration-white underline-offset-2 cursor-pointer whitespace-nowrap"
            >
              {t(lang, 'How to use this site', 'Comment utiliser ce site')}
            </button>


            <button
              type="button"
              onClick={() => setA11yOpen((v) => !v)}
              aria-expanded={a11yOpen}
              className="underline decoration-white/70 hover:decoration-white underline-offset-2 cursor-pointer whitespace-nowrap"
            >
              {t(lang, 'Accessibility', 'Accessibilité')}
            </button>

            <button
              type="button"
              onClick={onToggleLang}
              className="font-bold underline decoration-white underline-offset-2 cursor-pointer whitespace-nowrap"
              aria-label={t(lang, 'Switch language to French', 'Passer en anglais')}
            >
              {lang === 'en' ? 'Français' : 'English'}
            </button>

            {a11yOpen && (
              <div
                role="dialog"
                aria-label={t(lang, 'Accessibility settings', 'Paramètres d’accessibilité')}
                className="absolute right-0 top-full mt-2 w-64 bg-white text-[#173044] border border-[#b9cad8] rounded-xl shadow-md p-3.5 space-y-3 z-50"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#173044]">
                    {t(lang, 'Display preferences', 'Préférences d’affichage')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setA11yOpen(false)}
                    className="text-xs font-semibold text-[#0a5795] underline cursor-pointer"
                  >
                    {t(lang, 'Close', 'Fermer')}
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#486174]">
                    {t(lang, 'Text size', 'Taille du texte')}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onChangeTextSize('standard')}
                      aria-pressed={textSize === 'standard'}
                      className={`px-2.5 py-1.5 text-xs font-semibold rounded-[0.48rem] border cursor-pointer ${
                        textSize === 'standard'
                          ? 'bg-[#2D6099] text-white border-[#2D6099]'
                          : 'bg-white text-[#173044] border-[#b9cad8] hover:bg-[#eaf3fb]'
                      }`}
                    >
                      {t(lang, 'Standard', 'Standard')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeTextSize('large')}
                      aria-pressed={textSize === 'large'}
                      className={`px-2.5 py-1.5 text-xs font-semibold rounded-[0.48rem] border cursor-pointer ${
                        textSize === 'large'
                          ? 'bg-[#2D6099] text-white border-[#2D6099]'
                          : 'bg-white text-[#173044] border-[#b9cad8] hover:bg-[#eaf3fb]'
                      }`}
                    >
                      {t(lang, 'Large', 'Grand')}
                    </button>
                  </div>
                </div>

                <div className="pt-1 border-t border-[#d3e1ed] flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#173044]">
                    {t(lang, 'High contrast', 'Contraste élevé')}
                  </span>
                  <button
                    type="button"
                    onClick={onToggleHighContrast}
                    aria-pressed={highContrast}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-[0.48rem] border cursor-pointer ${
                      highContrast
                        ? 'bg-[#173044] text-white border-[#173044]'
                        : 'bg-white text-[#173044] border-[#b9cad8] hover:bg-[#eaf3fb]'
                    }`}
                  >
                    {highContrast ? t(lang, 'On', 'Activé') : t(lang, 'Off', 'Désactivé')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main White Header Row — Brand, Primary Nav, Outlined Action (ARAN Format) */}
      <div className="max-w-[1260px] mx-auto px-3 sm:px-6 h-13 sm:h-14 flex items-center justify-between gap-2 sm:gap-6">
        <a
          href="#workspace-top"
          onClick={(e) => {
            e.preventDefault();
            onSelectView('conclusions');
          }}
          className="text-[14px] sm:text-base font-bold tracking-tight text-[#173044] leading-tight truncate min-w-0 md:shrink-0 rounded"
          title={t(
            lang,
            'Interactive Data Visualisation Hub',
            'Carrefour interactif de visualisation des données'
          )}
        >
          {t(lang, 'Interactive Data Visualisation Hub', 'Carrefour interactif de visualisation')}
        </a>

        <nav
          aria-label={t(lang, 'Explore the data', 'Explorer les données')}
          className="hidden md:flex items-center gap-5 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = item.matchTabs
              ? item.matchTabs.includes(activeView)
              : activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-4 text-sm whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                  isActive
                    ? 'text-[#083c6b] font-bold'
                    : 'text-[#2d4d65] font-medium hover:text-[#083c6b]'
                }`}
              >
                {lang === 'fr' ? item.fr : item.en}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[3px] bg-[#083c6b]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          {onExportCsv && <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#2D6099] rounded-[0.48rem] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t(lang, 'Download data (CSV)', 'Télécharger les données (CSV)')}</span>
          </button>}
        </div>
      </div>

      {/* Mobile navigation rail */}
      <nav
        aria-label={t(lang, 'Explore the data', 'Explorer les données')}
        className="md:hidden border-t border-[#d3e1ed] bg-white px-3 overflow-x-auto flex items-center gap-4"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = item.matchTabs
            ? item.matchTabs.includes(activeView)
            : activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative py-2.5 text-xs whitespace-nowrap shrink-0 ${
                isActive ? 'text-[#083c6b] font-bold' : 'text-[#2d4d65] font-medium'
              }`}
            >
              {lang === 'fr' ? item.fr : item.en}
              {isActive && (
                <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[2px] bg-[#083c6b]" />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
