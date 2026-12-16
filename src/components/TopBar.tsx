import { useState } from 'react';
import { Bookmark, Check, Download, Link2, Search } from 'lucide-react';
import { Language, ViewTab } from '../types/equity';
import { t } from '../utils/i18n';

interface TopBarProps {
  activeView: ViewTab;
  onSelectView: (view: ViewTab) => void;
  onExportCsv: () => void;
  onToggleLang: () => void;
  onOpenGuide: () => void;
  onOpenQuickFinder: () => void;
  onOpenBriefing: () => void;
  onStartTour: () => void;
  onCopyShareLink: () => void;
  shareLinkCopied: boolean;
  pinnedCount: number;
  textSize: 'standard' | 'large';
  onChangeTextSize: (size: 'standard' | 'large') => void;
  highContrast: boolean;
  onToggleHighContrast: () => void;
  reducedMotion: boolean;
  onToggleReducedMotion: () => void;
  lang: Language;
}

const NAV_ITEMS: Array<{ id: ViewTab; en: string; fr: string; matchTabs?: ViewTab[] }> = [
  { id: 'overview', en: 'Compare organizations', fr: 'Comparer les organisations' },
  { id: 'datasets', en: 'Canada, staffing & pay', fr: 'Canada, dotation et salaires' },
  { id: 'builder', en: 'Build a chart', fr: 'Créer un graphique' },
  {
    id: 'matrix',
    en: 'Explore patterns',
    fr: 'Explorer les liens',
    matchTabs: ['matrix', 'bias', 'conclusions'],
  },
  {
    id: 'spatial',
    en: '3D & scenarios',
    fr: '3D et scénarios',
    matchTabs: ['spatial', 'predictive'],
  },
  {
    id: 'branches',
    en: 'Branches & groups',
    fr: 'Directions et groupes',
    matchTabs: ['branches', 'barriers', 'timelines'],
  },
];

