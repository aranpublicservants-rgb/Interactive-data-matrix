import { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  Compass,
  Download,
  Link2,
  Scale,
  Search,
} from 'lucide-react';
import { Language, ViewTab } from '../types/equity';
import { t } from '../utils/i18n';
import {
  getSectionForView,
  isSubTabActive,
  NAV_SECTIONS,
  NavSectionId,
} from '../utils/navigation';
import { EvidenceTabId } from '../utils/userFriendlyTools';

interface TopBarProps {
  activeView: ViewTab;
  activeEvidenceTab: EvidenceTabId;
  onSelectView: (view: ViewTab, evidenceTab?: EvidenceTabId) => void;
  onExportCsv: () => void;
  onToggleLang: () => void;
  onOpenGuide: () => void;
  onOpenQuickFinder: () => void;
  onOpenBriefing: () => void;
  onOpenCompare: () => void;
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

export function TopBar({
  activeView,
  activeEvidenceTab,
  onSelectView,
  onExportCsv,
  onToggleLang,
  onOpenGuide,
  onOpenQuickFinder,
  onOpenBriefing,
  onOpenCompare,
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
  const [toolsOpen, setToolsOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<NavSectionId | null>(null);
  const mobileNavRef = useRef<HTMLElement | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const toolsRef = useRef<HTMLDivElement | null>(null);
  const a11yRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const activeSection = getSectionForView(activeView, activeEvidenceTab);

  useEffect(() => {
    const activeBtn = mobileNavRef.current?.querySelector<HTMLButtonElement>(
      'button[aria-current="page"]'
    );
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });
    }
  }, [activeView, activeEvidenceTab, lang]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (toolsOpen && toolsRef.current && !toolsRef.current.contains(target)) {
        setToolsOpen(false);
      }
      if (a11yOpen && a11yRef.current && !a11yRef.current.contains(target)) {
        setA11yOpen(false);
      }
      if (openMenuId && navRef.current && !navRef.current.contains(target)) {
        setOpenMenuId(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setToolsOpen(false);
        setA11yOpen(false);
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [toolsOpen, a11yOpen, openMenuId]);

  const scheduleCloseMenu = () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => setOpenMenuId(null), 160);
  };

