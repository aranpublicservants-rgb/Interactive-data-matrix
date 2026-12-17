import { useEffect, useRef, useState } from 'react';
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

const NAV_ITEMS: Array<{
  id: ViewTab;
  en: string;
  fr: string;
  mobileEn: string;
  mobileFr: string;
  matchTabs?: ViewTab[];
}> = [
  {
    id: 'matrix',
    en: 'Full Matrix',
    fr: 'Matrice complète',
    mobileEn: 'Matrix',
    mobileFr: 'Matrice',
    matchTabs: ['matrix'],
  },
  {
    id: 'builder',
    en: 'Build a Chart',
    fr: 'Créer un graphique',
    mobileEn: 'Chart',
    mobileFr: 'Graphique',
    matchTabs: ['builder'],
  },
  {
    id: 'overview',
    en: 'Organizations',
    fr: 'Organisations',
    mobileEn: 'Orgs',
    mobileFr: 'Orgs.',
    matchTabs: ['overview', 'branches'],
  },
  {
    id: 'barriers',
    en: 'Equity Groups',
    fr: 'Groupes d’équité',
    mobileEn: 'Groups',
    mobileFr: 'Groupes',
    matchTabs: ['barriers', 'timelines'],
  },
  {
    id: 'investigate',
    en: 'Systemic Barriers',
    fr: 'Obstacles systémiques',
    mobileEn: 'Barriers',
    mobileFr: 'Obstacles',
    matchTabs: ['investigate', 'bias', 'conclusions', 'stories', 'datasets', 'spatial', 'predictive'],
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
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const activeBtn = navRef.current?.querySelector<HTMLButtonElement>('button[aria-current="page"]');
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });
    }
  }, [activeView, lang]);

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-[#b9cad8]">
      {/* WCAG Skip Link for keyboard & screen-reader users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3.5 focus:py-2 focus:bg-[#083c6b] focus:text-white focus:text-xs focus:font-bold focus:rounded-md focus:shadow-lg"
      >
        {t(lang, 'Skip to main content', 'Passer au contenu principal')}
      </a>

      {/* Authentic ARAN / GC Equity Identity Bar: compact single-row on phone */}
      <div className="bg-[#2D6099] border-t-[4px] border-t-[#B23844] text-white">
        <div className="max-w-[1260px] mx-auto px-3 sm:px-6 min-h-8 sm:min-h-10 py-1 sm:py-1.5 flex items-center justify-between gap-2 text-[11px] sm:text-xs">
          <div className="flex items-center gap-2 font-medium tracking-wide min-w-0">
            <a
              href={`https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/index.html?lang=${lang}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 text-[11px] sm:text-xs font-bold text-[#083c6b] bg-white hover:bg-[#eaf3fb] rounded-[0.38rem] transition-colors whitespace-nowrap shrink-0"
            >
              <span aria-hidden="true">←</span>
              <span>{t(lang, 'GC Equity', 'Équité-GC')}</span>
            </a>
            <span aria-hidden="true" className="hidden sm:inline opacity-65">
              ·
            </span>
            <a
              href={`https://aranpublicservants-rgb.github.io/aran-raar/?lang=${lang}`}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline underline decoration-white/60 hover:decoration-white underline-offset-2 whitespace-nowrap"
            >
              {lang === 'fr' ? 'RAAR / ARAN' : 'ARAN / RAAR'}
            </a>
          </div>

          <div className="relative flex items-center gap-2.5 sm:gap-4 shrink-0">
            <button
              type="button"
              onClick={onOpenGuide}
              className="hidden sm:inline underline decoration-white/75 hover:decoration-white underline-offset-2 cursor-pointer whitespace-nowrap"
            >
              {t(lang, 'How to use this site', 'Comment utiliser ce site')}
            </button>

            <button
              type="button"
              onClick={onStartTour}
              className="hidden md:inline underline decoration-white/75 hover:decoration-white underline-offset-2 cursor-pointer whitespace-nowrap"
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

      {/* Main White Header Row — Brand + Visible-Label Action Tools */}
      <div className="max-w-[1260px] mx-auto px-3 sm:px-6 h-11 sm:h-13 flex items-center justify-between gap-2 sm:gap-4">
        <a
          href="#main-content"
          onClick={(e) => {
            e.preventDefault();
            onSelectView('home');
          }}
          className="text-sm sm:text-lg font-bold tracking-tight text-[#173044] hover:text-[#083c6b] leading-tight truncate min-w-0 rounded"
          title={t(
            lang,
            'GC Equity Interactive Data Matrix — Home',
            'Matrice interactive de données Équité-GC — Accueil'
          )}
        >
          <span className="sm:hidden">{t(lang, 'Data Matrix', 'Matrice GC')}</span>
          <span className="hidden sm:inline">
            {t(lang, 'Interactive Data Matrix', 'Matrice interactive de données')}
          </span>
        </a>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenQuickFinder}
            aria-label={t(lang, 'Find department or question', 'Rechercher un ministère ou une question')}
            title={t(lang, 'Quick Finder (press /)', 'Recherche rapide (touche /)')}
            className="inline-flex items-center gap-1 px-2 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-[#173044] bg-[#f1f6f9] hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-[0.42rem] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-[#0a5795]" aria-hidden="true" />
            <span>{t(lang, 'Find', 'Chercher')}</span>
          </button>

          <button
            type="button"
            onClick={onOpenBriefing}
            aria-label={t(lang, 'Open My Briefing saved notes', 'Ouvrir Mon dossier de synthèse')}
            className="inline-flex items-center gap-1 px-2 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-[#173044] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-[0.42rem] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Bookmark className="w-3.5 h-3.5 text-[#0a5795]" aria-hidden="true" />
            <span>{t(lang, 'Briefing', 'Dossier')}</span>
            {pinnedCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 text-[10px] font-bold text-white bg-[#B23844] rounded-full tabular-nums">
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
            className="inline-flex items-center gap-1 px-2 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#2D6099] rounded-[0.42rem] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t(lang, 'CSV', 'CSV')}</span>
          </button>
        </div>
      </div>

      {/* Full-Width Primary View Navigation Rail (unclipped across desktop & mobile) */}
      <div className="border-t border-[#d3e1ed] bg-white">
        <nav
          ref={navRef}
          aria-label={t(lang, 'Primary views', 'Vues principales')}
          className="max-w-[1260px] mx-auto px-3 sm:px-6 overflow-x-auto flex items-center justify-between sm:justify-start gap-2.5 sm:gap-5 lg:gap-6"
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
                className={`relative py-2 sm:py-2.5 text-xs sm:text-[13px] whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                  isActive
                    ? 'text-[#083c6b] font-bold'
                    : 'text-[#2d4d65] font-medium hover:text-[#083c6b]'
                }`}
              >
                <span className="sm:hidden">{lang === 'fr' ? item.mobileFr : item.mobileEn}</span>
                <span className="hidden sm:inline">{lang === 'fr' ? item.fr : item.en}</span>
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