export function TopBar({
  activeView,
  onSelectView,
  onExportCsv,
  onToggleLang,
  onOpenGuide,
  onOpenQuickFinder,
  onOpenBriefing,
  onStartTour,
  onCopyShareLink,
  shareLinkCopied,
  pinnedCount,
  textSize,
  onChangeTextSize,
  highContrast,
  onToggleHighContrast,
  reducedMotion,
  onToggleReducedMotion,
  lang,
}: TopBarProps) {
  const [a11yOpen, setA11yOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-[#b9cad8]">
      {/* Authentic ARAN / GC Equity Identity Bar: 5px #B23844 stripe + #2D6099 bar */}
      <div className="bg-[#2D6099] border-t-[5px] border-t-[#B23844] text-white">
        <div className="max-w-[1260px] mx-auto px-3 sm:px-6 min-h-10 py-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs">
          <div className="flex items-center gap-2.5 font-medium tracking-wide">
            <a
              href={`https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/index.html?lang=${lang}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-[#083c6b] bg-white hover:bg-[#eaf3fb] rounded-[0.42rem] transition-colors whitespace-nowrap"
            >
              <span aria-hidden="true">←</span>
              <span>{t(lang, 'Back to GC Equity', 'Retour à Équité-GC')}</span>
            </a>
            <span aria-hidden="true" className="opacity-65">
              ·
            </span>
            <a
              href={`https://aranpublicservants-rgb.github.io/aran-raar/?lang=${lang}`}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-white/60 hover:decoration-white underline-offset-2 whitespace-nowrap"
            >
              ARAN / RAAR
            </a>
          </div>

          <div className="relative flex flex-wrap items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={onOpenGuide}
              className="underline decoration-white/75 hover:decoration-white underline-offset-2 cursor-pointer whitespace-nowrap"
            >
              {t(lang, 'How to use this site', 'Comment utiliser ce site')}
            </button>

            <button
              type="button"
              onClick={onStartTour}
              className="hidden sm:inline underline decoration-white/75 hover:decoration-white underline-offset-2 cursor-pointer whitespace-nowrap"
            >
              {t(lang, 'Quick Tour', 'Visite guidée')}
            </button>

            <button
              type="button"
              onClick={() => setA11yOpen((v) => !v)}
              aria-expanded={a11yOpen}
              className="underline decoration-white/75 hover:decoration-white underline-offset-2 cursor-pointer whitespace-nowrap"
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

                <div className="pt-1 border-t border-[#d3e1ed] flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#173044]">
                    {t(lang, 'Reduce motion', 'Réduire les animations')}
                  </span>
                  <button
                    type="button"
                    onClick={onToggleReducedMotion}
                    aria-pressed={reducedMotion}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-[0.48rem] border cursor-pointer ${
                      reducedMotion
                        ? 'bg-[#173044] text-white border-[#173044]'
                        : 'bg-white text-[#173044] border-[#b9cad8] hover:bg-[#eaf3fb]'
                    }`}
                  >
                    {reducedMotion ? t(lang, 'On', 'Activé') : t(lang, 'Off', 'Désactivé')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main White Header Row — Brand + User-Friendly Action Tools (ARAN Format) */}
      <div className="max-w-[1260px] mx-auto px-3 sm:px-6 h-13 sm:h-14 flex items-center justify-between gap-2 sm:gap-4">
        <a
          href="#workspace-top"
          onClick={(e) => {
            e.preventDefault();
            onSelectView('overview');
          }}
          className="text-[14px] sm:text-lg font-bold tracking-tight text-[#173044] leading-tight truncate min-w-0 rounded"
          title={t(
            lang,
            'Interactive Data Visualisation Hub',
            'Carrefour interactif de visualisation des données'
          )}
        >
          {t(lang, 'Interactive Data Visualisation Hub', 'Carrefour interactif de visualisation')}
        </a>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenQuickFinder}
            aria-label={t(lang, 'Find department or question', 'Rechercher un ministère ou une question')}
            title={t(lang, 'Quick Finder (press /)', 'Recherche rapide (touche /)')}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-[#173044] bg-[#f1f6f9] hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-[0.48rem] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-[#0a5795]" aria-hidden="true" />
            <span className="hidden sm:inline">{t(lang, 'Find', 'Rechercher')}</span>
          </button>

          <button
            type="button"
            onClick={onOpenBriefing}
            aria-label={t(lang, 'Open My Briefing saved notes', 'Ouvrir Mon dossier de synthèse')}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-[#173044] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-[0.48rem] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Bookmark className="w-3.5 h-3.5 text-[#0a5795]" aria-hidden="true" />
            <span className="hidden sm:inline">{t(lang, 'My Briefing', 'Mon dossier')}</span>
            {pinnedCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold text-white bg-[#B23844] rounded-full tabular-nums">
                {pinnedCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onCopyShareLink}
            aria-label={t(lang, 'Copy shareable link with current filters', 'Copier le lien partageable')}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-[#173044] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-[0.48rem] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {shareLinkCopied ? (
              <Check className="w-3.5 h-3.5 text-[#0a5795]" aria-hidden="true" />
            ) : (
              <Link2 className="w-3.5 h-3.5 text-[#0a5795]" aria-hidden="true" />
            )}
            <span>
              {shareLinkCopied ? t(lang, 'Copied', 'Copié') : t(lang, 'Share Link', 'Partager')}
            </span>
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            aria-label={t(lang, 'Export filtered CSV', 'Exporter le fichier CSV filtré')}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#2D6099] rounded-[0.48rem] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{t(lang, 'Export CSV', 'Exporter CSV')}</span>
          </button>
        </div>
      </div>

      {/* Full-Width Primary View Navigation Rail (unclipped across desktop & mobile) */}
      <div className="border-t border-[#d3e1ed] bg-white">
        <nav
          aria-label={t(lang, 'Primary views', 'Vues principales')}
          className="max-w-[1260px] mx-auto px-3 sm:px-6 overflow-x-auto flex items-center gap-4 sm:gap-5 lg:gap-6"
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
                className={`relative py-2.5 text-xs sm:text-[13px] whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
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
      </div>
    </header>
  );
}