  const cancelCloseMenu = () => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-[#b9cad8]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3.5 focus:py-2 focus:bg-[#083c6b] focus:text-white focus:text-xs focus:font-bold focus:rounded-md focus:shadow-lg"
      >
        {t(lang, 'Skip to main content', 'Passer au contenu principal')}
      </a>

      {/* Slim ARAN / GC Equity Identity Bar */}
      <div className="bg-[#2D6099] border-t-[3px] border-t-[#B23844] text-white">
        <div className="max-w-[1260px] mx-auto px-3 sm:px-6 h-8 flex items-center justify-between gap-2 text-[11px] sm:text-xs">
          <div className="flex items-center gap-2 font-medium min-w-0">
            <a
              href={`https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/index.html?lang=${lang}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold text-[#083c6b] bg-white hover:bg-[#eaf3fb] rounded transition-colors whitespace-nowrap shrink-0"
            >
              <span aria-hidden="true">←</span>
              <span>{t(lang, 'GC Equity', 'Équité-GC')}</span>
            </a>
            <span aria-hidden="true" className="hidden sm:inline opacity-60">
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

          <div ref={a11yRef} className="relative flex items-center gap-3 sm:gap-4 shrink-0">
            <button
              type="button"
              onClick={onOpenGuide}
              className="hidden sm:inline underline decoration-white/75 hover:decoration-white underline-offset-2 cursor-pointer whitespace-nowrap"
            >
              {t(lang, 'Plain-Language Guide', 'Guide simple')}
            </button>

            <button
              type="button"
              onClick={() => {
                setToolsOpen(false);
                setA11yOpen((v) => !v);
              }}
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
                      className={`px-2.5 py-1.5 text-xs font-semibold rounded-md border cursor-pointer ${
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
                      className={`px-2.5 py-1.5 text-xs font-semibold rounded-md border cursor-pointer ${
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
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md border cursor-pointer ${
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
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md border cursor-pointer ${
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

      {/* Unified Primary Row: Brand + 6-Item Themed Desktop Nav (with Sub-Dataset Quick Popovers) + Utilities */}
      <div className="max-w-[1260px] mx-auto px-3 sm:px-6 h-12 sm:h-13 flex items-center justify-between gap-3 lg:gap-5">
        <a
          href="#main-content"
          onClick={(e) => {
            e.preventDefault();
            onSelectView('home');
            setOpenMenuId(null);
          }}
          className="text-sm sm:text-base font-bold tracking-tight text-[#173044] hover:text-[#083c6b] whitespace-nowrap shrink-0"
          title={t(
            lang,
            'GC Equity Interactive Data Matrix — Visual Overview',
            'Matrice interactive de données Équité-GC — Aperçu visuel'
          )}
        >
          <span className="sm:hidden">{t(lang, 'Data Matrix', 'Matrice GC')}</span>
          <span className="hidden sm:inline">
            {t(lang, 'Interactive Data Matrix', 'Matrice de données')}
          </span>
        </a>

        {/* Desktop Themed Navigation with Instant Sub-Dataset Submenu */}
        <nav
          ref={navRef}
          aria-label={t(lang, 'Primary themes', 'Thèmes principaux')}
          className="hidden lg:flex items-center gap-3.5 xl:gap-4 h-full min-w-0"
        >
          {NAV_SECTIONS.map((section) => {
            const isActive = activeSection.id === section.id;
            const hasSub = section.subTabs.length > 0;
            const isOpen = openMenuId === section.id;
            return (
              <div
                key={section.id}
                className="relative h-full flex items-center"
                onMouseEnter={() => {
                  cancelCloseMenu();
                  if (hasSub) setOpenMenuId(section.id);
                }}
                onMouseLeave={scheduleCloseMenu}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectView(section.defaultView, section.defaultEvidenceTab);
                    setOpenMenuId(null);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  aria-expanded={hasSub ? isOpen : undefined}
                  className={`relative h-full inline-flex items-center gap-1 text-[13px] whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                    isActive
                      ? 'text-[#083c6b] font-bold'
                      : 'text-[#2d4d65] font-medium hover:text-[#083c6b]'
                  }`}
                >
                  <span>{lang === 'fr' ? section.fr : section.en}</span>
                  {hasSub && (
                    <ChevronDown
                      className={`w-3 h-3 opacity-70 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[3px] bg-[#083c6b]"
                    />
                  )}
                </button>

                {hasSub && isOpen && (
                  <div
                    role="menu"
                    aria-label={lang === 'fr' ? section.fr : section.en}
                    onMouseEnter={cancelCloseMenu}
                    onMouseLeave={scheduleCloseMenu}
                    className={`absolute top-full mt-0 w-72 bg-white border border-[#b9cad8] rounded-b-xl shadow-lg p-2 z-50 ${
                      section.id === 'rights-data' ? 'right-0' : 'left-0'
                    }`}
                  >
                    <div className="px-2.5 py-1.5 text-[11px] font-semibold text-[#486174] border-b border-[#e4edf4] mb-1">
                      {lang === 'fr' ? section.descFr : section.descEn}
                    </div>
                    <div className="space-y-0.5">
                      {section.subTabs.map((sub) => {
                        const subActive = isSubTabActive(sub, activeView, activeEvidenceTab);
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              onSelectView(sub.view, sub.evidenceTab);
                              setOpenMenuId(null);
                            }}
                            className={`w-full text-left px-2.5 py-2 rounded-lg transition-colors cursor-pointer block ${
                              subActive
                                ? 'bg-[#eaf3fb] text-[#083c6b]'
                                : 'hover:bg-[#f4f8fc] text-[#173044]'
                            }`}
                          >
                            <div className="text-xs font-bold leading-snug">
                              {lang === 'fr' ? sub.fr : sub.en}
                            </div>
                            <div className="text-[11px] text-[#486174] leading-snug mt-0.5">
                              {lang === 'fr' ? sub.shortDescFr : sub.shortDescEn}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Compact Right Utility Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenQuickFinder}
            aria-label={t(lang, 'Find department or question', 'Rechercher un ministère ou une question')}
            title={t(lang, 'Quick Search (press /)', 'Recherche rapide (touche /)')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#173044] bg-[#f1f6f9] hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-[#0a5795]" aria-hidden="true" />
            <span>{t(lang, 'Find', 'Chercher')}</span>
          </button>

          <button
            type="button"
            onClick={onOpenBriefing}
            aria-label={t(lang, 'Open My Briefing saved notes', 'Ouvrir Mon dossier de synthèse')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#173044] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Bookmark className="w-3.5 h-3.5 text-[#0a5795]" aria-hidden="true" />
            <span className="hidden sm:inline">{t(lang, 'Briefing', 'Dossier')}</span>
            {pinnedCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 text-[10px] font-bold text-white bg-[#B23844] rounded-full tabular-nums">
                {pinnedCount}
              </span>
            )}
          </button>

          <div ref={toolsRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setA11yOpen(false);
                setToolsOpen((v) => !v);
              }}
              aria-expanded={toolsOpen}
              aria-haspopup="menu"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#2D6099] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{t(lang, 'Tools', 'Outils')}</span>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            {toolsOpen && (
              <div
                role="menu"
                aria-label={t(lang, 'Workspace utilities', 'Outils du carrefour')}
                className="absolute right-0 top-full mt-1.5 w-56 bg-white border border-[#b9cad8] rounded-xl shadow-md py-1.5 z-50 text-xs text-[#173044]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onCopyShareLink();
                    setToolsOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left hover:bg-[#eaf3fb] flex items-center gap-2.5 font-medium cursor-pointer"
                >
                  {shareLinkCopied ? (
                    <Check className="w-3.5 h-3.5 text-[#0a5795] shrink-0" aria-hidden="true" />
                  ) : (
                    <Link2 className="w-3.5 h-3.5 text-[#0a5795] shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {shareLinkCopied
                      ? t(lang, 'Link copied!', 'Lien copié !')
                      : t(lang, 'Copy shareable link', 'Copier le lien partageable')}
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onExportCsv();
                    setToolsOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left hover:bg-[#eaf3fb] flex items-center gap-2.5 font-medium cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#0a5795] shrink-0" aria-hidden="true" />
                  <span>{t(lang, 'Download filtered CSV', 'Télécharger le CSV filtré')}</span>
                </button>

                <div className="my-1 border-t border-[#d3e1ed]" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onOpenCompare();
                    setToolsOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left hover:bg-[#eaf3fb] flex items-center gap-2.5 font-medium cursor-pointer"
                >
                  <Scale className="w-3.5 h-3.5 text-[#0a5795] shrink-0" aria-hidden="true" />
                  <span>{t(lang, 'Compare 2–4 departments', 'Comparer 2 à 4 ministères')}</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onStartTour();
                    setToolsOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left hover:bg-[#eaf3fb] flex items-center gap-2.5 font-medium cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5 text-[#0a5795] shrink-0" aria-hidden="true" />
                  <span>{t(lang, 'Take a quick tour', 'Faire une visite guidée')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Compact Mobile/Tablet Theme Navigation Rail */}
      <div className="lg:hidden border-t border-[#d3e1ed] bg-white">
        <nav
          ref={mobileNavRef}
          aria-label={t(lang, 'Primary themes mobile', 'Thèmes principaux mobile')}
          className="max-w-[1260px] mx-auto px-3 sm:px-6 overflow-x-auto flex items-center justify-between sm:justify-start gap-3 sm:gap-5"
        >
          {NAV_SECTIONS.map((section) => {
            const isActive = activeSection.id === section.id;
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => onSelectView(section.defaultView, section.defaultEvidenceTab)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-2 text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#083c6b] font-bold'
                    : 'text-[#2d4d65] font-medium hover:text-[#083c6b]'
                }`}
              >
                <span className="sm:hidden">{lang === 'fr' ? section.mobileFr : section.mobileEn}</span>
                <span className="hidden sm:inline">{lang === 'fr' ? section.fr : section.en}</span>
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
